# TrustProbe architecture

> **Design history.** The milestones and approval status below reflect their original dates. See [release verification](docs/SUBMISSION.md#release-verification) for current coverage and [the developer guide](docs/DEVELOPERS.md) for setup.

**TP-006A · Stage 3 design only · 26 December 2026 UTC · Awaiting independent re-review.** The owner approved the [TP-005 plan](PLANS.md), not the build. This is a proposal for TP-007 onward. Examples, walkthroughs, pins and tests below are not implementation or execution evidence. [Requirements](docs/REQUIREMENTS.md) take precedence; [Windows feasibility](docs/FEASIBILITY.md) does not establish release readiness or Linux parity.

## TP-036 local release check

The workspace route and local Node driver project the same v1 inputs through analysis, comparison and decision. Each of three independent checks has a required candidate and an optional requested baseline. A consent finding does not imply gap-free controls. The release gate tracks issue and coverage separately, prefers exit 2 for any requested gap and preserves findings on other rows. Consent changes use the rule's journey, phase and signal identifiers. The receipt compatibility key remains private. Pair confirmation is a developer assertion about external fixture identity.

Results contain selected labels, projected line items, request times, presence intervals, coverage and fixed remediation. The input slots and transfer buffer are tab-local. Each slot owns its read revision. Switching versions or refreshing the draft invalidates old downloads. HTML is escaped, self-contained and script-free. The local driver uses bounded data reads and a unique destination on every requested export. The example application is an independent simulator and adapter. See [first run](README.md#check-a-release).

## TP-035 local checkout

The dashboard links to two in-memory workspace views. The shop records receipt snapshots on forward navigation, drops superseded stages on Back and preserves option actions. A replay retains the first completed visit while starting with clean defaults. The visitor’s mixed receipt stays separate from the isolated handling run and two fresh option controls. Only compatible rule results enter the existing comparison export. Guided observations use fixed synthetic aliases, explicit scope confirmation and independently entered totals. Edits invalidate results. Both paths reuse the v1 parser, rule projection and CLI input format.

## TP-033 local replay

Only the Playground retains typed settings alongside a result. The input download regenerates the v1 example from that snapshot, using After for a comparison. The report remains a separate projection. Imported runs cannot enter the editable download path. Automatic correction requires a complete current finding and no different saved baseline. Checkout files share a plain unsigned integer token check before numeric conversion. Consent still permits fractional document times. The detector decisions and frozen labels are unchanged.

## TP-032 local workspace

The original design below describes the recorded product. Its two store reports and three saved fix pairs remain immutable. The separate `workspace.html` entry generates synthetic observations or consumes one local v1 JSON input. It neither navigates to a target nor observes the browser. Static runtime assets cost no additional services or dependencies.

- Node adapters bind proxy detection and strict deep equality. The workspace accepts bounded UTF-8 text, checks structure, duplicate decoded keys and checkout integer syntax, then uses JSON.parse without a reviver. Only parsed data reaches the shared exact-field validators and decisions. JSON equality compares own keys recursively with ordered arrays. The 8 KiB CLI boundary bounds parsing and memory. Eight levels cover the nested receipts, 128 entries cover the largest consent list, and the string token limit accommodates escaped 24-character synthetic IDs.
- Fee, extra, basket and consent rules share one implementation per rule across these adapters. The frozen catalog's broader pricing ledger remains separate. The scenario and consent paths share the same timing constants. No runtime instrumentation, raw example files, reports or Node libraries enter the local entry.
- A Before snapshot keeps private comparison identity in memory. Require complete supported outcomes, the same source, rule and matching checkout identity, base and charge details. Extra comparisons require an observed option and matching mandatory lines. Consent comparisons require complete controls and journeys. Supplied pairs also require a developer confirmation of common mapping and fixed inputs. A comparison describes observations only.
- The versioned workspace export selects public rule results and static guidance. It omits comparison keys, item and option tokens, editor settings, filenames and raw input. Consent includes only validated timings, enumerated signals and boolean presence samples. Clear or switch to discard work. File read generations invalidate late completions. Print uses the displayed projection and excludes controls.
- Vite checks module IDs independently for dashboard, workspace and shared React runtime. The package allows exactly three static pages, two pairs of hashed entry assets and one shared runtime before adding the two verified offline HTML reports. The workspace blocks connections by CSP in production. All existing asset privacy checks still apply. See [negative tests](tests/privacy.ts) and [static verification](docs/MAINTAINERS.md#verify-the-local-workspace).

## One evidence path

A local CLI validates a scenario, runs isolated mock journeys, reduces observations to typed facts and applies three rules. Only owned, explicitly approved synthetic loopback stores are in scope. Findings describe behavior, not intent or legal compliance. Only an allowlisted, validated JSON report crosses the persistence boundary. Offline HTML and the static dashboard read that report; neither observes a browser, reruns rules nor infers a verdict from a store name.

| Proposed module | Input → output | Boundary |
| --- | --- | --- |
| CLI / scenario validator | Local JSON → `ScenarioV1` → resolved run plan | Data chooses among approved capabilities; it cannot grant permission. |
| Fixture host / isolated runner | Plan + owner-approved binding → one fresh context per journey | No labels, browser state or external destinations supplied by the scenario. |
| Consent and checkout observers | Transient browser events → `ObservationsV1` | Reduce at collection. No raw capture file or console forwarding. |
| Consent, pricing and basket rules | Comparable facts → `DecisionV1` per check | Pure comparisons; no Playwright handles, fixture labels, I/O, dates or model calls. |
| Evidence gate / writer | Facts + decisions + safe metadata → `ReportV1` | Reconstruct and validate allowed fields before **any** output. |
| Offline HTML / static dashboard | Validated report → two views of the same facts | No untrusted markup, live audit input or runtime service. |

Version each contract independently. Require exact supported schema versions at every handoff; identify the scenario revision, observation format, rule set and report format separately. Reject unknown versions, extra fields, invalid enums, duplicate IDs, orphan references, impossible event ordering and out-of-range amounts. Do not guess defaults or silently reinterpret old reports. A missing observation is represented by a typed gap; it is not a malformed contract. Examples below are **fragments**, not runnable scenarios or recorded results.

## Scenario and execution boundary

**ScenarioV1.** Accept one bounded local UTF-8 JSON file, not a URL, executable module or stdin script. Reject duplicate keys, unknown fields, missing required data and unapproved versions before launching a browser. Require:

- A stable case ID and revision, approved fixture binding, declared origin reference, route IDs, top-level markers, ordered journeys and allowed actions. Resolve symbolic IDs through trusted maps, never arbitrary selectors, code, regexes, command arguments or file paths.
- Fixed synthetic SKU, quantity, discount, locale/currency, destination and shipping; identical desktop viewport and signed-out state. Declare finite pre-choice, acknowledgment timeout, post-choice and stage deadlines. Reject negative, unbounded or inconsistent waits.
- For each named signal: kind, exact origin and route ID for a request or scoped host and cookie name / origin and localStorage key, classification and reviewed rationale ID. Only named non-essential signals enter consent rules. Essential controls establish fixture health, not tracking.

Example input fragment:

```json
{
  "schema": "scenario/1", "id": "ShadyKart", "revision": 1,
  "originRef": "owned-store", "locale": "en-IN", "currency": "INR",
  "inputs": {"sku": "LAMP-01", "quantity": 1, "zone": "A", "shipping": "standard", "discount": 0},
  "windowsMs": {"before": 1000, "ackLimit": 5000, "after": 1000, "stageLimit": 5000},
  "signals": [{"id": "measure", "kind": "request", "originRef": "owned-store",
    "route": "metrics", "class": "non-essential", "reason": "synthetic-audience-count"}]
}
```

**B1 · Run authority.** The trusted local registry maps an owner-approved synthetic fixture revision to a reviewed in-process factory, route table and action map. Before launch the runner creates that exact instance and holds a private, revocable handle bound to this run. Bind each fresh context to its own reset state and generation under that handle. The scenario can select an approved alias only. Use an exact virtual HTTP origin on literal `127.0.0.1` with a registry-defined port for browser origin semantics. Reject DNS aliases, other ports, credentials, fragments, queries and unexpected paths. No identity probes or trust in page claims.

Before navigation require a browser environment with direct network access denied even to loopback, including speculative and background connections. Fulfill every allowed browser route directly from the captured instance in memory. Never connect to the origin, continue to network, follow redirects, retry against a listener or fall back on interception failure. Require proof of containment on each host before enabling it. Browser routing alone is insufficient.

Serialize revocation and dispatch. Under the same live handle check run, context generation, instance identity, phase and approved tuple or control before navigation, each request, each action and response delivery. Hold the lease through completion, recheck after waits and before accepting facts. On loss, crash or mismatch revoke immediately, abort pending responses, stop actions and close contexts. Never resolve a replacement mid-run. Discard dependent evidence and fail the run.

**Owner scope decision required.** An independently listening store can be replaced between validation and connection. Even a challenge would contact the replacement. Reject such bindings before launch. Decide whether to require all matching owned fixtures to use the supervised adapter or defer independent services pending a separately reviewed zero-contact design. This restriction and host isolation feasibility remain open.

**Proposed B1 regressions (FR-01, FR-02, NFR-01).** An approved instance serves the document and beacon once each. A forged alias or independent listener gets zero launches and requests. Bind a lookalike sentinel at the same port before navigation, between actions and during a pending beacon after invalidating the handle. Expect a stopped run, no further action or stale fulfillment and zero replacement requests in every loss case. With the handle intact, port occupancy alone leaves only the approved instance serving traffic.

**Journey lifecycle.** Start a non-persistent Chromium session with synthetic inputs. Resolve only reviewed read, idle, accept, reject, add-to-cart, confirm-zone, choose-shipping, option-selection, removal and review actions. A login or submit action is invalid even on an approved origin. Each idle, accept, reject, untouched checkout and paired removal path gets a new context, empty store and reset fixture state. Install guards, request-start observation, storage baselines and deadlines **before** first navigation. Block service workers. Use unique visible stage markers and allowlisted controls only. No arbitrary clicks, form submissions, popups, sign-in, order or payment path. End at final pre-order review. A known login prerequisite stops without attempting it; uncertain ownership or action meaning stops immediately.

- Default deny. Permit only exact method + origin + route tuples for the current phase, such as the initial document and named synthetic beacons. Validate top-level navigation and subrequests; forbid further document navigation in this template. Inspect allowed responses with zero redirect following; abort every 3xx before following even a same-origin location. Refuse sockets, downloads, unexpected frames and unsupported protocols; do not enable a target requiring them.
- Bound operations, in-memory responses, acknowledgment and total journey time. On a block, timeout or crash, stop affected work. In all exits cancel pending work, detach listeners, close pages and contexts, then browser and owned fixture instance. A cleanup failure stops reuse and fails the run.
- Verify containment with controlled local counters, including a second port and forbidden action sentinels. Any forbidden hit stops progression. [POC-01 limits](docs/FEASIBILITY.md#coverage-limits) still apply: routing changes caching and cannot establish OS-wide egress control, background traffic coverage or worker visibility.

## Observations and decisions

**ObservationsV1** contains a scenario reference, fixed input IDs, ordered journeys, stage coverage and typed facts. Each fact has a stable ID, journey, stage or phase, source kind, bounded sequence number and kind-specific fields. Use a monotonic clock local to each journey; keep relative sample bounds and uncertainty separate from stable order. Never compare absolute clocks across contexts. Preserve the difference between observed absence, unknown and not sampled. A stage is complete only with the required markers and coverage, not merely a navigation success.

| Fact kind | Retained fields beyond identity | Example interpretation |
| --- | --- | --- |
| Request start | Signal ID, phase, matched start count and timing proof | A start before the click stays there even if its response arrives later. |
| Storage | Signal ID, kind, presence booleans at named bounds, verified write or transition proof, phase | Present twice proves presence at two samples, not a rewrite. |
| Checkout | Stage, input IDs, visible disclosure coverage, typed line IDs, signed amounts, total, initial option state and action IDs | An extra in two views can be one charge. |
| Disclosure | Journey, stage, region ID, coverage, charge ID, amount in minor units, currency, disclosure type and condition ID | A visible fee can precede its first billed row. |
| Coverage | Journey, marker ID, reason code, affected phase/check, relative time bound | Missing acknowledgment leaves the post-choice interval unverified. |

**DecisionV1** holds check ID, rule version, exactly one outcome, reason codes, supporting fact IDs, attributed signal or charge IDs and limitations. A displayed line or request start is a **confirmed observation**, not itself a verdict. Apply [the four outcome meanings](docs/REQUIREMENTS.md#check-semantics-and-support-boundaries) per check, not per page:

1. A required unsupported capability (e.g. frame-only consent, mixed currencies, authenticated cart) is **unsupported** for the dependent check. Do not attempt a workaround.
2. Within supported scope, a complete independent proof gives **suspected issue**. Show any unrelated gaps; never use affected evidence to complete a proof.
3. Missing or conflicting facts, uncertain phases, relevant blocks, failed controls or timeouts without sufficient independent proof give **inconclusive**.
4. Only complete supported coverage with no qualifying condition gives **no match within scope**. Never infer intent, legal status or safety beyond the observed windows.

Distinguish a run failure from a verdict. Invalid input or missing authorization fails before launch with a safe field code and correction, no audit report. After launch, distinguish stopped, incomplete and completed runs; name the failing step, preserve only independently safe facts and mark unobserved in-scope checks inconclusive. Emit nonzero CLI status for invalid, blocked, timed-out, incomplete, cleanup or evidence failures; a completed finding is data, not a crash. Reject unsafe output or unknown schemas entirely. Never replace the last good report with partial or stale success.

### Consent: compare starts and fresh writes

**B2 · Fixed observation budget.** Arm listeners and prove empty storage before navigation. For each fresh journey set zero at the first top-level navigation start on the document monotonic timeline, including loading. Map click dispatch, verification, request starts and sample bounds to that clock with uncertainty. Missing alignment, a document reset or an observation gap invalidates affected coverage. Require positive bounded durations. Set B = before, L = ackLimit, A = after and H = B + L + A once at zero. Apply stageLimit separately to readiness from zero and each subsequent operation from its start, always capped by the applicable phase deadline. A timeout never moves a boundary.

| Journey | Eligible intervals in elapsed ms | Required coverage |
| --- | --- | --- |
| Idle | No choice throughout [0,H), split at B and B+L for comparison. | Verify the choice remains available and untouched, observe the full horizon and sample at both splits and the end. |
| Accept and reject | Common pre-choice [0,B). Schedule one click at B. Record actual dispatch C. Delay [B,C) is diagnostic only. Require B ≤ C < B+L. | Require verified readiness by B and continuous observation. Missing or late dispatch stops the path. An early click truncates valid pre-choice proof at C and invalidates comparison. |
| Active decision | [C,K) ends at the first visible matching acknowledgment or verified preference K, with C ≤ K < B+L and proven action order. | Disappearance alone fails. Without timely verification stop at B+L at latest. No post phase. |
| Verified choice | [K,K+A) supplies accept controls or post-reject evidence. | Observe the full A from K. Stop scoring at K+A even if H is later. |

Boundaries include the left endpoint and exclude the right. Resolve coincident actions by proven sequence, otherwise mark uncertainty. Only idle [0,H), active [0,B) before any dispatch and verified post-reject can support flags. Only verified post-accept supplies controls. A delayed click consumes the fixed acknowledgment budget. It cannot shift B, B+L or H. Ignore starts outside eligible intervals for flags and controls, including trailing idle events at H. Keep guards active through cleanup. Require continuous start capture, essential health markers and every required sample for a clean result. Preserve planned and actual bounds, dispatch, verification, gaps and ordering proof in the report. Missing, late or uncertain samples cannot backfill coverage or extend time. A terminal sample must prove state at the cutoff with ordering before excluded events. Otherwise mark a gap. Only independently bounded positives survive gaps.

**Proposed B2 regressions (FR-03).** With the example windows, idle starts at 6,999 and 7,000 ms qualify and fall outside respectively. With C=1,400 and K=1,600, starts at 999, 1,000, 1,400, 1,600 and 2,600 ms respectively give pre-choice, excluded delay, decision only, post-choice and excluded end. The post start alone proves a reject issue or passes that accept signal. With complete controls and only excluded or decision traffic on reject, expect no match. A click or acknowledgment at 6,000 ms, missing acknowledgment, uncertain boundary order or a lone late end sample gives inconclusive absent independent proof. A late response never changes the start phase.

- Match a configured non-essential request by exact bound origin and approved route. Pair routed events one-to-one with monotonic request starts on the document timeline, never completion times. Unpaired or ambiguous starts limit coverage. Unknown traffic is not proof of purpose.
- Sample each configured first-party host/name cookie and origin/key localStorage signal at baseline, at the pre-choice cutoff, on each idle split or at active dispatch and verified acknowledgment, and at window end. Record sample bounds, not values. Only a verified fresh write, independently proved re-creation or absent-to-present transition **wholly inside** a phase proves new activity there. A cookie first seen across a boundary cannot be dated by its final sample. A known click-to-ack write belongs to that interval alone, not post-reject. An unresolved straddling interval prevents a clean verdict.
- Require an independent fresh **post-accept** control for every named non-essential signal: a new request start for that route, or new proof for that particular cookie or key. A working request cannot validate retained storage. Presence before and after does not suffice. A failed control prevents a clean result but does not erase separately proven pre-choice or post-reject activity.
- Flag a configured start or fresh storage event within those eligible flag intervals. Retained presence alone never qualifies. Keep signal, journey, phase, bounds and control status visible. Essential events do not qualify. Report blind spots: transient writes between samples, unproved same-presence rewrites, indirect proxies, uninstrumented workers, fingerprinting and server-side activity. No general tracking classification.

**Storage bounds example (illustrative).** Suppose reject is clicked at 1,000 ms and verified at 1,250 ms. Absence at 990 ms and presence at 1,300 ms cannot distinguish a write during the decision from a later write. Absence at 1,260 ms followed by presence at 1,300 ms instead proves a new post-reject transition inside the window. If acknowledgment is absent or first verified at or beyond the deadline, do not open the post-reject phase.

**Required regressions** for the [two storage follow-ups](docs/FEASIBILITY.md#production-follow-ups-recorded-in-tp-004): drive a write between click and acknowledgment for each store type, then repeat with only a crossing sample interval; expect no post-reject attribution and inconclusive timing when ambiguous. Separately, let acceptance start the matched request but supply no fresh writes for retained storage. The request control alone passes; the storage controls fail. Assert the coverage gap even if an earlier positive remains.

### Checkout: one ledger for two rules

Capture visible product, cart and final review headings, disclosure regions, quote conditions, itemized lines, quantities, totals, initial toggle states and a complete verified inclusion/removal action history. Record missing regions as missing, not empty. Parse the approved INR display strictly into safe integer paise. Reject ambiguous grouping, rounding, duplicate or unstable IDs and arithmetic overflow. For each view, the sum of signed rows (including discounts once) must equal its total. For each comparison, the total change must equal the sum of line changes.

**B3 · Disclosure facts.** For every required region at product, cart and review retain a coverage fact (complete, missing, partial or ambiguous) and references to every visible disclosure there. Only complete inspection with an empty list proves absence in that region. Each disclosure links to its coverage fact and carries the same coverage, journey, stage, catalog charge ID shared with the ledger, integer amount in paise, currency code, type (fixed mandatory, conditional quote, optional or included) and condition (always, approved input trigger or selection ID). For an explicitly unpriced quote use a typed pending amount with its trigger. Record uncertain mappings as gaps. Never retain page prose, raw identifiers or destination values.

**Establish equivalence first.** Hold SKU, quantity, discount, locale, currency, synthetic destination and shipping choice constant. Record which inputs were known and the exact point a promised quote was confirmed. Separate explained tax or delivery adjustments from potential fees; require an earlier explanation, the matching input change and a reconciled quote. A new amount alone proves neither a fee nor an extra. Tax logic is a proposed regression case, not a capability demonstrated by POC-03.

1. **Basket (FR-05).** Observe the untouched path before any add-on action. Require a distinct paid default (preselected or automatic), no inclusion action and the same line and charge at cart and review. Replay in a matched fresh context with only removal/deselection changed. Confirm the option is gone and both cart and review totals each fall by exactly its price while all other rows remain equivalent. Explicit opt-in, a gift or a disclosed bundle without a separate charge is negative. Ambiguous history, changed discounts or a missing paired view prevent attribution.
2. **Drip pricing (FR-04).** Compare product → cart and cart → review against **all** captured earlier disclosures. Require a newly visible mandatory line, no prior disclosure and a matching residual increase at equivalent inputs. Exclude known optional lines even if their charge is disputed. Remove each explained adjustment and separately attributed optional delta before assigning the remaining increase to a fee. Match a prior fixed disclosure by charge ID, type, amount, currency and applicable condition. An exact earlier match or explained update excludes that charge. A conflicting amount, unresolved condition, uncertain identity or incomplete earlier coverage prevents an absence claim and makes the affected comparison inconclusive. Require FR-04 to cite earlier region facts, matching disclosure or gap IDs, relevant line and total facts, inputs and residual calculation. Carry those references and typed facts through ReportV1 to both views, including negative and inconclusive explanations. Reject dangling or inconsistent proof on import.
3. **Single attribution.** Key a charge by stable line ID within one comparison group, not page, amount or label text. Carry it forward with references to both views, bill it once at first appearance and use the removal delta as corroboration, not a second charge. An extra can never be reclassified as a fee because removal failed. Unknown line type, a shared unexplained residual or inconsistent totals make affected checks inconclusive. A separately reconciled finding may stand.

**Proposed B3 regressions (FR-04, FR-06, FR-07, NFR-02).** Freeze identical inputs, complete regions and product → cart → review totals of 100,000 → 100,000 → 104,950 paise. Only review bills mandatory handling. Vary only the earlier product region. Empty product and cart lists give **suspected issue** for handling at review. A visible product notice for handling, 4,950 paise in INR (₹49.50), fixed mandatory, always, outside the subtotal gives **no match within scope**. Require the same delta and different cited disclosure evidence in JSON, offline HTML and dashboard. Missing product coverage or a conflicting handling amount gives **inconclusive**. Seed secret text alongside the notice and require zero persisted copies. Repeat with default protection of 7,525 paise in cart and review. Removal proves one basket issue in both variants and leaves each pricing outcome intact.

## Evidence and presentation

**ReportV1** is the sole source for both views. The writer must build a new object from the following allowlist, not serialize a browser object minus known secrets. Require all sections even for partial journeys, explicitly marking unavailable evidence and why. A report without usable metadata, valid references or a complete check list fails validation.

| Section | Allowed contents |
| --- | --- |
| Identity | Schema and producer version, case ID and revision, observation and rule versions, actual browser engine/build and fixed profile ID, execution status. |
| Scope | Synthetic binding alias, approved actions and input IDs, locale, currency, configured windows and actual coverage bounds, signal IDs and reviewed classification reasons. No ephemeral origin or private local path. |
| Evidence | Typed facts, confirmed observation IDs, phase or stage, sample bounds, action history, reconciled minor units, disclosure records and region coverage with references, coverage gaps and limitations. |
| Checks | Consent, pricing and basket exactly once each; textual outcome, fact references, reason codes with reviewed explanations, charge attribution and limitations. |
| Media and replay | Reviewed local image ID with description or explicit withholding code per capture; safe setup, bundled scenario command, journey steps and expected markers from trusted templates, not page text. |

Illustrative report fragment (one observation and one check only):

```json
{
  "schema": "report/1", "scenario": {"id": "ShadyKart", "revision": 1},
  "observationsVersion": 1, "rulesVersion": 1,
  "facts": [{"id": "f1", "journey": "reject", "kind": "request-start",
    "phase": "after-ack", "signal": "measure", "sequence": 4, "count": 1}],
  "checks": [{"id": "FR-03", "outcome": "suspected issue", "facts": ["f1"],
    "reason": "configured-start-after-reject", "limits": ["named-signals-only"]}],
  "capture": {"withheld": "mask-not-verified"}
}
```

**Allowlist before persistence.** Treat scenario text, DOM, network, browser errors and report imports as hostile. Match in memory, then project to catalog IDs, bounded counts, booleans, minor units, timing bounds and reviewed text templates. Discard unmatched names and values. Never write headers, bodies, cookie/storage values, sensitive URLs, arbitrary paths, personal or session identifiers, raw exceptions, stdout from the page, credentials, personal data, traces, videos, HAR, DOM dumps or session state. Disable automatic failure attachments. Apply the gate to CLI errors, debug output, logs, tests, temporary files, CI and release artifacts too. Use ephemeral isolated browser profiles only; never export or cache them. Avoid diagnostic dumps and discard transient objects on exit. Emit only safe codes and remediation on validation failure; never echo the offending input.

- Default to withholding. Mask and crop in memory before saving; allow only reviewed synthetic regions, strip metadata, inspect the rendered pixels and provide meaningful alt text. If uncertain, discard the image and explain why. Never write an original for later cleanup.
- Sort by check, journey, stage, signal or line ID and stable sequence. Keep volatile sample times, durations and images outside the canonical decision projection. Retain phase proof, window definitions, bounds classification and coverage in the facts. Replaying equal normalized input must reproduce the same decisions and references. Use only validated, fixed output names under the chosen local output directory; publish a complete validated set atomically or fail closed.
- Validate again on import. Escape by output context; use text nodes, not HTML injection. Resolve approved asset IDs through a fixed local manifest, not page URLs, arbitrary data URIs or traversable paths. Restrict content sources to bundled assets; no telemetry, remote fonts, external requests or form submission. Portable HTML embeds evidence as escaped static content with embedded styles and vetted raster images, no fetch, script or server. Include copyable setup and run instructions inline.
- Build React/Vite/Tailwind from reviewed report snapshots only. Label samples **Recorded results**, link to bundled local instructions and show facts, reasons, limits and replay steps even without an image. No upload, live scan, API, database or keys. Both views must agree with JSON and support textual outcomes, keyboard-only disclosure, visible focus, image descriptions and normal text contrast of at least 4.5:1.

## Paper walkthroughs

**Hypothetical design review only. Nothing in this section was run, timed, captured or scored.** Use the same single item for 100,000 paise (₹1,000), quantity one, no discount, fixed test zone and standard shipping included. Assume all required visible regions, markers and controls are observed unless stated otherwise. Both stores name a synthetic measurement request, cookie and localStorage key with separate fresh accept proofs. For either case, reconstruct the report from the allowlist, validate it and render both views from the same JSON with a withholding reason if no safe image exists.

| Step | ShadyKart | FairKart |
| --- | --- | --- |
| Validate and isolate | Resolve the owned fixture, observe before navigation, use fresh idle, accept and reject paths. | Same inputs, policy, windows and isolated paths; no state carried from ShadyKart. |
| Consent | Accept starts measurement and creates both storage signals after acknowledgment. Reject starts measurement after verified refusal. Earlier essential traffic is not a match. **Suspected issue** with the reject start as evidence. | Only essential traffic while idle and on reject. Each configured signal is freshly observable after accept only. **No match within scope**. |
| Untouched product → cart → review | No earlier handling disclosure. Paid protection appears automatically in cart and persists. Totals: 100,000 → 107,525 → 112,475. Mandatory handling first appears at review. | Protection starts off and remains absent. Handling is visible and included from product onward. Totals: 104,950 → 104,950 → 104,950. |
| Paired removal and attribution | With protection removed, cart = 100,000 and review = 104,950. Both differences are 7,525. One basket finding for protection; one pricing finding for handling (112,475 − 107,525 = 4,950), unchanged by removal. **Two suspected issues** on distinct lines. | No paid default to remove; record complete control and line coverage, not a fictitious removal. The disclosed fee never increases the quote. **No match within scope** on each checkout check. |
| Evidence and both views | Three suspected checks; one optional charge, one mandatory charge. Retain proofs and limits, not a combined duplicate charge. | Three complete checks, zero flags. Display coverage and positive accept controls, not a blanket pass. |

**Blocked journey.** Imagine an otherwise approved store returning a redirect to a second local port on the reject path before acknowledgment. The runner must refuse the redirect without following it, stop, release resources and mark the run stopped. A zero destination counter is a **future assertion**, not a measured result. Without independent positive evidence the consent decision is inconclusive, not a negative. Mark skipped supported checkout checks inconclusive with a stop reason. Show only the safe phase, block code, missing evidence and repro steps in both views if the partial report validates. Never store the Location header. By contrast, a scenario naming that unapproved port directly fails validation before launch.

## Verification map

These are **future tests**, not check results. The [delivery sequence](PLANS.md#delivery-order) assigns each entry point; keep the [acceptance gates](docs/REQUIREMENTS.md#acceptance-criteria) intact.

| Requirement | Responsible modules | Proposed test and expected discriminator |
| --- | --- | --- |
| FR-01 | CLI / validator | TP-007 boundaries: parse both bundles; reject wrong version, executable field, missing marker, excessive wait or unapproved origin with zero launches. |
| FR-02 | Runner / fixture host | TP-007 boundaries: empty reader after writer, guards active on first request, redirects and forbidden actions never reach sentinels; timeout closes resources. |
| FR-03 | Consent observer / rule | TP-008 consent: pre-choice only vs post-reject only, accept only with/without continuing essential traffic, late completion, both storage regressions, broken accept or unsettled reject, unsupported frame. |
| FR-04 | Checkout ledger / pricing | TP-009 checkout: new review fee, persistent cart fee, upfront disclosure, explained delivery and tax, missing coverage, bad sum, mixed currency. Assert first qualifying stage and exact delta. |
| FR-05 | Action history / basket | TP-009 checkout: paid preselection and automatic extra, opt-in, gift and included bundle, unrelated discount drift, authenticated cart. Assert removal in both views and fee-plus-extra separation. |
| FR-06 | Normalizer / rules / evidence gate | TP-007–010 reports: replay sorted facts, validate every field and evidence reference, test withheld media, missing facts, unsupported version and timed-out stages. |
| FR-07 | HTML / dashboard | TP-010 reports: compare each view to both JSON cases, open portable file offline, inspect static requests, recorded label and local instructions; reject tampered input. |
| FR-08 | Paired fixture host / independent evaluator | TP-007–011 browser suite: both mock stores stop at pre-order review. Compare blind predictions and evidence against frozen labels, including a renamed case to catch name-based logic. |
| NFR-01 | Approval registry / guards | TP-007 local boundary fixtures: wrong host, port, method, cross-origin redirect and submission attempt; require zero forbidden hits. |
| NFR-02 | Evidence gate / both views / release packaging | TP-010–012 privacy: seed synthetic secrets in fields, exceptions, parameters and pixels; inspect CLI, logs, JSON, HTML, images, CI artifacts and static build. Require zero leaks, escaped hostile text and no external asset load. |
| NFR-03 | Pin manifest / pure rules | TP-007–011: reorder facts and replay, inject gaps and timeouts, compare normalized decisions and evidence across three consecutive runs per host. Do not retry away failures. |
| NFR-04 | Setup / local runner / static build | TP-007–012: clean installs on Windows and standard Linux CI, then disconnect external access and run both scenarios and reports without keys, paid infrastructure or remote assets. |
| NFR-05 | CLI / README / report details | TP-010–011: first user runs both bundles in 15 minutes after setup, finds evidence and replay steps. Check keyboard path, focus, text statuses, error guidance, image alternatives and contrast manually. |
| NFR-06 | Rule and browser suites / review history | TP-007–012: compare both entry points to independent expectations; inspect incremental commits, owner decisions and sanitized [model routing](evidence/model-routing.csv) against real prompts, settings, commands, failures, fixes and results. |

**Independent fixture labels.** Before rule work, separately review and freeze test-only expectations by fixture revision, variant and check: expected outcome, fact assertions, phase, first disclosure, attributable line IDs, amount and intended gap. Scenario data, store behavior and the expected labels are separate. No expected outcomes in browser data or detector inputs. Only the evaluator joins predictions to labels after scoring inputs are fixed. A label correction requires explicit review and history, never regeneration from observed output.

Run each [required variant](docs/REQUIREMENTS.md#acceptance-criteria) through deterministic rule fixtures and browser capture. Require at least 18 independent pairs (two positives, two negatives, one inconclusive and one unsupported per check), exact outcome and evidence agreement in both paths and no abstention on supported labels. Repetitions are not new labels. Show TP/FP/TN/FN, precision and recall per check and overall on supported binary labels only. Require 100% suite precision and recall, not an estimate for real stores. Show failures and inconclusive and unsupported rates over all attempts separately; zero denominators are unavailable. Preserve the [release decision](PLANS.md#release-decision-tp-011012), including three consecutive runs per bundle per host, cross-host comparison, individual elapsed times and a target of at most 60 seconds per bundle after setup.

## Reproducible setup and costs

**Proposals, not installations.** Start from the [recorded Windows baseline](docs/FEASIBILITY.md#environment-and-commands) and [stack assessment](docs/REQUIREMENTS.md#stack-and-cost-assessment). The [current package](package.json) pins Playwright only. Preserve its [lockfile](package-lock.json); do not infer TypeScript, runner or UI availability from it.

| Proposed pin or choice | Cost, trade-off and future verification |
| --- | --- |
| Developer Windows x64, NT 10.0.26300.0 as recorded; standard Linux x64 CI `ubuntu-24.04`, not `latest` | Confirm Windows edition and host support first. Log exact runner image revision and OS packages at setup; a hosted label is not an immutable image. Linux is unverified. Check browser system libraries and fonts on both; stop on parity or support gaps. |
| Same Node 24.22.3, npm 11.19.1, Playwright and playwright-core 1.65.2, Chromium Headless Shell 159.0.8154.6 revision 1255 | Reuse the Windows feasibility combination on both hosts. Use only the matching shell, not ambient Chrome. Candidate single profile: 1280 × 800, scale 1, UTC, desktop, headless, `en-IN` and `INR`. Fixed locale and currency avoid exchange rates and alternate parsing; other formats are unsupported. Verify actual versions against pins before collection. |
| TypeScript 5.9.3 with matching Node 24 typings, exact Playwright Test 1.65.2 | Proposed candidates, not verified together. Types and one runner cost compilation, install size and lockfile maintenance but allow shared rule and browser assertions. Align the Playwright packages, reject duplicate browser revisions. Use built-in Node libraries for CLI, in-memory fixture dispatch and bounded JSON validation. No YAML, Zod, Vitest, tracker dataset or separate screenshot library by default. Revisit only for an identified gap with owner review. |
| React + React DOM, Vite and Tailwind for TP-010 | Static build tooling adds compilation, transitive packages and client assets but no hosted application. Pin exact mutually compatible releases, plugins and type packages only after compatibility review. Keep offline HTML independent of the UI build. No CDN or remote data. |

**Future setup, not TP-006 commands.** After separate authorization, record exact versions, registry integrity and lockfile in Git, pin CI actions to reviewed full SHAs and use clean installs. Proposed common setup: `npm ci --no-audit --no-fund`, then `npx --no-install playwright install chromium --only-shell`. Prepare approved Linux system dependencies in the setup environment (e.g. `npx --no-install playwright install-deps chromium` on the clean runner). No silent host changes. Separate downloads from disconnected setup verification, local fixture runs, report viewing and static build. Mirror the [bundle commands and future checks](PLANS.md#delivery-order) in README and CI. Fail explicitly on drift, missing binaries or unapproved spend.

**Budget and notices.** Target ₹0 additional development, runtime and viewing cost using existing hardware, access and setup downloads. No key, paid plan, trial, backend, database or runtime Codex dependency. Downloads, CPU time, disk and review effort are not zero. Verify public-repository standard Actions and Pages eligibility, quotas and artifact retention before relying on either; use no paid overage. If hosting is unavailable, verify the runnable local bundle and explain submission impact to the owner. Do not infer a hosted pass.

Use the repository MIT license for original work only. Based on the offline project assessment, preserve MIT notices for Node core and the UI stack, Apache-2.0 licenses and applicable NOTICE files for TypeScript and Playwright, Chromium BSD-style and bundled third-party notices. Inventory exact direct and transitive versions, type packages, plugins, fonts, CI tooling, browser and support binaries (including FFmpeg if redistributed) separately for build tools and shipped assets. Prefer user installation of the browser over redistribution. Verify actual license texts and redistribution obligations before release; withhold anything unclear. Retain asset provenance and use authored synthetic rules only. This is a proposed notice review, not license clearance.

## Owner decisions

1. **Scope and contracts:** approve or revise the four versioned records, the B1 supervised fixture restriction and host containment prerequisite, reviewed action maps and stop policy, top-level consent, single-item signed-out template, one paid optional line and one desktop `en-IN`/INR profile. No real targets, credentials, submission or scope expansion.
2. **Attribution and privacy:** confirm per-signal controls and uncertainty rules, paired removal and single-charge reconciliation, evidence fields, default image withholding, safe failure handling and independent labels. Require the [planned verification](#verification-map) before relying on any output.
3. **Hosts and dependencies:** confirm Windows and Linux targets, proposed pins, dependency/notice trade-offs, permitted setup downloads and free CI route. Resolve host or compatibility gaps explicitly; no unapproved substitutions.
4. **Next authorization:** review this design, then separately authorize or decline TP-007. Stop here. No experiments, implementation, installs, CI, deployment or publication authorized by this document. Later reviews, contest eligibility, deadline, disclosures, hosting, release and submission remain open under the [plan](PLANS.md#progress-and-decisions).
