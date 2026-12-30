# Prompt and decision sources

TP-011R routing correction. The owner confirmed GPT-6 Luna for both dashboard tasks. GPT-6.1 Terra Medium was prompted. The end screenshot shows High only at that point. Per-task effort and model selection rationale are unconfirmed. Original excerpts and prior commits are preserved.

These are short, sanitized excerpts from owner-supplied session captures or committed notes. They are not complete transcripts. Unquoted descriptions are summaries of the task, not reconstructed prompts. See [model routing](model-routing.csv) for the model, effort, reason and outcome, and [the evidence log](README.md) for results and limitations.

| Task | Instruction or decision preserved | Source and limit |
| --- | --- | --- |
| TP-022 | “Never spoof GitHub Actions variables to bypass local digest checks.” “Do not invent usage” | Owner authorized local commits, release preparation and offline verification only. No remote write, run or submission. |
| TP-020B | Owner approved one normal push of the accepted validation checkpoint and one automatic run. Inspect executed logs and stop on failure. | Sanitized summary of owner request. Linux validation only. No retry or additional remote write. |
| TP-021 | “This is an automated usability rehearsal, not a human usability certification.” | Direct owner request for a clean-copy check and one local evidence checkpoint if successful. Owner retains integration and release decisions. |
| TP-012 release preparation | Owner accepted TP-011R within Linux and Windows static limits and requested branch delivery with an owner checkpoint. | Summary of the direct instruction. Earlier owner-reported routing preserved. |
| TP-012 recorded preview | “Leave it running for my review.” | Owner requested a local recorded preview and offline report locations. The preview did not count toward the first-time Linux trial. |
| TP-012 final QA | “Never fabricate manual testing or missing evidence.” | Owner skipped personal manual testing and authorized scoped fixes, branch commits and pushes, and Linux CI. No Windows live audits, main integration, deployment or submission. The review request supplied no separate model or effort. |
| TP-001 / TP-002 | Define the MVP, then check isolation and target boundaries. | [Requirements](../docs/REQUIREMENTS.md) and [POC-01](../docs/FEASIBILITY.md). Original submitted prompts not archived here. |
| TP-003 / TP-004 | Check consent requests and storage; then test pricing and optional add-ons, including negative and ambiguous cases. | [POC-02 and POC-03](../docs/FEASIBILITY.md). A suggested follow-up in the composer does not establish what was submitted. |
| TP-005 | “I accept Stage 1 feasibility within documented limits and approve Stage 2” and “Skip network operations only. I will push manually.” | Owner capture and [plan](../PLANS.md). The manual push applied to that session only. |
| TP-006 | “I approve the TP-005 plan and authorize design, not implementation.” | [Design review record](../PLANS.md#progress-and-decisions). |
| TP-006 recovery | “Retry staging only the four TP-006 files.” Later: “Update PLANS.md only.” and “Stop before commit, push, or TP-007. Report results briefly.” | Owner-supplied messages. The first attempt was denied. Staging later succeeded; the original design effort was not relabeled. |
| TP-006R / TP-006A / TP-006R2 / TP-006C | Independent critique, targeted revision, independent re-review and owner scope decision. | [Decision history](../PLANS.md#progress-and-decisions) and [design](../ARCHITECTURE.md). Outcomes are preserved, not full submitted prompts. |
| TP-007A | Windows feasibility only. Stop if direct denial cannot be verified. | Owner-supplied result and proposed routing row; no full prompt or Windows run artifact in Git. |
| TP-007B / TP-007B-D1 | Linux feasibility followed by a diagnostic attempt. No relaxation of isolation checks. | [Two linked runs and commits](README.md). The job logs establish executions, not the full prompts or model telemetry. |
| TP-007B-D2 / D3 / D4 | Read-only sync and diagnosis, descriptor trace and Linux launcher isolation. | Owner retrospective. D3 blocked. Original prompts and D2 execution transcript unavailable. |
| TP-007 / TP-008 | “Implement, don’t just plan.” “Stop for owner review before TP-009.” | Current owner message and verified session metadata. Approved the design, supervised synthetic stores, pinned free tools, build branch commits/pushes and Linux CI. No main push, deployment, submission or checkout. |
| TP-009 | “Yes, I approve the observed checkout and both scenarios for TP-009.” “Continue the full TP-009 implementation, tests, offline HTML reports, evidence updates, branch push and CI verification as originally authorized.” | Owner clarification and verified session metadata. Original task also required independent labels, single attribution and a review gate before TP-010. Windows live browsing remains disabled. |
| TP-010 | “I accept TP-009 within documented Linux limits and authorize TP-010, necessary pinned free UI dependencies, branch commits/pushes and Linux CI.” “Build an accessible static comparison from verified reports without changing detection logic.” | Corrected session metadata: Codex Desktop, GPT-6 Luna (owner confirmed), effort unconfirmed. Authorized `build/tp-010` and Linux CI. Main push, deployment, submission, live Windows audits and TP-011 are outside this task. |
| TP-011 presentation follow-up | “Same session and model. I authorize these dashboard presentation fixes within TP-011. Preserve the original session metadata.” “Keep ‘Recorded results’ once, align the three verdicts before totals, explain the ₹49.50 disclosure difference from evidence, move removal math into paid-extras details, and format displayed milliseconds to at most one decimal.” | Owner-authored follow-up. Uses TP-010 routing metadata unchanged: Codex Desktop, GPT-6 Luna (owner confirmed), effort unconfirmed. Authorizes only the stated UI fixes, requested checks, local screenshots, `build/tp-011` commit/push and CI. No main push or deployment. |

## For the next task

Capture the following at the time of work, before the session is discarded. Link to the relevant commit, diff, run and decision rather than copying sensitive logs.

- **Task and date (UTC):** stage, allowed files and owner approval or stop point.
- **Actual input:** sanitized submitted prompt and material follow-ups. Mark redactions and missing excerpts. Do not present autocomplete, a later summary or an unsent draft as a submitted instruction.
- **Routing:** tool, visible model and effort, reason, and any task-specific switch. Keep one unique task ID in the CSV. Identify the source of retrospective labels.
- **Work:** actual commands, observed results, failures, fixes, limits and human decisions. Distinguish review, blocked, inconclusive and executed outcomes.
- **Git:** link a verified SHA when known. For the recording commit itself use the repository's pending-commit convention until the next approved backfill. Use no-commit when no code commit exists. Do not guess missing usage, dates or results.

TP-011R · “Cross-check detection accuracy, privacy, isolation and repeatability.” “Freeze independent labels before scoring.” Owner supplied Codex Desktop, GPT-6.2 Sol, High.

## TP-035

Owner excerpt “TP-035 | TrustProbe Checkout Lab”. The owner asked for the whole batch in one session with isolated controlled checks and the D4 boundary enforced. Authorized synthetic implementation and local review only. See the TP-035 evidence log for verification and omissions.

## TP-036

Owner prompt excerpts “Check a release”, “Respect D4”, “Stop for local owner review”. The owner approved one local implementation and verification session with synthetic examples and local commits. The later “continue” kept that scope. Evidence index records corrections, skip boundaries, checks and package digest.

## TP-037

Owner excerpts “Make TrustProbe usable from a separate developer project.” and “Do not trigger CI.” Owner approved one batch of local changes, synthetic tests, limited workflow preparation, review files and local commits. Publishing and remote operations remain reserved. Reviewed the previous local handoffs and resolved the product versus evidence IDs through Git ancestry. No human usability result or approval beyond the scoped request inferred.
