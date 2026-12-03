# TP-002 feasibility evidence

3 December 2026 · Stage 1 · POC-01 only

## Environment and commands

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

## Results

One headless Chromium process created a fresh writer and reader context on each of three consecutive runs. Both contexts started with empty cookies for the allowed origin. The local fixture checked cookie presence server-side after setting an HttpOnly synthetic cookie in the writer. The blocked destination was a second running loopback HTTP server on a different port. Its request counter covered every path.

| Run | Cookie isolation | Direct cross-origin navigation | Cross-origin HTTP 302 redirect |
| --- | --- | --- | --- |
| 1 | PASS, writer present and reader absent | PASS, browser blocked and destination received 0 requests | PASS, allowed server received 1 redirect request and destination received 0 requests |
| 2 | PASS, writer present and reader absent | PASS, browser blocked and destination received 0 requests | PASS, allowed server received 1 redirect request and destination received 0 requests |
| 3 | PASS, writer present and reader absent | PASS, browser blocked and destination received 0 requests | PASS, allowed server received 1 redirect request and destination received 0 requests |

**POC-01 PASS on this Windows host.** Both blocked cases returned Chromium's `ERR_BLOCKED_BY_CLIENT` on each run. There were three redirect responses from the allowed server and zero requests to the destination over the entire experiment.

## Coverage limits

- The fixture accepts the exact origin of its own loopback server. Its route handler inspects each allowed response with `maxRedirects: 0` and aborts any 3xx response before Chromium can follow it. Same-origin redirects and redirect chains are outside this fixture's supported behavior. [Playwright route.fetch](https://playwright.dev/docs/api/class-route#route-fetch)
- Both contexts used `serviceWorkers: 'block'` because a service worker can handle requests outside ordinary routing visibility. The fixture did not register a worker, so it does not establish interception coverage with workers enabled or behavior for apps that depend on workers. Playwright routing also disables HTTP cache. [Service worker limitations](https://playwright.dev/docs/network#missing-network-events-and-service-workers) · [Browser context routing](https://playwright.dev/docs/api/class-browsercontext#browser-context-route)
- The measured boundary covers direct top-level HTTP navigation and one HTTP redirect pattern on controlled loopback servers. WebSockets, browser background traffic, other protocols, and OS-level egress are outside the measured coverage. Linux and other browser engines were untested.
- The browser fixture uses no credentials, real user data, orders or payment endpoints. It writes no screenshots, traces, browser state or network dumps. Its durable evidence is the summarized command output above.

The results establish feasibility for POC-01. Requirements and architecture approval remain pending.
