# TrustProbe requirements

> **Original requirements.** The milestones and approval status below reflect their original dates. See [release verification](SUBMISSION.md#release-verification) for current coverage and [the developer guide](DEVELOPERS.md) for setup.

TP-001 and TP-004 · Stage 1: Understand · 3 December 2026

The project brief establishes the safety, cost and delivery constraints below. The bounded Stage 1 feasibility results are recorded in [Feasibility evidence](FEASIBILITY.md). MVP implementation remains subject to owner approval.

## Repository baseline

The checkout started clean on `main` at `19dddc6` (`Initial commit`), aligned with the locally cached `origin/main`. The initial commit contains `README.md`, `LICENSE` (MIT) and `.gitignore`. The `origin` fetch and push URLs both point to `https://github.com/omdesai69/Trust-Probe.git`. The public GitHub page confirms repository visibility. Git configuration was inspected without changes. [TrustProbe on GitHub](https://github.com/omdesai69/Trust-Probe)

## Problem, users and success

An authorized reviewer needs to see whether a website's behavior matches the choices and prices it presents. A banner disappearing cannot establish whether tracking stopped, and a final cart total alone cannot show when a fee or add-on appeared. TrustProbe should record comparable journeys and the specific observations needed to reproduce a finding. Hidden fees and manipulative choices are documented consumer protection concerns. [FTC staff report](https://www.ftc.gov/system/files/ftc_gov/pdf/P214800%20Dark%20Patterns%20Report%209.14.2022%20-%20FINAL.pdf)

- **Primary users** are frontend developers and QA testers verifying consent and checkout changes on test stores they control. They can reproduce a finding, change the fixture or application, and rerun the scenario to check the fix.
- **Secondary users** are students, maintainers and judges exploring the synthetic examples. They can compare ShadyKart and FairKart, inspect the recorded evidence and run the same scenarios locally.
- **MVP success** means a first-time user can run both bundled scenarios from the README and identify the evidence for all three ShadyKart checks, with zero alerts on FairKart and explicit coverage limits. The public report is free to view and clearly labeled as recorded. Section [Acceptance criteria](#acceptance-criteria) defines release gates.

## Prior work and differentiation

| Reference | Verified capability and implication for TrustProbe |
| --- | --- |
| Webbkoll | Uses Chromium to record cookies and requests from a passive visit. It establishes that browser instrumentation is already available in a public privacy tool. [Webbkoll methodology](https://webbkoll.5july.net/en/about) |
| Consent-O-Matic | A browser extension applies a user's preferences to configured consent banners. Its rules illustrate the maintenance effort involved in supporting varied banners. [Project documentation](https://github.com/cavi-au/Consent-O-Matic) |
| OpenWPM | Firefox and Selenium measurement framework with several instrumentation hooks for large-scale studies. Its setup and general-purpose data collection would add scope to this project's fixture-first workflow. [OpenWPM](https://github.com/openwpm/OpenWPM) |
| Matte et al. and Mathur et al. | Prior work already measures what happens after rejecting consent and detects hidden costs and sneak-into-basket behavior. These methods and pattern categories are precedents. [Cookie consent study](https://arxiv.org/abs/1911.09964) · [Dark Patterns at Scale](https://arxiv.org/abs/1907.07032) |
| Consenti | Its local scanner documents no-choice, reject-all and accept-all journeys with network and storage capture, JSON and self-contained HTML. Both the local consent comparison and the portable report overlap with TrustProbe. The proposed TrustProbe workflow also exercises checkout with paired, independently labeled fixtures. [Consenti scanner documentation](https://consenti.dev/guides/ecosystem/scanner) |
| ConsentCheck | Its hosted scanner documents tracker and cookie checks before a choice, a post-reject network check and an accept control for Consent Mode. TrustProbe targets local QA on authorized fixtures using named signals, explicit phase boundaries and checkout evidence in the same workflow. [ConsentCheck methodology](https://getconsentcheck.com/) |
| DPOfficer.in DPDP Compliance Scanner | Documents public-page privacy notice and banner heuristics, with manual browser capture for storage, tracker scripts and pre-ticked controls. TrustProbe's proposed evidence covers controlled interactions and reconciled cart charges, and leaves DPDP compliance assessment outside scope. [DPOfficer.in scanner](https://dpofficer.in/scan) |
| DarkPatternAudit | Publishes a synthetic comparison shop and a sample report documenting an unsolicited cart add-on and undisclosed checkout fees with itemized evidence. TrustProbe's proposed QA gate combines consent paths with a removal comparison, independently labeled outcomes and three-run repeatability. [Pattern Gym](https://darkpatternaudit.tech/demo/) · [Sample report](https://darkpatternaudit.tech/sample-report/) |
| Lumen | Documents a browser extension with pre-checked basket detection and a product-to-checkout price state machine. TrustProbe's proposed evidence requires staged disclosures and itemized reconciliation, plus matching cart and review deltas after add-on removal. [Lumen detector documentation](https://github.com/hayattcodes/lumen_dark_pattern_detector#detectors) |
| Jagriti tools | The Department of Consumer Affairs describes tools for consumer protection and a dashboard that generates reports for regulatory scrutiny. Comparative coverage of checkout evidence and reproduction steps remains a research gap. [Department of Consumer Affairs](https://www.pib.gov.in/PressReleasePage.aspx?PRID=2132170&lang=2&reg=48) |

The proposed differentiator is a local regression workflow that combines consent and pre-order checkout in one reproducible report. Reviewers can inspect the earlier disclosure, the reconciled price change and the matching cart and review changes after removal, then rerun the paired cases. The comparison reflects publicly documented capabilities. Head-to-head accuracy, undocumented behavior and broader market coverage remain research gaps.

## MVP scope and non-goals

**TP-013 local prototype.** The owner separately authorized offline FR-04 analysis of developer-supplied synthetic observations for one fixed handling fee. [Format and limits](fees.md). Browser permissions and release gates still apply.

**P0** is the proposed release scope. Start with one desktop Chromium configuration, one locale and currency (proposed `en-IN` and `INR`), top-level consent controls, and one signed-out, single-item checkout. Under the TP-006 owner decision, bundled and compatible user-owned synthetic stores must use the [runner-controlled adapter](../ARCHITECTURE.md#scenario-and-execution-boundary). Independently listening services and remote targets are unsupported in the MVP.

To adapt an owned store, wrap synthetic handlers and assets in a reviewed in-process factory with fresh state per context. Register the approved revision, virtual loopback origin, in-memory routes and action map. Reference the alias in a declarative scenario with markers, inputs, windows and signal definitions. Keep detector code unchanged. Keep expected answers outside the adapter, pages and scenario. Only the independent evaluator compares frozen predictions with those labels.

Before browsing, verify that the browser cannot connect directly to any network destination, including loopback. Stop if containment cannot be verified. Windows and Linux proof remains pending. TP-007 requires separate owner approval.

Prioritize verified evidence, the shared runner and the consent check, then reuse the workflow for checkout. If a check misses its gate, ask the owner to approve a smaller release and mark the omitted check unsupported.

| Deferred feature | Reason |
| --- | --- |
| Post-logout privacy residue | Requires a separate authenticated workflow, stronger data handling and a definition of harmful residue. |
| False urgency | A resetting timer is measurable on a fixture. Establishing whether a real claim is false needs independent evidence. |
| SARIF | Adds a second report format. Revisit if a concrete downstream consumer needs it. |
| Reusable Codex Skills and custom MCP integration | Revisit after the CLI and reports stabilize and there is a repeated workflow worth automating. |

Explicit non-goals include universal site compatibility, broad automated tracker classification, legal certification or security guarantees, production penetration testing, authentication bypass, live orders or real payments, a browser extension, a cloud scanner, a database or cloud backend, and AI-dependent verdicts.

## Functional requirements

| ID | Priority | Proposed requirement |
| --- | --- | --- |
| FR-01 | P0 | Run a validated, versioned, declarative scenario from a local CLI. Define allowed fixture origins, deterministic inputs, stage markers, actions, observation windows and named tracking rules. Reject malformed or out-of-scope scenarios with actionable errors. Keep executable scripts out of scenario files. |
| FR-02 | P0 | Use a fresh browser context per journey, observe from before navigation, bound waits and close contexts on failure. Reject navigation or requests beyond declared approved fixture origins, including redirects, and stop before any order or payment action. Treat a block that changes relevant behavior as a coverage gap. |
| FR-03 | P0 | Compare no-action, explicit accept and explicit reject journeys in fresh sessions. Within documented windows, detect configured non-essential request events or newly observed configured cookie presence before choice or after verified rejection. Use acceptance to show that the configured signal is observable. |
| FR-04 | P0 | Compare visible prices and disclosures at product, cart and final pre-order review stages. Report a suspected drip-pricing issue only when a new mandatory line item explains an increase under equivalent inputs and the captured earlier stages lack that disclosure. |
| FR-05 | P0 | Check whether a distinct optional paid add-on enters the cart without an inclusion action. Use a paired remove or deselect path and a matching line-item and total change to establish that the default carried a charge. |
| FR-06 | P0 | Apply deterministic rules to normalized observations and report the outcome of each check. Emit a versioned JSON report containing the rule and scenario versions, browser version, scope and windows, safe observations, explanations, screenshots or a reason for withholding them, and reproduction steps. |
| FR-07 | P0 | Use the same normalized evidence for an accessible React dashboard and a portable HTML report that works offline. Label all public samples **Recorded results** and link to local run instructions. Serve the public dashboard as static assets without a live-audit control or runtime service. |
| FR-08 | P0 | Ship paired synthetic ShadyKart and FairKart scenarios with reproducible positive and negative fixtures. Use mock consent events and pre-order screens only. Fixture ground truth must be independent of the detector output. |

## Check semantics and support boundaries

- **Consent.** Match explicit request origin and safe route patterns or known cookie names scoped to the configured host. Record the classification rationale in the scenario. Use identical inputs and timing across paths. Start the post-rejection window on a visible acknowledgment or verified preference state. A request started earlier does not count merely because its response arrived after rejection. A retained cookie does not count as newly set. Keep pre-choice and post-reject observations attributable to their own phases. Unknown hosts, first-party proxying, transient cookies between samples, service-worker activity outside instrumentation, fingerprinting and server-side activity limit coverage. Third-party traffic alone establishes no tracking purpose. [Playwright isolation](https://playwright.dev/docs/browser-contexts) · [Playwright network coverage](https://playwright.dev/docs/network#missing-network-events-and-service-workers)
- **Drip pricing.** Compare visible itemized prices in integer minor units. Hold SKU, quantity, discounts, locale, currency, destination and shipping selection equivalent wherever they are known. Capture the relevant earlier disclosure regions and reconcile the delta to line items. Previously disclosed charges, correctly attributed tax or delivery estimates updated after a promised location or shipping input, and user-selected extras are negative cases. Missing disclosure coverage, unexplained totals or uncertain conditions yield an inconclusive result. Attribute an optional add-on to the basket check so its charge is counted once.
- **Basket sneaking.** Compare equivalent carts before any add-on action and after deselection or removal. A paid line item must be separable from the base product and persist to the relevant review stage. Free gifts, disclosed bundles with no separately charged extra and intentional add-on selections are negative cases. Ambiguous selection history or irreconcilable charge changes yield an inconclusive result.

Every check has one outcome: **suspected issue** when its rule conditions are met, **no match within scope** when the supported observation completes and the conditions are absent, **inconclusive** when evidence is incomplete or contradictory, or **unsupported** when a declared prerequisite falls outside scope. Separately label verified facts as **confirmed observations**, such as a matched request start or a displayed fee. A failed accept control makes a consent no-match inconclusive. Any independently verified positive observation may still be shown with its limited coverage. Report findings as evidence for review, without claims about intent or legal compliance.

## Non-functional requirements

| ID | Priority | Requirement and verification |
| --- | --- | --- |
| NFR-01 | P0 | Use only owned or explicitly authorized targets, isolated browser sessions and synthetic inputs. Run automated integration tests only on controlled fixtures. Test invalid origins, cross-origin navigation and the stop before submission against local fixtures. |
| NFR-02 | P0 | Persist only allowlisted fields. Exclude headers, cookie values, bodies, raw URLs with sensitive paths or parameters, traces, browser state and raw page dumps. Mask or crop screenshots before saving and withhold unsafe captures. Escape report content and restrict asset references. Seed synthetic secrets and check outputs, logs and rendered images for leaks before release. |
| NFR-03 | P0 | Keep verdicts independent of runtime LLMs, wall-clock dates, and external services. Pin tools and browser revisions after feasibility approval, sort outputs consistently, and verify that the same normalized input produces identical verdicts. Fail explicitly on missing data and timeouts. |
| NFR-04 | P0 | Require ₹0 additional development and runtime spend, no keys, trials, payments, database or backend services. Validate clean setup on the developer's supported Windows host and Linux CI. After dependency setup, verify local fixtures and reports work without external network access. |
| NFR-05 | P0 | Provide copyable setup and run commands, understandable failures, textual statuses, keyboard navigation, visible focus and screenshot descriptions. Use at least 4.5:1 for normal text contrast. Test the core report flow with keyboard only. [WCAG 2.2](https://www.w3.org/TR/WCAG22/) |
| NFR-06 | P0 | Run deterministic rule tests and browser regressions on controlled fixtures. Preserve incremental Git history and owner checkpoints. Capture actual Codex prompts, tool choices, available model and reasoning settings, reviewer decisions and verification evidence as work happens. Sanitize any material before publication. |

## Stack and cost assessment

| Candidate | Proposed decision and trade-off |
| --- | --- |
| TypeScript and Node.js LTS | Try TypeScript for typed rules and report data, with one pinned Node LTS line. Node 24 is a candidate shared by current Playwright and Vite requirements. TypeScript adds compilation and type-checking. Node's core is MIT with bundled notices. [TypeScript license](https://github.com/microsoft/TypeScript/blob/main/LICENSE.txt) · [Node release status](https://nodejs.org/en/about/previous-releases) · [Node license](https://github.com/nodejs/node/blob/main/LICENSE) · [Vite requirements](https://vite.dev/guide/) |
| Playwright and Chromium | Try Playwright for browser contexts, locators and screenshot capture. Limit the download and support promise to its pinned Chromium build. Confirm host compatibility, including the Windows version, before committing. Playwright is Apache-2.0 and Chromium is BSD-style with third-party notices. [Playwright requirements](https://playwright.dev/docs/intro) · [Browser installs](https://playwright.dev/docs/browsers) · [Playwright license](https://github.com/microsoft/playwright) · [Chromium license](https://chromium.googlesource.com/chromium/src/+/main/LICENSE) |
| React, Vite and Tailwind CSS | Retain React, Vite and Tailwind CSS for the final static dashboard. Deliver deterministic, versioned JSON and a portable HTML report for the same normalized results. All three use MIT. [React license](https://github.com/facebook/react/blob/main/LICENSE) · [Vite license](https://github.com/vitejs/vite/blob/main/LICENSE) · [Tailwind license](https://github.com/tailwindlabs/tailwindcss/blob/main/LICENSE) |
| Zod, JSON and YAML | Use versioned JSON first. Runtime validation is required even with TypeScript. Try small explicit validators and use Zod (MIT) if schema maintenance warrants it. YAML adds a parser and another input format to support. The candidate `yaml` package uses ISC. [Zod license](https://github.com/colinhacks/zod/blob/main/LICENSE) · [yaml license](https://github.com/eemeli/yaml/blob/main/LICENSE) |
| Vitest and Playwright Test | Prefer one test runner initially. Try Playwright Test (Apache-2.0) for browser regressions and simple rule assertions. Built-in `node:test` is a low-dependency alternative for rule tests. Add Vitest (MIT) only if the existing runners leave a specific testing gap. [Playwright](https://github.com/microsoft/playwright) · [Node test runner](https://nodejs.org/api/test.html) · [Vitest license](https://github.com/vitest-dev/vitest/blob/main/LICENSE) |
| Git, GitHub Actions and GitHub Pages | Use Git (GPLv2) for source history. GitHub documents free standard hosted runners for public repositories and Pages availability on GitHub Free for public repos, subject to usage limits. Use standard Linux runners, avoid paid storage usage, and keep Pages to sanitized recorded results. Fallback is a local report and runnable release, subject to submission rules. [Git license](https://github.com/git/git/blob/master/COPYING) · [Actions billing](https://docs.github.com/en/billing/concepts/product-billing/github-actions) · [Pages limits](https://docs.github.com/en/pages/getting-started-with-github-pages/github-pages-limits) |

₹0 assumes an existing computer, internet access for downloads and any existing no-cost Codex access needed for development. Local usage and public viewing must work independently of Codex access. Check the locked dependency notices before distribution. Start with authored synthetic tracker rules. DuckDuckGo Tracker Radar's data carries CC BY-NC-SA 4.0 terms and is a poor fit for bundling by default. [Tracker Radar licensing](https://github.com/duckduckgo/tracker-radar#licensing)

## Risks and mitigations

| Risk | Mitigation |
| --- | --- |
| Dynamic DOM, localization, selectors and banners in frames | Prefer role/name locators or stable fixture identifiers, wait for scenario markers, bound retries, and report missing or ambiguous selectors. Keep frame-heavy and alternate-locale flows outside v1. |
| Timing, late beacons, caches and browser variability | Use independent contexts, pinned tooling and bounded observation windows. Report the exact windows and known blind spots. Treat intermittent coverage as inconclusive and investigate flaky fixtures before release. |
| Tracker classification or false attribution | Use exact, explained fixture rules and an accept control. Keep unknown endpoints unclassified. Preserve phase and action evidence so reviewers can challenge a match. |
| Legitimate fees and noisy total changes | Record staged disclosures, matching checkout inputs and itemized amounts. Include applicable tax, destination-dependent shipping and chosen options in negative fixtures. |
| Sensitive evidence and unsafe interactions | Limit scope to approved synthetic flows, block out-of-scope destinations, avoid irreversible controls and check for leaks in reports, screenshots, console output and CI artifacts. |
| Scope, cost or eligibility drift | Set early technical go/no-go gates, defer integrations, and confirm competition eligibility promptly. Keep a runnable local path independent of hosting. |

## Acceptance criteria

Use pre-labeled fixture variants with at least two positives, two negatives, one inconclusive and one unsupported case per check. One fixture can cover several checks, but score every fixture/check pair independently.

| Check | Positive fixtures | Negative fixtures | Non-verdict fixtures |
| --- | --- | --- | --- |
| FR-03 consent | Configured request starts before choice only. Configured request starts after verified rejection only. | Configured signal appears only after accept. Essential traffic continues while the configured non-essential signal appears only after accept. | Configured reject step never settles or accept control fails (inconclusive). Reject journey requires an unsupported frame (unsupported). |
| FR-04 pricing | Fixed mandatory handling fee first shown at review. Distinct mandatory service fee first shown at cart and retained at review. | Mandatory fee shown in the initial disclosure. Previously explained delivery quote updates when the fixed test destination is entered. | Visible total cannot be reconciled (inconclusive). Comparison requires multiple currencies (unsupported). |
| FR-05 basket | Paid warranty preselected. Paid protection line auto-added without a toggle action. Both are verified by removal. | Optional add-on is deliberately selected. Free gift or bundled item has no extra charge. | Add-on removal changes an unrelated discount and obscures the charge delta (inconclusive). Comparison requires an authenticated cart (unsupported). |

- **Rule and browser release gate.** All 18 or more labeled pairs return the expected outcomes. On supported positive and negative pairs, report TP, FP, TN and FN per check and overall, with precision `TP/(TP+FP)` and recall `TP/(TP+FN)`. Target 100% precision and recall on these fixtures, with zero inconclusive or unsupported outcomes on labeled supported cases. Report inconclusive and unsupported rates separately over all attempted pairs. Treat zero denominators as unavailable. These measures describe the suite only.
- **Repeatability and runtime.** Run the bundled ShadyKart and FairKart scenarios three consecutive times on the developer machine and on standard Linux CI. Expect all three intended ShadyKart flags, zero FairKart flags and identical normalized outcomes and evidence facts across repetitions. Record elapsed time and target at most 60 seconds per bundled scenario after setup, subject to the experiments. Screenshots and timing metadata can vary.
- **Boundaries and privacy.** Verify cross-origin redirects and disallowed actions stop, malformed scenarios fail before browsing, and completed reports contain the required structured evidence. Verify zero seeded secret leaks in the CLI, JSON, portable HTML, images and public build. Add explicit regression cases for a pre-reject request completing late and for one basket charge appearing in both checkout views.
- **Usability and release.** Ask one first-time user to follow the README, run both bundled scenarios within 15 minutes after prerequisites and downloads, and locate the relevant evidence and reproduction steps. Check that both recorded cases render all required evidence in the dashboard and offline HTML. Verify the keyboard path to details, visible focus, contrast, textual statuses, screenshot descriptions and recorded-results labels. Verify that the deployed demo requests only its static assets and needs no keys. Check free-plan eligibility for the proposed static host. If hosting is unavailable, verify the local release and document the submission impact.

## Feasibility experiments

The authorized experiments use local synthetic fixtures. POC-01 through POC-03 account for 9 hours of the original 12-hour time box. Record actual attempts, elapsed time, outcomes and fallback decisions in [Feasibility evidence](FEASIBILITY.md).

| ID and time | Pass condition | Fallback if it fails |
| --- | --- | --- |
| POC-01 · 2 h · Browser and boundaries | On the developer's host, run a local fixture three times in fresh contexts, show no cookie carryover and stop a disallowed local redirect before it is reached. | Try a supported Linux environment if Windows is incompatible. Keep scope loopback-only and block progression if target boundaries cannot be enforced. |
| POC-02 · 3 h · Consent | Repeat accept, reject and idle journeys three times on each of two consent variants. Distinguish pre-choice and post-reject request starts, reproduce the expected clean and suspect results, and exclude a late response to an earlier request. | Limit v1 to named request events and first-party fixture routes. Escalate a scope cut if phase attribution remains unreliable. |
| POC-03 · 4 h · Checkout | Repeat the independently labeled FR-04 and FR-05 cases three times. Compare visible product, cart and pre-order review prices in INR minor units, verify paid add-ons by removal and reconcile any mandatory finding independently of optional charges. Exercise negative, inconclusive and unsupported cases. Reach no submission endpoint. | Narrow to fixture-provided itemized totals and one checkout template. Defer any detector whose evidence remains ambiguous, with owner approval. |

The owner skipped standalone POC-04. Its evidence completeness, seeded leak checks, keyboard accessibility and free static hosting checks remain release gates under [Acceptance criteria](#acceptance-criteria).

## 30-day feasibility and approval gates

The estimate assumes about 2–3 hours per day and a fixture-first scope. Delivery is plausible if the browser, consent and checkout experiments pass early. Site generalization and stretch integrations would consume the time reserved for correctness and release.

| Days | Milestone |
| --- | --- |
| 1–6 | Review this brief, verify eligibility and rules, run the time-boxed experiments, then approve check scope and stack. |
| 7–13 | Build the scenario runner, consent comparison and sanitized evidence path. Review a real positive and negative fixture result before adding coverage. |
| 14–20 | Add checkout comparisons, paired fixtures, CLI instructions and the static report. |
| 21–26 | Run repeatability, privacy, accuracy and usability checks. Fix regressions and rehearse the release. |
| 27–30 | Reserve buffer, review disclosure and submission materials, and publish only after approval. |

**Competition check.** The organizer confirms a month-long contest. Its public FAQ describes the program as invite-only and lists at least one year of full-time experience for working software professionals. Confirm whether your invitation or participant rules specify a student route. The submitted brief's weights (30 lifecycle, 25 Codex capability fit, 20 model and reasoning discipline, 15 engineering craft, 10 originality), public repo, `AGENTS.md`, Codex Evidence Pack and demo or runnable release are planning inputs. The detailed rubric, artifact rules, deadlines and eligibility for this applicant remain pending confirmation through the organizer's participant materials. [GeeksforGeeks organizer page](https://www.geeksforgeeks.org/build-with-codex)

For lifecycle evidence, retain the decisions and actual checks at each milestone. Use routine Codex settings for bounded edits and reserve deeper reasoning for rule ambiguity, flaky tests and privacy review where it adds value. Record the reason for meaningful choices and capture settings only when visible.

**Stage 1 checkpoint.** POC-01 through POC-03 passed on the Windows developer host within their tested scopes. The evidence is ready for owner review. The next approval covers the Stage 2 implementation scope, stack, evidence contract, supported hosts and any detector or demo scope changes. Confirm competition eligibility and valid submission evidence. Public reports, demo and deployment require a later owner approval after privacy, accessibility and test results are available.
