#!/usr/bin/python3 -I
"""Fail closed before exec. The single thread installs an inherited Linux filter."""
import os

entry = {}
try:
    for number in map(int, os.listdir("/proc/self/fd")):
        if number > 4:
            try:
                entry[number] = os.fstat(number)
            except OSError:
                entry[number] = None  # May be the closed listdir descriptor.
except OSError:
    entry = None

import ctypes as c
import errno
import socket
import stat
import sys


step = "wrapper-entry"


def record(event):
    with open(os.environ["DIAGNOSTIC"], "a", encoding="ascii") as output:
        print(event, file=output)


def failure(kind, error, traceback):
    record(f"fail {step} {kind.__name__} {getattr(error, 'errno', None)}")


sys.excepthook = failure
record("ok wrapper-entry")


def require(ok, label):
    if not ok:
        record(f"fail {label} RequirementError 1")
        sys.exit(1)


def rejection_label(fd, current):
    kind = "other"
    for test, name in ((stat.S_ISSOCK, "socket"), (stat.S_ISFIFO, "fifo"),
                       (stat.S_ISCHR, "char"), (stat.S_ISREG, "regular"),
                       (stat.S_ISDIR, "directory"), (stat.S_ISBLK, "block")):
        if test(current.st_mode):
            kind = name
            break

    def match(previous):
        if previous is None:
            return "unknown"
        return "yes" if os.path.samestat(current, previous) else "no"

    entry_match = "unknown" if entry is None else "no"
    if entry is not None and fd in entry:
        entry_match = match(entry[fd])
    try:
        parent_match = match(os.stat(f"/proc/{os.getppid()}/fd/{fd}"))
    except OSError:
        parent_match = "unknown"
    try:
        cloexec = "no" if os.get_inheritable(fd) else "yes"
    except OSError:
        cloexec = "unknown"
    return (f"fd-{fd}-range-type-{kind}-cloexec-{cloexec}"
            f"-entry-{entry_match}-parent-{parent_match}")


step = "platform"
require(sys.platform == "linux", "linux")
require(os.uname().machine == "x86_64", "architecture")
require("--remote-debugging-pipe" in sys.argv, "debug-pipe")
require(os.geteuid() != 0, "nonroot")
record("ok platform")
step = "descriptor-list"
for fd in map(int, os.listdir("/proc/self/fd")):
    step = f"fd-{fd}-stat"
    try:
        current = os.fstat(fd)
        mode = current.st_mode
    except OSError as error:
        require(error.errno == errno.EBADF, step)  # closed directory descriptor
        continue
    if fd > 4:
        require(False, rejection_label(fd, current))
    if stat.S_ISSOCK(mode):
        # Node implements child stdio pipes with local socket pairs.
        step = f"fd-{fd}-socket"
        with socket.socket(fileno=os.dup(fd)) as stream:
            require(fd <= 4, step + "-range")
            require(stream.family == socket.AF_UNIX, step + "-family")
            step = f"fd-{fd}-peer"
            require(stream.getpeername() in ("", b""), step)
    else:
        require(fd <= 4, f"fd-{fd}-range")
        require(stat.S_ISFIFO(mode) or stat.S_ISCHR(mode), f"fd-{fd}-type")
for fd in (3, 4):
    step = f"fd-{fd}-inherit"
    require(os.get_inheritable(fd), step)
step = "single-thread"
require(len(os.listdir("/proc/self/task")) == 1, step)
record("ok descriptors")

step = "library"
lib = c.CDLL("libseccomp.so.2", use_errno=True)
step = "policy-init"
lib.seccomp_init.restype = c.c_void_p
policy = c.c_void_p(lib.seccomp_init(0x7fff0000))  # SCMP_ACT_ALLOW
require(policy.value, step)


class Comparison(c.Structure):
    _fields_ = [("arg", c.c_uint), ("op", c.c_int),
                ("value", c.c_uint64), ("mask", c.c_uint64)]


def deny(name, condition=None):
    global step
    step = "resolve-" + name
    number = lib.seccomp_syscall_resolve_name(name.encode())
    require(number >= 0, step)
    step = "deny-" + name
    block = 0x00050000 | errno.EPERM
    require(lib.seccomp_rule_add_array(policy, block, number, int(condition is not None),
                                       c.byref(condition) if condition else None) == 0, step)


# Only Unix IPC may be created. Deny even Unix connect and alternate I/O paths.
for call in ("socket", "socketpair"):
    deny(call, Comparison(0, 1, socket.AF_UNIX, 0))  # SCMP_CMP_NE
for call in ("connect", "io_uring_setup", "io_uring_enter", "io_uring_register",
             "pidfd_getfd", "setns", "ptrace"):
    deny(call)
step = "no-new-privileges"
require(lib.prctl(38, 1, 0, 0, 0) == 0, step)
step = "policy-load"
require(lib.seccomp_load(policy) == 0, step)
record("ok policy-load")
step = "filter-mode"
require(lib.prctl(21, 0, 0, 0, 0) == 2, step)
step = "connect-result"
require(lib.connect(-1, None, 0) == -1, step)
require(c.get_errno() == errno.EPERM, "connect-errno")
record("ok filter-checks")


def probe(role):
    global step
    for family, host in ((socket.AF_INET, "127.0.0.1"), (socket.AF_INET6, "::1")):
        for kind in (socket.SOCK_STREAM, socket.SOCK_DGRAM):
            step = f"{role}-{family.name}-{kind.name}"
            try:
                with socket.socket(family, kind) as client:
                    client.settimeout(1)
                    client.connect((host, 38127))
            except OSError as error:
                require(error.errno == errno.EPERM, step + "-errno")
                record("ok " + step)
            else:
                require(False, step + "-contact")


probe("parent")
step = "fork"
child = os.fork()
if child == 0:
    probe("child")
    os._exit(0)
step = "child-status"
require(os.waitpid(child, 0)[1] == 0, step)
record("ok child-status")
step = "exec"
record("attempt exec")
print("pre-exec: no inherited network sockets, 4 parent + 4 child EPERM", flush=True)
os.execv(os.environ["SHELL_PATH"], [os.environ["SHELL_PATH"], *sys.argv[1:]])
