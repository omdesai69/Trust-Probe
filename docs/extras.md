# Was a paid option added without a choice?

## Use this in my tests

In the Playground, choose this check with its default values, try the correction and open **Turn this into a test**. Save **Download editable input** as `trustprobe-extras-input-v1.json` in a disposable TrustProbe source root. Keep it private. Run with Node 24.22.3 and npm 11.19.1. No package installation is needed. For checkout numbers use plain unsigned integers, without signs, decimal points or exponents.

```powershell
npm run --silent check:extras -- trustprobe-extras-input-v1.json
if ($LASTEXITCODE -ne 0) { throw "Inspect the extras result above" }
```

Expect **no match within scope**, exit 0. Only deliberate selection adds ₹25. The untouched review costs ₹515 including ₹15 required postage. To try the regression, edit a disposable copy and repeat the check after each change. Restore the original default-on input. Then set `replay.actions` to `null` in the corrected file. Expect **suspected issue** (1), then **inconclusive** (2). Unsupported scope and invalid or missing files also return 2. Inspect `outcome` and the reason or gaps. A missing file has a read error. Never fall back to an earlier pass.

For a no-download example run `npm run --silent check:extras -- examples/extras/choice.json` (exit 0). Its data may differ from the Playground. Replaying either file tests the detector only.

For an application regression, use the mapping below inside your authorized synthetic test. Capture untouched and deliberate selection in fresh sessions. If preselected, replay removal and record both carts and reviews. Hold required charges fixed. Fail on collection errors. With a sibling checkout named Trust-Probe, call this from your Node test on each **fresh** v1 capture.

```ts
import assert from 'node:assert/strict'
import { checkExtras } from '../Trust-Probe/extras.ts'

export function assertClear(input: unknown) {
  const result = checkExtras(input)
  assert.equal(result.outcome, 'no match within scope', result.outcome + ' · ' + result.next)
}
```

The [print comparison](../README.md#run-a-developer-check) pairs [default wrap](../examples/extras/default.json) with [deliberate choice](../examples/extras/choice.json). The second untouched journey stays unwrapped. Both examples need two fresh paths.

Run the same two synthetic checkout journeys before and after a change. This single basket check compares displayed receipts through pre-order review. The optional amount must reconcile at cart **and** review. The second observation confirms the same charge. It never doubles it.

## First run in a separate folder

Use Node 24.22.3 and npm 11.19.1. From the repository root run this PowerShell block. It copies the local entry points and one separate developer example into a new temporary folder. No install, keys, server, browser or external requests. The offline example uses a locator double. The Linux test below uses real locators.

```powershell
$work=New-Item -ItemType Directory -Path (Join-Path ([IO.Path]::GetTempPath()) ([guid]::NewGuid().ToString()))
$target=New-Item -ItemType Directory -Path "$work/Trust-Probe"
New-Item -ItemType Directory -Path "$target/src","$target/scripts" | Out-Null
Copy-Item package.json,fees.ts,extras.ts,fee-report.ts,extra-report.ts "$target"
Copy-Item src/fees.ts,src/fee-rule.ts,src/extra-rule.ts,src/basket.ts,src/extras.ts,src/ledger.ts "$target/src"
Copy-Item scripts/check-extras.ts,scripts/local-check.ts "$target/scripts"
Copy-Item examples/extra-consumer "$work/consumer" -Recurse
Push-Location "$work/consumer"
try {
  # Exit 1 is intentional on the two preselected checkouts.
  node run.ts print on --report
  if ($LASTEXITCODE -ne 1) { throw "Check the preselected path" }
  node run.ts print off --report
  if ($LASTEXITCODE -ne 0) { throw "Inspect the opt-in capture" }
  node run.ts trail on --report
  if ($LASTEXITCODE -ne 1) { throw "Check the preselected path" }
  node run.ts trail off --report
  if ($LASTEXITCODE -ne 0) { throw "Inspect the opt-in capture" }
  $PWD.Path
} finally { Pop-Location }
```

Open the new printed `report.html` under the consumer folder for each capture. The consumer prints paths relative to its own working directory. Exit 1 is the expected flag for **on**. In shells that treat nonzero native exit codes as exceptions, run each command individually in that folder. To try different cases without reports, omit `--report`.

For print, wrap raises the cart from ₹450 to ₹475. Postage first appears at review and adds ₹15 on both paths, giving ₹465 without wrap and ₹490 with it. Count the ₹25 difference once.

| Fixture and only change | Untouched review | Matched review | What to inspect |
| --- | ---: | ---: | --- |
| Print · wrap on by default | ₹490.00 | ₹465.00 after removal | ₹25.00 once. Both reviews include ₹15.00 required postage. |
| Print · wrap initially off | ₹465.00 | ₹490.00 after active selection | No attributed default. Same optional price and shipping. |
| Trail · case on by default | ₹842.00 | ₹800.25 after removal | ₹41.75 once. ₹20.00 shipping stays. |
| Trail · case initially off | ₹800.25 | ₹842.00 after active selection | No attributed default. Selection restores the same paid receipt. |

In [the consumer](../examples/extra-consumer/run.ts), `on` and `off` choose the synthetic product's starting switch. They are never passed to the detector as expected outcomes. The same [checkout mapping](../examples/extra-consumer/checkout.ts) runs both times. Capture the untouched path without an opt-in first. The second path removes the paid default. After the correction the second path deliberately includes the option. The untouched review falls by exactly the option price. To test the unchanged unselected cart twice, omit the final true argument to `collect`.

## Run one check on your evidence

From the source root run the saved [synthetic observation](../examples/extras/default.json), then replace that argument with a fresh v1 file from your test. These commands work offline.

```sh
npm run --silent check:extras -- examples/extras/default.json --report
node scripts/check-extras.ts examples/extras/default.json
npm run test:extras
```

The first two commands flag the preselected checkout. Both exit 1. The second prints JSON only. Abridged example, in integer paise:

```json
{ "outcome": "suspected issue", "differences": { "cart": 2500, "review": 2500 }, "attributed": 2500 }
```

Each successful opt-in report writes **one new** `.trustprobe-extras/run-XXXXXX/report.html` with matching `result.json` under the Node working directory. Open only the relative path on stderr for this run. Ignore that directory in your own Git tree too. Portable HTML includes the same escaped versioned JSON under a disclosure. Open it with Tab and Enter. No external resources or dashboard needed. The record uses version 1 and rule `basket/1`. It retains stages, normalized option state, allowed actions, item continuity against the first product, numeric prices, paired differences when available and the single finding amount. Neither mandatory fee timing nor consent is evaluated.

| Outcome | CLI exit | Response |
| --- | ---: | --- |
| suspected issue | 1 | A paid default survived review without a recorded selection. Both matched removal reductions agree. Start off, require deliberate opt-in and repeat both captures. |
| no match within scope | 0 | Two verified no-charge paths, a free line or a reconciled deliberate selection. Keep the regression. |
| inconclusive | 2 | Evidence is missing, contradictory or ambiguous. Use the named stage or comparison to recapture. |
| unsupported | 2 | Declared checkout conditions exceed this narrow scope. Use the supported profile. |
| invalid | 2 | Repair the schema or input. No new report link. Write failures also exit 2 with no link. |

Only exit 0 clears this check. The checker makes no claim about intent, law or unmapped parts of the interface. Totals are independent readings. A mismatch can never clear the test.

## Use your own Playwright test

Use a sibling checkout named `Trust-Probe` or adjust the relative public imports in your consumer. Copy [checkout.ts](../examples/extra-consumer/checkout.ts). Change the visible item label including quantity, distinct synthetic item and option tokens, notice prefix including its final space, price regions and selectors for stage, control and safe actions. Any product label may be mapped. The detector has no product catalog requirement. The print page has separate fields. The trail receipt uses five labeled lines. Adapt either approach to your synthetic layout.

Your test supplies `openFixture()` returning a fresh isolated `{ page, close }` for every visit. Use only your explicitly authorized synthetic pages on the existing approved contained Linux profile. Hold inputs fixed and verify coverage from the initial state. Arrange settled transitions. The template owns the only option interactions and checks visible state after selection. Restrict selectors to reviewed non-submit buttons. Stop at pre-order review. Do not submit, authenticate or pay. Missing or ambiguous transitions should stop collection. Never treat an exception as a successful check.

```ts
import assert from 'node:assert/strict'
import { collect } from './checkout.ts'
import { checkExtras } from '../Trust-Probe/extras.ts'
import { reportExtras } from '../Trust-Probe/extra-report.ts'

// Inside your test. Supply the reviewed factory as described above.
const input = await collect(openFixture, 'print', true)
const { result, directory } = reportExtras(input)
assert.ok(directory, result.reason)
console.log(directory + '/report.html')
assert.equal(result.outcome, 'no match within scope', result.next)
// For an in-memory assertion instead: const result = checkExtras(input)
```

See the [complete Playwright test](../tests/extras-browser.ts) for two fresh contexts, visible text and real button clicks. It renders synthetic fields inside the page without navigation or a listening service. **NOT RUN on Windows.** On the [approved Linux profile](MAINTAINERS.md#run-both-synthetic-audits-on-contained-linux) with the existing pinned shell, launcher and D4 checks already passed, run `node tests/extras-browser.ts`. The [combined Linux run](https://github.com/omdesai69/Trust-Probe/actions/runs/52227146846) passed this contained integration at 5d8ad67 after D4. That historical result covers the tested source only. See [tp-045 verification](SUBMISSION.md#release-verification) for the current release.

## What to supply

Use [the public module](../extras.ts) from your own test. `captureExtras` takes five Playwright locators and a mapping. `readExtras` accepts corresponding inspected plain-text regions. `checkExtras` and `reportExtras` accept observations only. The [v1 input types](../src/extra-rule.ts) and [complete example](../examples/extras/default.json) define the exact required keys. Keep verdicts and expected amounts in your independent tests.

- Settings: `version: 1, currency: 'INR', signedOut: true, quantity: 1, fixedInputs: true`. Signed-out, one unit, one fixed optional line, one stable item and one independently mapped required amount per receipt. Declare a changing checkout with `fixedInputs: false`. Hold item, destination, discounts, quantity, locale and shipping constant. Exclude bundles, conditional promotions, additional options and mixed-currency receipts. The two cart states must differ only in the option. Required amounts may appear at review if identical across corresponding views.
- `untouched` and `replay` are separate fresh journeys. Each needs `fresh`, `initial`, `actions`, `product`, `cart`, `removed` and `review`. Use null for an unknown initial state, action history or missing capture. Record verified on, off or `absent` (inspected and no control). Never infer an untouched path from a missing log. Declare freshness only for fully reset, isolated state. The helper checks context reuse, but cannot establish that an arbitrary caller supplied complete history, mapped every line correctly or reset server state.
- Actions are in observed order. Untouched means `add, review` with no option action. If charged, replay `add, remove, review` in fresh state and capture the same pre-removal cart plus the changed cart in `removed`. Capture both reviews. For an intentional choice compare the off control against `select, add, review`, verifying the change to selected. Otherwise repeat the complete no-charge path. Use `removed: null` when there was no removal. Unknown replay or a missing paid removal is inconclusive. The opt-in action must precede the charge.
- A receipt contains a stable synthetic `item`, `base`, `mandatory`, `extra` and `total`. Use uppercase synthetic tokens up to 24 characters starting with a letter, followed by uppercase letters, digits or hyphens. Use distinct IDs for the item and option. Use numeric integer paise below 10¹³. A known empty mandatory line is 0. A positively inspected empty extra region is `"none"`, a visible option is `{ "id": "WRAP", "amount": 2500 }` and an unreadable region is null. A free extra explicitly has amount 0. The product receipt is the uncharged baseline before adding. Reconcile base + mandatory + extra to each displayed total independently. At cart and review compare prices with and without the option. Attribute only once after both differences reconcile.
- The default mapper expects one visible dedicated text element per field, exact ₹0.00 format, and a visible em dash for inspected absence. Use entire verified regions. Missing, hidden, duplicated or unrecognized text must stay unknown. Adapt the local receipt splitter for other formats. Avoid clipping, overlays or hidden children. Stop on unsettled data. Changes to action sequence, item identity, line arithmetic, option stability or removal evidence prevent a clear result.
- CLI: one relative local UTF-8 JSON file up to 8192 bytes. Use only v1 checkout data. Keep raw DOM, addresses, names, URLs, credentials, account identifiers, selectors, session data, submitted orders and answer keys out of this workflow. IDs and displayed labels stay out of the public projection. Keep output private. The mapper is trusted developer code, not an authorization or provenance check.
