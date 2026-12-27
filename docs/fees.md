# Use TrustProbe with your own checkout test

This offline prototype checks one fixed mandatory handling fee using developer-supplied evidence. Your authorized synthetic test owns the page, actions and coverage. The checker trusts that mapping. It cannot verify an entire site, detect omitted UI, assess intent or decide legality.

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

Use the [Playwright journey and capture](../tests/fees-browser.ts) and [text mapper](../examples/fees/pottery.ts) as examples. Replace the selectors, actions, synthetic token and strict price parsing in your test. Keep the same mapper, scope and expected result across reruns. Change your checkout disclosure and recapture. Stop at review before any order action.

```ts
import { checkFees } from './src/fees.ts'
import assert from 'node:assert/strict'

// In your existing test, capture each view after it settles.
const result = checkFees({
  version: 1, currency: 'INR', signedOut: true, quantity: 1, fixedInputs: true,
  views: { product, cart, review }
})
assert.equal(result.outcome, 'no match within scope', result.next)
```

- Confirm one signed-out synthetic item, quantity one, INR throughout. Hold destination, shipping and other inputs fixed. Exclude taxes, discounts, extras, other charges and conditional fees. Set `fixedInputs` false for changing conditions. Stop if you cannot isolate this case.
- At each stage verify the same visible item and map it to a stable synthetic token (uppercase letter followed by up to 23 uppercase letters, digits or hyphens). Read `base` from the item line, `handling` from the mandatory fee line or `null` for verified absence, and `total` independently from the displayed sum. Use integer paise below 10¹³, with positive base and fee. Stop on unreadable lines.
- Record disclosure regions separately. Use `[1250]` for an exact ₹12.50 notice, `[]` for inspected and empty, `null` for unknown coverage. Never count a notice as a charge. In output, notice 0 means inspected and empty. Supply only the example fields. Keep personal data, URLs, sessions, raw text and expected results out of inputs.
- The fee must explain the full increase and persist through review. An earlier matching notice explains it. A notice at the increase is too late. No fee or a fee already itemized at product also clears this check. Missing regions at **any** stage, contradictory notices, changing items or unreconciled totals are inconclusive. This is stricter than the bundled ledger's earlier-region requirement.

Windows supports offline checks only. For the optional in-memory integration, use only the [approved contained Linux setup](../README.md#run-both-synthetic-audits-on-contained-linux) with its pinned shell and D4 prerequisites, then run `node tests/fees-browser.ts`. It uses fresh offline contexts and in-memory content. The offline tests exercise static markup only. Browser verification is pending.
