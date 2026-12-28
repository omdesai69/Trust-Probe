# TP-022 owner review

- [ ] Verify the local revision, SHA-256 and ZIP with the [recorded quick start](../README.md#quick-start--recorded-zip). Retire the TP-012 video for this candidate. Its source predates the receipt controls and three guides.
- [ ] Rehearse [the three source checks](../README.md#quick-start--developer-checks-from-source) separately. Record an independent human trial and any accessibility barriers.
- [ ] Review the exact push and resulting job together. [Combined validation](../evidence/README.md) passed at the TP-020 source only. Require containment, all three integrations, both matrices, new reports, privacy, browser bundle tests and repeat timings at this revision. Product commands run in the combined step. CI replay uses fresh timings. The local ZIP requires pinned recordings.
- [ ] Check redaction and permissions before distributing the evidence pack, guide, demo or source. Publication and submission require separate decisions.

## Candidate coverage

Only the exact candidate push adds this path. The combined step runs typecheck, boundaries, checkout, both store audits, consent, reports, build and privacy once under strict result checks. The separate Product step skips duplicate work. Release gates reuse both 35-pair scores from the combined step, package the fresh report pairs, test the bundle, then run three consecutive audits per store with a 60-second maximum per run. A failed prerequisite stops later steps. Timing on the developer host remains open.

## TP-012 owner review (historical)

- [x] Owner accepted TP-011R for contained Linux and Windows static reports. TP-012 covers branch work, local packaging and Linux checks.
- [x] Recorded dashboard and two offline reports prepared locally. Review the [evidence index](../evidence/README.md), [model routing](../evidence/model-routing.csv), [agent instructions](../AGENTS.md), [notices](NOTICES.md) and [requirements](REQUIREMENTS.md).
- [ ] The owner skipped personal manual testing for this review. The [first-time trial](../README.md#first-time-trial) is still open. Record independent elapsed time, findings, assistance and access to evidence and reproduction steps. Manual keyboard, focus, visual quality and Narrator review also remain open.
- [ ] Resolve the clean Windows repeatability and cross-host gate with the owner. Only Linux contained audits and Windows static reports have acceptance.
- [ ] Confirm participant eligibility, exact deadline and time zone, scoring, permitted AI disclosure, evidence format and whether an offline runnable demo satisfies the rules.
- [ ] Confirm owner review of final SHA, CI, redactions, notices and recorded labels. Exclude raw captures, personal data, browser state, unreviewed images and ignored reports from public source.
- [ ] Obtain separate approval for main integration, publication, deployment and submission. Record the approved revision and delivery links.

## Scope of the automated review

The recorded local candidate is suitable for reviewing the synthetic comparison. The consent, mandatory price and paid-extra checks each have a scoped negative and a suspected issue in the two samples. Browser accessibility-tree checks cover exposed names and expansion states. They cannot establish what Narrator speaks or how easily a person finds the evidence. Confirm current commit and run together in the branch history. Do not count a preview as a user trial.

The repository was public at review. Public repositories qualify for GitHub Free Pages under the [Pages limits](https://docs.github.com/en/pages/getting-started-with-github-pages/github-pages-limits). The static output is under 1 MB against a 1 GB site limit. Traffic and build limits still apply. Account settings, deployment and hosted requests are unverified. Until verified, only the local demo is available. A required public demo URL would block submission.
