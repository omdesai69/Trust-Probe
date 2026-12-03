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
