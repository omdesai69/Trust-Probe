# Use TrustProbe with your own checkout test

## Use this in my tests

In the Playground, choose this check with its default values, try the correction and open **Turn this into a test**. Save **Download editable input** as `trustprobe-fees-input-v1.json` in a disposable TrustProbe source root. Keep it private. Run with Node 24.22.3 and npm 11.19.1. No package installation is needed. For checkout numbers use plain unsigned integers, without signs, decimal points or exponents.

```powershell
npm run --silent check:fees -- trustprobe-fees-input-v1.json
if ($LASTEXITCODE -ne 0) { throw "Inspect the fees result above" }
```

Expect **no match within scope**, exit 0. The product notice shows ₹49 before the review charge. The review total stays ₹549. To try the regression, edit a disposable copy and repeat the check after each change. Remove the product notice by setting `views.product.notices` to `[]` for an inspected empty region. Use `null` for a missed region. Expect **suspected issue** (1), then **inconclusive** (2). Unsupported scope and invalid or missing files also return 2. Inspect `outcome` and the reason or gaps. A missing file has a read error. Never fall back to an earlier pass.

For a no-download example run `npm run --silent check:fees -- examples/fees/upfront.json` (exit 0). Its data may differ from the Playground. Replaying either file tests the detector only.

For an application regression, use the mapping below inside your authorized synthetic test. Capture product, cart and review with the same item and inputs. Read totals independently and inspect every notice region. Fail on collection errors. With a sibling checkout named Trust-Probe, call this from your Node test on each **fresh** v1 capture.

```ts
import assert from 'node:assert/strict'
import { checkFees } from '../Trust-Probe/fees.ts'

export function assertClear(input: unknown) {
  const result = checkFees(input)
  assert.equal(result.outcome, 'no match within scope', result.outcome + ' · ' + result.next)
}
```

The [mug comparison](../README.md#run-a-developer-check) pairs [late disclosure](../examples/fees/late.json) with [upfront disclosure](../examples/fees/upfront.json). Both mugs cost ₹325 before the ₹12.50 fee and ₹337.50 at review. Only the product notice changes.

This offline prototype checks one fixed mandatory handling fee using developer-supplied evidence. Your authorized synthetic test owns the page, actions and coverage. The checker trusts that mapping. It cannot verify an entire site, detect omitted UI, assess intent or decide legality.

## Save your fee check

1. From the source root with Node 24.22.3 and npm, choose a relative local v1 file from your authorized synthetic test. Try the mug below first. No dependencies or server needed for this check.
2. Run `npm run --silent check:fees -- examples/fees/upfront.json --report`. Replace the example argument with your own evidence to check your checkout. Omit `--report` for ordinary stdout only.
3. Open **only the path printed by this run** in your file manager. Each successful write creates `.trustprobe-fees/run-XXXXXX/report.html` and `result.json` under the working directory. The folder is ignored here. In your own repository ignore `.trustprobe-fees/` too. Keep both files local. No browser opens automatically.
4. Compare **First observed** with **First charged** and inspect the three receipts. For the mug, ₹12.50 appears on product and enters the total at review. An empty inspected notice region differs from an unknown one. A suspected issue calls for earlier disclosure. For missing coverage, recapture the indicated region before drawing a conclusion.
5. Fix the checkout, recapture product, cart and review through the same test, and repeat step 2. Compare the fresh pair with the previous pair. Rechecking old evidence only replays the old result.

The CLI keeps its JSON on stdout and prints a fresh relative HTML location to stderr after both writes. Exit 0 means no match within scope, 1 suspected issue and 2 inconclusive, unsupported, invalid or unable to save. Inconclusive and unsupported checks generate explanations. Unsupported checks omit the INR receipts. Invalid input and write failures print no report location. Check the new result and permissions, and never select a previous folder as a fallback.

The portable HTML includes the paired JSON under a keyboard-accessible disclosure. JSON v1 stores the fee rule ID, source, supported scope, limits, checker `result`, action and rerun guidance. Amounts are integer paise. The review change is the displayed review total minus the product total, even when the arithmetic is disputed. Only one fixed fee is evaluated. The files omit item tokens, page text, paths, browser state and screenshots. The recorded dashboard is independent of this workflow.

## Try a separate checkout offline

Run `node tests/developer.ts` from the repository root with Node 24.22.3. It tests both shops and creates a separate temporary consumer. To see the results yourself, run this PowerShell block from the root. No install, browser or network needed.

```powershell
node -v
$trial = New-Item -Type Directory -Path (Join-Path ([IO.Path]::GetTempPath()) ([guid]::NewGuid().ToString()))
New-Item -ItemType Directory -Path "$trial/Trust-Probe/src" | Out-Null
Copy-Item fees.ts,fee-report.ts,package.json "$trial/Trust-Probe"
Copy-Item src/fees.ts,src/fee-rule.ts "$trial/Trust-Probe/src"
Copy-Item examples/consumer "$trial/consumer" -Recurse
Push-Location "$trial/consumer"
try { node run.ts --report } finally { Pop-Location }
```

Open `$trial/consumer` in your file manager and follow each printed path there. The three reports appear in run order for the late notice, the fix and missing coverage. This offline demonstration finishes with 0 when all three replays complete, including the deliberately flagged and uncertain cases. Use the single-case CLI for a regression gate. Run `node run.ts` for the original console-only replay.

The [local public module](../fees.ts) loads from the sibling Trust-Probe folder. If the import fails, check capitalization, copied files and Node version. Keep the private consumer's package.json for ES modules.

In your own Node test, pass the same captured observations to [reportFees](../fee-report.ts) in place of the ordinary check. The helper calls the existing detector once. It accepts v1 observations, rejects precomputed verdicts and returns the result with a fresh relative directory or null. It uses the Node process working directory. No raw file export is needed.

```ts
import { evidence } from './checkout.ts'
import { reportFees } from '../Trust-Probe/fee-report.ts'
import assert from 'node:assert/strict'

const { result, directory } = reportFees(evidence({ product, cart, review }))
assert.ok(directory, result.reason)
console.log(directory + '/report.html')
assert.equal(result.outcome, 'no match within scope', result.next)
```

The ₹189.75 journal uses a separate checkout with individual fields. [run.ts](../examples/consumer/run.ts) changes only the product notice in [journal.ts](../examples/consumer/journal.ts). Each replay prints the reason and next step. Amounts below are paise.

| Product terms | outcome | firstObserved | firstCharged | amount | total |
| --- | --- | --- | --- | ---: | ---: |
| Inspected, empty | suspected issue | review | review | 825 | 19800 |
| Required binding ₹8.25 | no match within scope | product | review | 825 | 19800 |
| Missing | inconclusive | review | review | 825 | 19800 |

To try the fix yourself, change the first empty string in the copied `run.ts` to `'Required binding ₹8.25'` and rerun `node run.ts` from that consumer. The disclosure now precedes the same review charge. The demo prints all cases. Use the CLI below for single-case exit codes.

## Run a regression in a source checkout

Use Node 24.22.3 and npm from the repository root. These two commands work offline without installing packages.

```sh
npm run check:fees -- examples/fees/upfront.json
npm run test:fees
```

The first prints JSON. Expect `no match within scope`, `firstObserved` product, `firstCharged` review, `amount` and `increase` 1250 paise. The second runs offline tests, including extraction from two versions of [Clay Studio](../examples/fees/pottery.ts) markup. The stoneware mug costs ₹325 and the review total stays ₹337.50.

| What the tester changes | Outcome | CLI exit |
| --- | --- | --- |
| Remove the product packing notice, leaving both earlier regions inspected and empty | suspected issue at review | 1 |
| Restore “Mandatory packing ₹12.50” on the product | no match within scope | 0 |
| Miss the product region (`null`) | inconclusive | 2 |

For a quick CLI replay, copy [upfront.json](../examples/fees/upfront.json) to a new `mine.json` in the root. Set product `notices` to `[]`, then `null`, then `[1250]`, running `npm run --silent check:fees -- mine.json` after each edit. Use relative local JSON files up to 8192 bytes. Redirect stdout to a fresh local file for a JSON result. Missing files, invalid data and unsupported cases also exit 2. Only exit 0 passes. Inspect `outcome`, `reason`, `evidence` and `next` before acting.

## Map your test once

Copy [checkout.ts](../examples/consumer/checkout.ts) into your own test folder beside Trust-Probe as above. In `observe`, replace `#selection` (item and quantity), `#unit` (base), `#binding` (fee or explicit — for no fee), `#payable` (independent total) and `#terms` (complete notice region). Set the visible label, synthetic token and notice prefix including its trailing space. Confirm the scope in `inspect`. Keep the mapping fixed across reruns.

Your existing test owns the isolated page and actions. Wait for settled views. Stop before submission. Use only reviewed synthetic in-memory fixtures under the approved Linux profile. See the [contained test](../tests/fees-browser.ts) for both layouts.

```ts
import { observe, inspect } from './checkout.ts'
import assert from 'node:assert/strict'

const product = await observe(page)
// Your test adds the item and waits for cart.
const cart = await observe(page)
// Your test opens and waits for pre-order review.
const review = await observe(page)
const result = inspect({ product, cart, review })
console.log(result)
assert.equal(result.outcome, 'no match within scope', result.next)
```

Use one visible, dedicated plain-text element per field. Verify full coverage without clipping, overlays or hidden styling. The helper checks uniqueness, Playwright visibility and agreement between rendered text and text content. An inspected empty notice box needs nonzero dimensions. Missing, hidden, duplicated or unreadable notices give unknown coverage. A missing item, fee line region or price stops capture. Check selectors, stage readiness and exact ₹0.00 formatting without grouping. Never substitute zero. For combined receipts, split verified lines as in [pottery](../examples/fees/pottery.ts) and call `readFees`. For existing v1 objects import `checkFees` from the same public module.

- Confirm one signed-out synthetic item, quantity one, INR throughout. Hold destination, shipping and other inputs fixed. Exclude taxes, discounts, extras, other charges and conditional fees. Set `fixedInputs` false for changing conditions. Stop if you cannot isolate this case.
- At each stage verify the same visible item and map it to a stable synthetic token (uppercase letter followed by up to 23 uppercase letters, digits or hyphens). Read `base` from the item line, `handling` from the mandatory fee line or `null` for verified absence, and `total` independently from the displayed sum. Use integer paise below 10¹³, with positive base and fee. Stop on unreadable lines.
- Record disclosure regions separately. Use `[1250]` for an exact ₹12.50 notice, `[]` for inspected and empty, `null` for unknown coverage. Never count a notice as a charge. In output, notice 0 means inspected and empty. Supply only the example fields. Keep personal data, URLs, sessions, raw text and expected results out of inputs.
- The fee must explain the full increase and persist through review. An earlier matching notice explains it. A notice at the increase is too late. No fee or a fee already itemized at product also clears this check. Missing regions at **any** stage, contradictory notices, changing items or unreconciled totals are inconclusive. This is stricter than the bundled ledger's earlier-region requirement.

Windows supports offline checks only. For the optional in-memory integration, use only the [approved contained Linux setup](MAINTAINERS.md#run-both-synthetic-audits-on-contained-linux) with Playwright 1.65.2, its pinned shell and D4 prerequisites, then run `node tests/fees-browser.ts`. It uses fresh offline contexts and in-memory content. The offline examples use receipt text and a locator double. The [combined Linux run](https://github.com/omdesai69/Trust-Probe/actions/runs/52227146846) passed this contained integration at 5d8ad67 after D4. That historical result covers the tested source only. See [tp-045 verification](SUBMISSION.md#release-verification) for the current release.
