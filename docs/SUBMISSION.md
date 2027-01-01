# TrustProbe release and review guide

**[Try the live demo — no installation](https://trustprobe-demo-omdesai69.vercel.app/Trust-Probe/)** · [Checkout](https://trustprobe-demo-omdesai69.vercel.app/Trust-Probe/workspace.html#shop) · [Playground](https://trustprobe-demo-omdesai69.vercel.app/Trust-Probe/workspace.html) · [Instructions](https://trustprobe-demo-omdesai69.vercel.app/Trust-Probe/instructions.html)

[Download TrustProbe.zip](https://github.com/omdesai69/Trust-Probe/releases/download/tp-045/TrustProbe.zip) · [SHA-256](https://github.com/omdesai69/Trust-Probe/releases/download/tp-045/TrustProbe.zip.sha256) · [Release notes](https://github.com/omdesai69/Trust-Probe/releases/tag/tp-045)

Follow the [one-minute walkthrough](../README.md#60-second-walkthrough) online or [start the extracted dashboard](../README.md#extracted-demo) with Node 24.22.3. The two recorded reports open without Node. Use the runnable ZIP for the built dashboard. GitHub’s source archives omit it.

Both ZIP names identify the same 172,613 bytes. The original [versioned ZIP](https://github.com/omdesai69/Trust-Probe/releases/download/tp-045/TrustProbe-tp-045.zip), [guide](https://github.com/omdesai69/Trust-Probe/releases/download/tp-045/START-HERE.md) and [checksums](https://github.com/omdesai69/Trust-Probe/releases/download/tp-045/SHA256.txt) remain valid. The candidate label inside `START.md` predates publication.

<a name="candidate-coverage"></a>

## Release verification

On 1 January 2027, signed-out Chromium checks at 1440 and 390 pixels covered checkout replay, comparison, both recorded reports, three Playground examples, navigation and downloads. The ten site files and license notices matched the runnable release. These were automated checks with synthetic observations.

Tag `tp-045` identifies [the tested code](https://github.com/omdesai69/Trust-Probe/commit/5f45fbac8cb3ac41e8390339c5ca7ce32600f914). The [validation run](https://github.com/omdesai69/Trust-Probe/actions/runs/52955162398) used `build/tp-043-final-experience`. The [executed job](https://github.com/omdesai69/Trust-Probe/actions/runs/52955162398/job/163954224060) checked out that commit on Ubuntu 24.04. Later documentation changes are outside that run.

| Evidence | What it establishes |
| --- | --- |
| D4 and separate shop | The isolation check passed first. Each of regression, current and gap opened and closed six browser contexts. The observed gate exits were 1, 0 and 2. |
| Product and developer checks | The combined step ran type checks, rule and browser cases, synthetic audits, report checks, build and privacy checks. The redundant Product step was skipped. Each 35-decision matrix had 7 true positives, 17 true negatives, 6 inconclusive and 5 unsupported outcomes. These are fixed fixtures. |
| Release checks | The job exercised the packaged routes, responsive layouts, downloads and three repeat runs per store. CI uploaded no kit. The distributed ZIP was verified separately by checksum, clean extraction and replay. |

[Reproduce a comparison](DEVELOPERS.md#reproduce-the-checkout) · [Engineering history](../evidence/README.md) · [Model records](../evidence/model-routing.csv) · [Prompt excerpts](../evidence/prompts.md)

## Before a submission

- Review the actual entry form, deadline, eligibility, required links, AI disclosure, upload limits and terms. The hosted demo and runnable backup are available. Contest submission is a separate step.
- Keep personal data, raw observations, private records and any submission files out of the public project. Review [notices](NOTICES.md) and [scope](REQUIREMENTS.md).
- Use the [first-time trial](MAINTAINERS.md#first-time-trial) with a new reviewer. Automated layout and keyboard checks leave human usability and screen-reader testing open.
- Check [source verification](MAINTAINERS.md) before making further claims. Saved reports describe synthetic observations. The in-memory simulation and browser collector produce separate evidence.

## Historical checkpoints

The following notes describe earlier plans and incomplete reviews at the time. Use the current guide above for tp-045.

<details>
<summary>Earlier TP-033 and TP-012 checklists</summary>

### TP-033 local owner review

- [ ] Review the exact candidate commit, outgoing branch history, private checksums and distribution boundaries. Recheck the remote tip and candidate availability only with separate permission.
- [ ] Verify the [runnable ZIP](../README.md#extracted-demo) and [source checks](../README.md#run-a-developer-check). Use the [first-use trial](MAINTAINERS.md#first-time-trial). TP-012 video and TP-022 package are historical.
- [ ] Only after a separate decision, validate the exact candidate once. Check the [command map](#historical-candidate-coverage) against the actual log, including the containment result, all outcomes and repeat timings. A projection replay does not authenticate the local ZIP.
- [ ] Keep eligibility proof, redaction review, CI, manual accessibility review and first-time timings separate. Review all permission and submission requirements before any distribution. This checkpoint is local.

#### Historical candidate coverage

The only proposed additional push branch is `build/tp-033-release`. It inherits the strict TP-028 profile. The original read permission, timeout, pinned runtime, containment wrapper, shell diagnostics and frozen labels apply. Each gate needs the prior steps to succeed. No outputs are uploaded.

| Gate | What runs once unless noted |
| --- | --- |
| Setup and D4 | Existing pinned checkout, Node, npm, locked install, headless shell, wrapper and descriptor isolation experiment. No browser suites if that fails. |
| Paid extras | Four paired comparisons. The combined step owns the five offline tests. |
| Developer validation | Typecheck, seven fee tests, three consumer tests, four report tests, four workspace tests, four CLI replay tests, static fee reports at three widths, readiness (18 × 3), fee integration (18 × 3), five paid-extra tests, sixteen consent tests, six consent journeys. |
| Product coverage in combined step | `npm test`, boundaries (3), checkout (3), consent (7), `test:browser`. Both modes must match every identity and outcome over 35 decisions each. Require an absent reports folder, both scenario audits, `test:reports` (3 pair tests, report checks, dashboard), `build` (demo:fix, snapshot and Vite), privacy and diff check. |
| Duplicate handling | The standalone Product step skips this exact ref. The combined commands include its typecheck, boundaries, store audits, consent and reports plus checkout, build and privacy. Reuse the two scored matrices at release. |
| Release gates | Package fresh pairs with the established fixture replay, check all ten paths and root, seven dashboard widths and seven workspace widths including six editable download loops (1440 and 390 × three checks), then verify:release (three consecutive runs per store, maximum 60 seconds each) and diff check. The local archive needs both original pinned recordings. |

### TP-012 owner review (historical)

- [x] Owner accepted TP-011R for contained Linux and Windows static reports. TP-012 covers branch work, local packaging and Linux checks.
- [x] Recorded dashboard and two offline reports prepared locally. Review the [evidence index](../evidence/README.md), [model routing](../evidence/model-routing.csv), [agent instructions](../AGENTS.md), [notices](NOTICES.md) and [requirements](REQUIREMENTS.md).
- [ ] The owner skipped personal manual testing for this review. The [first-time trial](MAINTAINERS.md#first-time-trial) is still open. Record independent elapsed time, findings, assistance and access to evidence and reproduction steps. Manual keyboard, focus, visual quality and Narrator review also remain open.
- [ ] Resolve the clean Windows repeatability and cross-host gate with the owner. Only Linux contained audits and Windows static reports have acceptance.
- [ ] Confirm participant eligibility, exact deadline and time zone, scoring, permitted AI disclosure, evidence format and whether an offline runnable demo satisfies the rules.
- [ ] Confirm owner review of final SHA, CI, redactions, notices and recorded labels. Exclude raw captures, personal data, browser state, unreviewed images and ignored reports from public source.
- [ ] Obtain separate approval for main integration, publication, deployment and submission. Record the approved revision and delivery links.

### Scope of the automated review

The recorded local candidate is suitable for reviewing the synthetic comparison. The consent, mandatory price and paid-extra checks each have a scoped negative and a suspected issue in the two samples. Browser accessibility-tree checks cover exposed names and expansion states. They cannot establish what Narrator speaks or how easily a person finds the evidence. Confirm current commit and run together in the branch history. Do not count a preview as a user trial.

Historical host assessment only. The repository was public at the earlier review. Public repositories qualify for GitHub Free Pages under the [Pages limits](https://docs.github.com/en/pages/getting-started-with-github-pages/github-pages-limits). The static output is under 1 MB against a 1 GB site limit. Traffic and build limits still apply. Account settings, deployment and hosted requests are unverified. Until verified, only the local demo is available. A required public demo URL would block submission.

</details>
