#!/usr/bin/python3 -I
"""Fail closed before exec. The single thread installs an inherited Linux filter."""
import ctypes as c
import errno
import os
import socket
import stat
import sys


def require(ok):
    if not ok:
        sys.exit("BLOCKED: containment prerequisite")


require(sys.platform == "linux" and os.uname().machine == "x86_64")
require("--remote-debugging-pipe" in sys.argv and os.geteuid() != 0)
for fd in map(int, os.listdir("/proc/self/fd")):
    try:
        mode = os.fstat(fd).st_mode
    except OSError as error:
        require(error.errno == errno.EBADF)  # closed directory descriptor
        continue
    if stat.S_ISSOCK(mode):
        # Node implements child stdio pipes with local socket pairs.
        with socket.socket(fileno=os.dup(fd)) as stream:
            require(fd <= 4 and stream.family == socket.AF_UNIX)
            require(stream.getpeername() in ("", b""))
    else:
        require(fd <= 4 and (stat.S_ISFIFO(mode) or stat.S_ISCHR(mode)))
require(os.get_inheritable(3) and os.get_inheritable(4))
require(len(os.listdir("/proc/self/task")) == 1)

lib = c.CDLL("libseccomp.so.2", use_errno=True)
lib.seccomp_init.restype = c.c_void_p
policy = c.c_void_p(lib.seccomp_init(0x7fff0000))  # SCMP_ACT_ALLOW
require(policy.value)


class Comparison(c.Structure):
    _fields_ = [("arg", c.c_uint), ("op", c.c_int),
                ("value", c.c_uint64), ("mask", c.c_uint64)]


def deny(name, condition=None):
    number = lib.seccomp_syscall_resolve_name(name.encode())
    require(number >= 0)
    block = 0x00050000 | errno.EPERM
    require(lib.seccomp_rule_add_array(policy, block, number, int(condition is not None),
                                       c.byref(condition) if condition else None) == 0)


# Only Unix IPC may be created. Deny even Unix connect and alternate I/O paths.
for call in ("socket", "socketpair"):
    deny(call, Comparison(0, 1, socket.AF_UNIX, 0))  # SCMP_CMP_NE
for call in ("connect", "io_uring_setup", "io_uring_enter", "io_uring_register",
             "pidfd_getfd", "setns", "ptrace"):
    deny(call)
require(lib.prctl(38, 1, 0, 0, 0) == 0)  # PR_SET_NO_NEW_PRIVS
require(lib.seccomp_load(policy) == 0)
require(lib.prctl(21, 0, 0, 0, 0) == 2)  # PR_GET_SECCOMP
require(lib.connect(-1, None, 0) == -1 and c.get_errno() == errno.EPERM)


def probe():
    for family, host in ((socket.AF_INET, "127.0.0.1"), (socket.AF_INET6, "::1")):
        for kind in (socket.SOCK_STREAM, socket.SOCK_DGRAM):
            try:
                with socket.socket(family, kind) as client:
                    client.settimeout(1)
                    client.connect((host, 38127))
            except OSError as error:
                require(error.errno == errno.EPERM)
            else:
                sys.exit("BLOCKED: forbidden connection")


probe()
child = os.fork()
if child == 0:
    probe()
    os._exit(0)
require(os.waitpid(child, 0)[1] == 0)
print("pre-exec: no inherited network sockets, 4 parent + 4 child EPERM", flush=True)
os.execv(os.environ["SHELL_PATH"], [os.environ["SHELL_PATH"], *sys.argv[1:]])
