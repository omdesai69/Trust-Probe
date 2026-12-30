# Run your synthetic shop

**In-memory simulation** · Use Node 24.22.3. From the extracted kit root enter shop beside Trust-Probe. In source run node scripts/stage-shop.ts at the checkout root and enter the fresh path it prints. Keep both folders together. No npm install or browser is needed.

```sh
node gate.ts regression
node gate.ts
node gate.ts gap
```

Run separately. The first prints three findings (1). Inspect the newly printed report.html and its candidate lines for packing at review, ribbon and metrics after Decline. The second uses the current settings in shop.ts (initially 0). The third omits the Allow request (2). Change ribbon to true in candidate and run `node gate.ts` again. Expect 1. Restore false and rerun. Only exit 0 passes the three requested checks within scope. Treat any other process failure as blocking. Reports in earlier directories describe earlier runs.

## Connect an existing local test

From this directory import the functions in a Node TypeScript test:

```ts
import { check } from './gate.ts'
import { observe } from './observe.ts'
import { candidate, shop } from './shop.ts'
import assert from 'node:assert/strict'

const input = observe(shop(candidate))
assert.equal(check(input), 0)
```

Replace the shop calls with fresh observations from your owned synthetic harness. Read actual visible receipts, totals, notice regions and default state. Map actions as performed. Supply one signed-out fixed INR item per independent test. Use separate fresh untouched and replay visits, then independent idle, Allow and Decline contexts. Check the visible acknowledgment against the choice, record request starts and completions and sample mapped cookie and storage presence through the full windows. Missing coverage must stay missing. Use only sanitized checker fields. The existing fee and extra consumers exercise screen adapters on offline shops. The panel mapper reads synthetic event logs. The JSON CLI replays files.

**Contained browser** · Source only. On the approved Linux D4 host follow the source README and run node scripts/shop-browser.ts regression from the source root. Omit regression to capture the editable source candidate, or use gap for the missing Allow request. Each capture uses the reviewed in-process shop. Browser reports contain projected evidence only. The offline ZIP includes the simulation.

For comparison load the three JSON files from each fresh output folder into Compare my test results. Confirm only after checking the same fixture, routes, clocks, signal definitions, item and option mappings, independent sessions and fixed inputs. Release JSON optionally adds a top-level fixture such as STUDIO_V1 (uppercase ASCII letter then up to 31 uppercase letters, digits, hyphens or underscores). Assign a stable alias per fixture and mapping revision across the two versions. A different or one-sided tag blocks that pair. The tool also compares observed item, base, handling or required charges and option ID and amount where applicable. Consent support alone cannot distinguish sites. Equal tags cannot prove origin, freshness or how a journey was run. Omit tags for individual rule CLIs.
