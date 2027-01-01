# Did measurement continue after rejection?

## Use this in my tests

In the Playground, choose this check with its default values, try the correction and open **Turn this into a test**. Save **Download editable input** as `trustprobe-consent-input-v1.json` in a disposable TrustProbe source root. Keep it private. Run with Node 24.22.3 and npm 11.19.1. No package installation is needed.

```powershell
npm run --silent check:consent -- trustprobe-consent-input-v1.json
if ($LASTEXITCODE -ne 0) { throw "Inspect the consent result above" }
```

Expect **no match within scope**, exit 0. Measurement appears only after acceptance. All three controls pass. The original Reject request started at document time 1370 ms, 120 ms after confirmation. To try the regression, edit a disposable copy and repeat the check after each change. Restore the original request in the Reject trace. Then set Reject `ack` to `null` in the corrected file. Expect **suspected issue** (1), then **inconclusive** (2). Unsupported scope and invalid or missing files also return 2. Inspect `outcome` and the reason or gaps. A missing file has a read error. Never fall back to an earlier pass.

For a no-download example run `npm run --silent check:consent -- examples/consent/after.json` (exit 0). Its data may differ from the Playground. Replaying either file tests the detector only.

For an application regression, use the mapping below inside your authorized synthetic test. Recapture idle, Accept and Reject separately with verified responses, mapped starts and fresh presence samples. Never log values. Fail on collection errors. With a sibling checkout named Trust-Probe, call this from your Node test on each **fresh** v1 capture.

```ts
import assert from 'node:assert/strict'
import { checkConsent } from '../Trust-Probe/consent.ts'

export function assertClear(input: unknown) {
  const result = checkConsent(input)
  assert.equal(result.outcome, 'no match within scope', result.outcome + ' · ' + result.next)
}
```

[Compare all three fixes](../README.md#run-a-developer-check) or run just this pair. Only the synthetic pair supplies both timestamps. The store snapshot omits the rejection confirmation time.

From the source root with Node 24.22.3 and npm 11.19.1, run this offline command.

```sh
npm run --silent check:consent -- examples/consent/before.json --report
```

Expect exit 1. Open the new relative HTML path on stderr. In the [before recording](../examples/consent/before.json), the user clicked Reject at 1100 ms. The application confirmed rejection at 1250 ms. A metrics request started at 1370 ms, 120 ms after confirmation. The finding is **suspected issue** (`reject:post:metrics`). Health requests are essential here. They establish visibility on each path.

Gate the request and measurement writes on confirmed acceptance. Recollect all three journeys after changing the application. Try the [corrected recording](../examples/consent/after.json).

```sh
npm run --silent check:consent -- examples/consent/after.json --report
```

Only acceptance shows metrics, a new measurement cookie and a new local storage key. All three controls pass. **No match within scope** exits 0. These examples replay synthetic data. They do not run a browser.

## Try a clean copy

From the source root in PowerShell, copy just the offline files into a fresh directory. No install required.

```powershell
$work = New-Item -ItemType Directory -Path (Join-Path ([IO.Path]::GetTempPath()) ([guid]::NewGuid().ToString()))
New-Item -ItemType Directory -Path "$work/src","$work/scripts","$work/examples" | Out-Null
Copy-Item package.json,consent.ts,consent-report.ts,fee-report.ts "$work"
Copy-Item src/fees.ts,src/fee-rule.ts,src/consent-rule.ts,src/windows.ts,src/consent.ts,src/scenario.ts,src/observe.ts "$work/src"
Copy-Item scripts/check-consent.ts,scripts/local-check.ts "$work/scripts"
Copy-Item examples/consent "$work/examples/consent" -Recurse
Push-Location $work
try {
  npm run --silent check:consent -- examples/consent/before.json --report
  if ($LASTEXITCODE -ne 1) { throw "Expected a finding" }
  npm run --silent check:consent -- examples/consent/after.json --report
  if ($LASTEXITCODE -ne 0) { throw "Inspect the controls" }
  node examples/consent/run.ts
  if ($LASTEXITCODE -ne 0) { throw "Layout example failed" }
  Write-Output $work.FullName
} finally {
  Pop-Location
}
```

The [layout example](../examples/consent/layouts.ts) translates a panel with button text, status text and named presence lists, and a drawer with an action, saved boolean preference and ordered snapshots. Run `node examples/consent/run.ts` for both before and after. The input switch changes synthetic request emission. Only the [tests](../tests/developer-consent.ts) assign expected labels. These in-memory examples demonstrate mapping, with instantaneous samples for simplicity.

Both example logs require a fresh confirmation strictly later than the action because they lack ordering proof for ties. An unexpected button on either choice path ends collection at the earlier action or preference. Keep only requests starting and samples finishing strictly before that interruption. If the idle log shows a choice or saved preference, the examples keep only earlier evidence and mark a gap.

## Connect a synthetic test

Use an owned, reviewed, signed-out synthetic checkout. Keep observation inside its authorized harness. Never submit an order. Map each visible choice and a distinct verified application response. A click alone, a disappearing banner or a pre-existing preference cannot confirm a choice. Capture each journey in a fresh isolated context with identical inputs. Use [the v1 example](../examples/consent/after.json) as the full field reference.

```ts
import { checkConsent, type ConsentInput } from './consent.ts'
import { reportConsent } from './consent-report.ts'

export function review(input: ConsentInput, save = false) {
  return save ? reportConsent(input).result : checkConsent(input)
}
```

- Set `version` to 1 and `support` to `top` for top-level controls. A required frame is unsupported. Declare `frame` with empty traces and stop. Supply one trace each for `idle`, `accept` and `reject`. Omit a lost journey from the array. Mark any coverage loss with `gap: true`. Never fill unknown readings with false.
- Use monotonic milliseconds from each navigation. Measure visible readiness before 1000 ms. On choice paths record `click` from 1000 to below 6000 and `ack` at or after the click and below 6000. Use null for missing events and both idle times. Observe for 1000 ms after confirmation. Observe idle through 7000 ms.
- In `starts`, map one known essential readiness request to `health` and one reviewed non-essential measurement route to `metrics`. Match the exact approved method, origin and route locally. Record `at` at request start and `end` at completion. Reconcile complete event counts. Each journey needs at least one health request that starts and ends before 1000 ms. A later health request cannot supply that early control. A late response keeps its original start phase. The two example request names are fixed aliases. Map the essential heartbeat only if it establishes collector health and the measurement request only if you verified its non-essential purpose. A metrics start tied with click or confirmation is uncertain. Delay and decision activity alone fall outside the finding phases.
- Record ordered `samples` from before application code. Each read spans `at` through `until`. Map one scoped readable non-essential cookie and one same-origin local storage key to presence booleans. Start with both absent. The first read must finish at or before recorded readiness (until ≤ ready) and strictly before 1000 ms. Timing alone cannot verify that collection started before application code. Bracket every synchronous write and each cutoff with readings on both sides, including the final endpoint. Idle cutoffs are 1000, 6000 and 7000. Choice cutoffs are 1000, click, confirmation and confirmation plus 1000. A retained value cannot establish a fresh write. A change spanning phases is uncertain. Unsupported writers, lost events or missing coverage require a gap.
- Supply only these fields. Strip all raw URLs, headers, values, identifiers, free text and secrets before creating a file. Use finite times from 0 through 60000, at most 128 entries per list and at most three traces. The CLI accepts one trusted relative local UTF-8 JSON file up to 8192 bytes. Keep inputs in a private folder.

Use `npm run --silent check:consent -- observations.json --report` from the copy with your fresh file. Omit `--report` for stdout JSON alone. Each requested valid report creates a fresh `.trustprobe-consent/run-*/report.html` and matching versioned `result.json` under the current directory. Open the HTML offline and expand Matching JSON. Ignore the output folder in your project.

## Interpret a run

A configured idle, pre-choice or confirmed post-rejection observation can survive other gaps. Inspect the gaps even with a finding. A clean result requires complete evidence and fresh acceptance controls for all three signals. Exit 2 covers inconclusive evidence, unsupported scope and invalid input or output errors. Invalid runs provide no usable report. Inspect the outcome before consuming a result.

TrustProbe cannot independently establish freshness, mapping accuracy, purpose, complete interception, truthful acknowledgment or absence of unobserved writers. Transient changes between reads, server-side activity, other keys, frames and activity outside the windows limit coverage. This check supports engineering review only.

Run `npm run test:developer-consent` offline. [Separate browser regression](../tests/developer-consent-browser.ts) uses existing supervised stores and frozen labels. Only after explicit approval and successful D4 containment on the approved Linux host, run `node tests/developer-consent-browser.ts`. The [combined Linux run](https://github.com/omdesai69/Trust-Probe/actions/runs/52227146846) passed this contained integration at 5d8ad67 after D4. That historical result covers the tested source only. See [tp-045 verification](SUBMISSION.md#release-verification) for the current release.
