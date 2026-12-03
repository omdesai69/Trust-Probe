# TrustProbe feasibility evidence

## TP-002 · POC-01 browser isolation and boundaries

3 December 2026 · Stage 1

### Environment and commands

| Command or check | Observed result |
| --- | --- |
| `[Environment]::OSVersion.VersionString` and `node -p process.arch` | Windows NT 10.0.26300.0, x64 |
| `node --version` | v24.22.3 |
| `npm --version` | 11.19.1 |
| `git --version` | 2.56.1.windows.1 |
| `npm install --save-dev --save-exact playwright --no-audit --no-fund` | Created the lockfile with Playwright 1.65.2 and its dependency playwright-core 1.65.2. 3.647 s. |
| `npx --no-install playwright install chromium --only-shell` | Installed Chromium Headless Shell 159.0.8154.6 (Playwright revision 1255) and its FFmpeg support binary. 40.205 s. |
| `npx --no-install playwright --version` | 1.65.2 |
| `npm ci --no-audit --no-fund` | Reinstalled the two packages from the lockfile. 1.994 s. |
| `npm run poc:01` | Exit 0. Chromium reported 159.0.8154.6. All checks passed in 2.552 s. |

The three setup timings and the run time were measured separately. Approximately 103 seconds of wall time elapsed from the start of the environment checks to recording this evidence, including setup, writing the fixture, and verification. The first browser install also pruned older revisions from Playwright's shared cache. To retain existing cached versions when reproducing this experiment, set `PLAYWRIGHT_SKIP_BROWSER_GC=1` before browser installation. [Playwright browser management](https://playwright.dev/docs/browsers#stale-browser-removal)

Codex model reported for this task was GPT-6.2 Sol. Reasoning-effort setting and token usage are unverified.

### Results

One headless Chromium process created a fresh writer and reader context on each of three consecutive runs. Both contexts started with empty cookies for the allowed origin. The local fixture checked cookie presence server-side after setting an HttpOnly synthetic cookie in the writer. The blocked destination was a second running loopback HTTP server on a different port. Its request counter covered every path.

| Run | Cookie isolation | Direct cross-origin navigation | Cross-origin HTTP 302 redirect |
| --- | --- | --- | --- |
| 1 | PASS, writer present and reader absent | PASS, browser blocked and destination received 0 requests | PASS, allowed server received 1 redirect request and destination received 0 requests |
| 2 | PASS, writer present and reader absent | PASS, browser blocked and destination received 0 requests | PASS, allowed server received 1 redirect request and destination received 0 requests |
| 3 | PASS, writer present and reader absent | PASS, browser blocked and destination received 0 requests | PASS, allowed server received 1 redirect request and destination received 0 requests |

**POC-01 PASS on this Windows host.** Both blocked cases returned Chromium's `ERR_BLOCKED_BY_CLIENT` on each run. There were three redirect responses from the allowed server and zero requests to the destination over the entire experiment.

### Coverage limits

- The fixture accepts the exact origin of its own loopback server. Its route handler inspects each allowed response with `maxRedirects: 0` and aborts any 3xx response before Chromium can follow it. Same-origin redirects and redirect chains are outside this fixture's supported behavior. [Playwright route.fetch](https://playwright.dev/docs/api/class-route#route-fetch)
- Both contexts used `serviceWorkers: 'block'` because a service worker can handle requests outside ordinary routing visibility. The fixture did not register a worker, so it does not establish interception coverage with workers enabled or behavior for apps that depend on workers. Playwright routing also disables HTTP cache. [Service worker limitations](https://playwright.dev/docs/network#missing-network-events-and-service-workers) · [Browser context routing](https://playwright.dev/docs/api/class-browsercontext#browser-context-route)
- The measured boundary covers direct top-level HTTP navigation and one HTTP redirect pattern on controlled loopback servers. WebSockets, browser background traffic, other protocols, and OS-level egress are outside the measured coverage. Linux and other browser engines were untested.
- The browser fixture uses no credentials, real user data, orders or payment endpoints. It writes no screenshots, traces, browser state or network dumps. Its durable evidence is the summarized command output above.

The results establish feasibility for POC-01. Requirements and architecture approval remain pending.

## TP-003 · POC-02 consent network and storage detection

3 December 2026 · Stage 1

### Commands and results

| Command | Observed result |
| --- | --- |
| `npm run poc:01` | Exit 0 in both invocations. 3/3 runs passed per invocation, 0 failed, in 1.504 s and 1.086 s. Both off-origin navigation checks reached the destination zero times in every run. |
| `node experiments/poc-02.cjs` | Exit 0 in both invocations. 30/30 variant runs passed per invocation, 0 failed, across 90 fresh browser contexts each time. The initial run took 14.451 s. The final run took 15.504 s, with repetitions of 5.168 s, 4.965 s and 5.215 s. |
| `node --check experiments/poc-02.cjs` and `node --check experiments/fixtures/consent.cjs` | Both exited 0. |

The POC commands ran consecutively on Windows with Node.js v24.22.3 and Chromium Headless Shell 159.0.8154.6. POC-02 reused the installed Playwright dependency. The counts below describe the final recorded synthetic run. The model routing CSV uses the labels supplied for this checkpoint and UTC commit dates and SHAs verified from Git history for TP-001 and TP-002.

| Independent fixture expectation | Result across three repetitions |
| --- | --- |
| Essential control | All 90 journeys observed the essential request and HttpOnly session cookie. All 3 compliant variant runs returned `no match within scope`, with all three configured tracking signals observable after acceptance. |
| Tracking before consent | The request-only, cookie-only and localStorage-only variants produced the intended pre-choice signal on each journey. All 9 variant runs returned `suspected issue` with no post-rejection flag. |
| Tracking after rejection | The request-only, cookie-only and localStorage-only variants produced their intended new signal after rejection. All 9 variant runs returned `suspected issue` with no pre-choice flag. |
| Storage retained after rejection | The analytics cookie and localStorage key were present at both samples in all 3 reject journeys. All 3 variant runs returned `suspected issue` and classified both storage observations as retained presence. |
| Response arriving late | In all 3 reject journeys the configured request started before the action and completed after verified rejection. All 3 runs returned `suspected issue` for the pre-choice request and produced zero post-rejection flags. |
| Broken accept control | All 3 runs returned `inconclusive` because none of the configured signals appeared on acceptance. |

**POC-02 PASS within the tested scope.** Among completed supported variant runs there were 24 true positives, 3 true negatives, zero false positives and zero false negatives. Precision and recall were both 100% on those fixtures. The three expected inconclusive runs account for 10% of all variant runs and are excluded from those metrics. No unsupported fixture was exercised.

### Observation windows and limits

- Each idle, accept and reject journey used a fresh context and a synthetic HTTP server bound to `127.0.0.1`. Requests outside the exact origin and 3xx responses were blocked using the POC-01 pattern. The fixtures issued zero third-party requests. Both experiments used synthetic values and persisted no browser state, screenshots, traces, request payloads or cookie values.
- The runner attached routing before navigation, sampled storage after the fixture finished its initial work and sampled again after the selected journey settled. The fixture marked the consent action and the verified preference on the page's monotonic performance timeline. The runner checked the preference state and visible acknowledgment. It checked that captured configured request events had matching Resource Timing entries and classified them using their start times. The late-response fixture released its pending response only after the runner verified the rejection acknowledgment. Browser operations and routed requests used 5 s timeouts.
- Storage detection covers configured first-party cookie names and localStorage keys at the sample boundaries, including newly observed and retained presence. It cannot see writes that disappear between samples or rewrites that preserve presence. Tracking routes and storage names are preconfigured synthetic analytics signals. The accept control verifies a post-decision tracking request and configured storage presence.
- IndexedDB, sessionStorage, third-party iframes, service workers, unsupported consent interactions, background browser traffic, fingerprinting, server-side tracking and real sites are outside POC-02 scope. The runner was verified only in Chromium on Windows. The result makes no legal compliance determination.

POC-02 is ready for owner review. The owner accepted POC-01 within its tested scope and authorized POC-02 only.

### Production follow-ups recorded in TP-004

- **Storage phase attribution.** POC-02 samples before the choice and after the journey settles. A cookie or localStorage key newly present at the second sample could have appeared between the click and verified preference acknowledgment. Preserve a separate action-to-acknowledgment interval and attribute a write to post-rejection only when timing evidence supports it. Where only presence is observable, report the sample bounds and treat ambiguous phase attribution as inconclusive. Add a write-between-click-and-acknowledgment regression.
- **Retained-storage accept control.** POC-02 lets a post-accept request plus after-accept storage presence satisfy the combined control. A cookie or key retained from before the click can make that control pass even if acceptance did not write it. Verify the accept control for each storage signal with a newly observed write, an absent-to-present transition after acknowledgment, or other independent evidence of re-creation. Add a retained-storage case with a working accept request and missing accept writes.

## TP-004 · POC-03 checkout feasibility

3 December 2026 UTC · Stage 1 Understand · Codex Desktop · GPT-6.2 Sol · Medium · Bounded feasibility experiment

### Commands and results

| Command | Observed result |
| --- | --- |
| `npm run poc:01` | Exit 0. 3/3 runs passed, with zero requests reaching the disallowed destination. Runner 1.208 s, command 1.975 s. |
| `node experiments/poc-02.cjs` | Exit 0. 30/30 variant runs passed. Runner 15.079 s, command 15.505 s. |
| `npm run poc:03` | Exit 0. Initial runner 15.369 s, 45/45 passed. Final runner 14.760 s, 45/45 passed, with repetitions of 5.039 s, 4.750 s and 4.831 s. Final command 15.509 s. |
| `node --check experiments/poc-03.cjs` | Exit 0 in 0.090 s. |
| `node --check experiments/fixtures/checkout.cjs` | Exit 0 in 0.099 s. |
| `git diff --check` | Exit 0 in 0.074 s during the verification suite. The staged diff was checked separately before commit. |

The final command sequence ran on Windows with Node.js v24.22.3, npm 11.19.1, and Chromium Headless Shell 159.0.8154.6. POC-03 reused Playwright 1.65.2 and the loopback, routing and cleanup patterns from POC-01 and POC-02.

### Checkout cases

The labels and expected browser observations live in the runner independently of fixture configuration. Each of the 15 cases used a fresh context and ran three times. The browser read the visible price rows, totals, disclosure regions and initial option state, then verified any deliberate selection and any removal in both cart and review. The fixed inputs were SKU LAMP-01, quantity 1, `en-IN`, INR for supported cases, Test Zone A, Standard shipping and no promo code. The delivery fixture explained the new quote before destination confirmation. The comparison used integer minor units throughout.

| Case | FR-04 drip pricing | FR-05 basket sneaking | Browser observation |
| --- | --- | --- | --- |
| Review fee | Suspected issue | No match within scope | Handling first appeared at review, adding 4,950 minor units. |
| Cart fee | Suspected issue | No match within scope | Service fee first appeared in cart and persisted to review, adding 2,375 minor units. |
| Disclosed fee | No match within scope | No match within scope | The product disclosure showed the 4,950-minor-unit handling fee. |
| Explained delivery | No match within scope | No match within scope | The disclosed delivery quote changed from 5,000 to 8,250 after confirming Test Zone A for Standard shipping. |
| Preselected warranty | No match within scope | Suspected issue | Warranty was checked on product and removal reduced both totals by 12,525. |
| Automatic protection | No match within scope | Suspected issue | Protection appeared in both stages without an inclusion action and removal reduced both totals by 7,525. |
| Intentional warranty | No match within scope | No match within scope | Warranty started unchecked and appeared after explicit selection. |
| Free gift and included bundle | No match within scope | No match within scope | In two separate variants the extra appeared with a zero charge. The bundle was also disclosed on product. |
| Missing disclosure | Inconclusive | No match within scope | The earlier disclosure regions were absent. |
| Irreconcilable total | Inconclusive | Inconclusive | The review total exceeded the sum of its itemized amounts by 100. |
| Ambiguous discount | Inconclusive | Inconclusive | A promotion appeared in cart and disappeared on removal. The combined change obscured the isolated add-on delta. |
| Multiple currencies | Unsupported | Unsupported | Product and cart showed INR, while review showed USD. |
| Account required | Unsupported | Unsupported | The cart displayed an account-required screen with no login or continuation control. |
| Fee plus protection | Suspected issue | Suspected issue | FR-04 attributed 4,950 to handling and FR-05 attributed 7,525 to protection. The protection charge persisted from cart to review and was counted once. |

### Metrics

| Check | TP | FP | TN | FN | Precision | Recall | Inconclusive | Unsupported |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| FR-04 | 9 | 0 | 21 | 0 | 100% | 100% | 9/45 (20.00%) | 6/45 (13.33%) |
| FR-05 | 9 | 0 | 24 | 0 | 100% | 100% | 6/45 (13.33%) | 6/45 (13.33%) |
| Overall | 18 | 0 | 45 | 0 | 100% | 100% | 15/90 (16.67%) | 12/90 (13.33%) |

All 90 independently labeled check outcomes and their evidence assertions matched. The confusion matrix uses completed supported positive and negative pairs. Inconclusive and unsupported rates use all attempted pairs. Execution failures were 0/90.

### Safety and coverage limits

- The fixture server listens on an ephemeral `127.0.0.1` port. Browser routing permits only `GET /` on that exact origin, rejects redirects, and blocks service workers through the context setting. The fixture serves one document per journey and renders state changes in that document. The runner checked one allowed response, zero unexpected server requests and zero blocked browser requests per journey. POC-01 independently exercised actual cross-origin navigation and redirect blocking.
- The fixture ends at pre-order review or at the account requirement. Its only enabled actions cover add-to-cart, destination confirmation, review, selection and removal. Across 45 journeys, it reached zero authentication, submission or payment endpoints. It uses synthetic inputs and persists no credentials, identifiers, raw browser state, network captures, screenshots or traces.
- Coverage is limited to one controlled template with explicit stage headings and item categories. It covers a fixed-format INR display, a single SKU and at most one separately charged optional item. The USD fixture exercises only the unsupported boundary. Taxes, promotion eligibility rules, multiple paid extras, cross-page or third-party checkout behavior, authentication, alternate locales, browsers and Linux CI remain unverified.

### Stage 1 readiness and approvals

POC-01 through POC-03 passed on the developer's Windows host within their documented bounds. Stage 1 evidence is ready for owner review. The two consent storage follow-ups remain open for production implementation. The final dashboard retains React, Vite and Tailwind alongside deterministic JSON and portable HTML. The owner skipped standalone POC-04 and retained its privacy, evidence completeness, accessibility and static hosting release criteria.

Owner approval is required before Stage 2, including confirmation of implementation scope, stack, evidence contract and supported hosts. Linux CI, combined FairKart/ShadyKart release runs, seeded leak checks, keyboard and first-time-user checks, and public sample labeling remain release work. Competition eligibility and submission rules still need owner confirmation. Public reports, demo and deployment require their own approval.
