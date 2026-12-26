# TrustProbe evidence log

**26 December 2026 · Stage 4 feasibility. Browser containment is not verified on either host.** The Linux harness is an experiment, not an audit runner. Neither a blocked launch nor a control connection establishes isolation.

[Task and model ledger](model-routing.csv) · [Prompt sources and gaps](prompts.md) · [Delivery decisions](../PLANS.md) · [Design](../ARCHITECTURE.md) · [Requirements](../docs/REQUIREMENTS.md)

## Containment experiments

The owner approved a supervised adapter for bundled and compatible user-owned synthetic stores. An arbitrary local listener or remote store is not an approved target. The browser must have an independent barrier against direct networking, including IPv4 and IPv6 loopback. If that barrier cannot be established, stop before browsing. A route handler or a quiet listener is not sufficient.

| Task and source | What happened | What it establishes |
| --- | --- | --- |
| TP-007A · Windows · owner-supplied Desktop report at [TP-006C](https://github.com/omdesai69/Trust-Probe/commit/57bf5642a59de1017c3964f67d6d51e16b9783b0) | **Blocked before launch.** All three firewall profiles allowed outbound traffic by default. The enabled outbound block rules inspected were address-limited. The check could not establish independent network denial including loopback. | No harness, listener, browser launch, request counts or Windows code commit. No host policy changed. The cached version string is not proof of a running version. |
| TP-007B · Ubuntu · [run 51943388488](https://github.com/omdesai69/Trust-Probe/actions/runs/51943388488) · [e13a712](https://github.com/omdesai69/Trust-Probe/commit/e13a71271e87af37a62ff1b8c762533de0999ef8) | **Inconclusive.** Unrestricted controls reached each loopback listener once. The job failed during containment or browser launch. The log identified only the phase. | Browser start and the precise cause are unknown. No verified denial counts. |
| TP-007B-D1 · Ubuntu · [run 51943979727](https://github.com/omdesai69/Trust-Probe/actions/runs/51943979727) · [b8ce75f](https://github.com/omdesai69/Trust-Probe/commit/b8ce75fc3d4b202e0a7b8ddea940d42c145bf394) | **Blocked before launch.** Unrestricted controls again reached each listener once. After the platform check, the wrapper found open non-socket descriptor 142 outside the permitted 0–4 range and stopped at `fd-142-range` (RequirementError, exit 1). | The descriptor's origin is unknown. Policy was not loaded. No parent or child probes ran. This identifies the diagnostic run's failure only. |

Each Linux control recorded **one IPv4 connection and one IPv6 connection** outside containment. These show the listeners worked. No run demonstrated browser denial, protected in-memory page delivery, revocation or safe port reuse. Zero probes executed is not a passing result with zero connections.

### Tools, checks and next decision

- **Windows:** PowerShell and Git checked the checkout and active policy (`git status --short --branch`, `git ls-remote origin refs/heads/main`, `Get-NetFirewallProfile -PolicyStore ActiveStore` and filtered outbound rules). Reported Windows 11 Home x64, Node 24.22.3, npm 11.19.1, Playwright 1.65.2. No browser measurements. Source: session report, not a CI job.
- **Linux:** [Workflow](../.github/workflows/tp-007b.yml) on Ubuntu 24.04, [Node harness](../experiments/tp-007b.cjs) and [Python wrapper](../experiments/tp-007b.py). Setup installed Chromium Headless Shell revision 1255. The workflow invoked `timeout 90s node experiments/tp-007b.cjs` after setup. The diagnostic session reported `node --check`, Python AST parsing and `git diff --cached --check` passed. These checks did not prove runtime behavior.
- **Decision:** Preserve both attempts, including failures, on main. The workflow listens only for pushes to `tp-007b-containment`. This checkpoint does not authorize a retry, permission changes, policy relaxation, the full TP-007 build or release. Investigate the extra descriptor before proposing another Linux run. Windows needs a separately approved environment with verifiable isolation.

## Earlier work

| Checkpoint | Evidence and human decisions |
| --- | --- |
| TP-001–004 · Understand | [Requirements](../docs/REQUIREMENTS.md) and [feasibility results](../docs/FEASIBILITY.md). The recorded Windows fixture regressions passed 3/3 isolation runs, 30/30 consent variants and 45/45 checkout runs (90 check outcomes). These controlled cases do not establish release accuracy or independent network containment. The owner accepted feasibility within these limits. |
| TP-005 · Plan | [Delivery plan](../PLANS.md). A restricted session could not finish Git operations. The owner staged, committed and pushed the plan manually, then verified the remote SHA. The owner approved design separately. |
| TP-006 / R / A / R2 / C · Design | [Architecture](../ARCHITECTURE.md) and [decision history](../PLANS.md#progress-and-decisions). Independent review requested changes to fixture identity, consent timing and checkout attribution. Re-review accepted the revised design subject to the owner's scope decision. The owner chose supervised fixtures and mandatory containment. The walkthroughs were not browser tests. |

### Corrections and limits of the record

- TP-006 staging initially failed because Git could not create `.git/index.lock`. The four draft files survived. A later Desktop session (GPT-6.2 Sol, Medium, as shown during recovery) staged them and clarified the earlier manual-push instruction. This was a continuation, not a second design draft. The design row retains High.
- TP-006C verification initially rejected the legitimate TP-005 SHA backfill, then assumed every historical commit contained the CSV. TP-003 introduced the CSV. The corrected check used commit existence, ancestry and task fit. The final session reported 14 requirement mappings, 37 local links and the staged whitespace check passed. These were documentation checks.
- The five TP-006 rows share the [design checkpoint](https://github.com/omdesai69/Trust-Probe/commit/57bf5642a59de1017c3964f67d6d51e16b9783b0); review rows do not imply separate code commits. TP-007A has no code commit. The two Linux rows identify the commits tested, not the later evidence update.
- Routing records are task-level, not a full account history. TP-001/002 settings were recorded retrospectively. The original TP-002 feasibility note did not verify effort; Medium is a later supplied label. Stage 4 settings come from the supplied session reports and screenshots, not account telemetry. No token counts or complete chat export are available here.
- This consolidation used ChatGPT and the GitHub connector to preserve existing work and record results. It is not a new Codex Desktop experiment or a rerun. The experiment results above refer to the original sessions and linked jobs.
