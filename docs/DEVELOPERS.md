# Reproduce a TrustProbe result

[Dashboard](https://trustprobe-demo-omdesai69.vercel.app/Trust-Probe/) · [Runnable ZIP](https://github.com/omdesai69/Trust-Probe/releases/download/tp-045/TrustProbe.zip) · [Offline setup](../README.md#extracted-demo) · [Source build](#see-the-demo) · [Release gate](#check-a-release) · [Browser collection](#contained-shop)

Use **Node 24.22.3** and, for npm commands, **npm 11.19.1**. The ZIP contains three sibling folders. Start the dashboard from the extracted root, run release comparisons in `Trust-Probe` and run the separate simulation in `shop`. Use a source checkout for individual checkers, the build and contained browser tests.

## Reproduce the checkout

1. Follow the [checkout walkthrough](../README.md#60-second-walkthrough). After **Compare both checks**, expand **Reproduce both checks locally**.
2. Download all four JSON inputs to the source root or the extracted `Trust-Probe` folder. Keep the original names. A result JSON or HTML report cannot replace an input.
3. Inspect the before and after pairs. Verify the same product, prices and journey within each pair before using `--confirm`. The fee pair isolates handling. The extra pair tests wrap with separate paths. Run the command shown in the demo.

```sh
node scripts/check-release.ts --only fees,extras --before-fees before-fees.json --before-extras before-extras.json --fees after-fees.json --extras after-extras.json --confirm --report
```

After both fixes, expect exit 0 with two **Resolved within scope** rows and consent **Not requested**. Open only the newly printed report. To check an application change, [collect fresh evidence](#use-an-authorized-application-test).

## See the demo

**Try a checkout.** From the dashboard, choose **Try a checkout** → **Add to cart** → **Review bill** → **Why did the price change?** Open each receipt, choose one or both fixes and replay. The separate rule checks use fresh synthetic controls.

**Developer path.** Open **Check your own evidence** → **Check my test checkout without JSON**. Choose a rule and **Enter my observations**. Copy totals from authorized synthetic receipts. Open **Turn this into a test** on a complete result for the editable input and source command. **Download result JSON** saves the sanitized report.

**Current source.** The Vite preview builds the dashboard and workspace. Use the runnable ZIP for both standalone recorded reports. Start beside `package.json` with Node 24.22.3 and npm 11.19.1. Use PowerShell or Bash. Installation needs downloads or cache.

```sh
npm ci --ignore-scripts --no-audit --no-fund
npm run build
npm exec --offline -- vite preview --host 127.0.0.1 --port 4173 --strictPort
```

Open `http://127.0.0.1:4173/Trust-Probe/` with the trailing slash. Stop with Ctrl+C. For source editing, `npm run dev` normally uses `http://127.0.0.1:5173/Trust-Probe/`. Use the built preview for evidence checks.

The recorded ShadyKart request starts at 1,142 ms on the document clock. The recording cannot tell us the delay after confirmation. The saved **Try a fix** path still offers **Gift wrap**, **Show the fix** and **Reset**. Only the workspace runs editable scenarios.

## Turn this into a test

In **Try it yourself**, choose a check and **Try a corrected version**. Open **Turn this into a test** below the evidence. **Download editable input** saves the current synthetic case (After in a comparison). **Download result JSON** saves a separate reading copy. An imported file stays private. Keep the original or start over with **Download example input**.

Move the input into a disposable source root and run the command shown. Use the [fee test](fees.md#use-this-in-my-tests), [paid-extra test](extras.md#use-this-in-my-tests) or [consent test](consent.md#use-this-in-my-tests) to make a finding fail your test. Only exit 0 passes. Replaying an example checks the detector. To test a change to your application, capture fresh authorized synthetic observations on every run.

## Check your own evidence

Select the rule first. Use the [fee](fees.md), [extra](extras.md) or [consent](consent.md) mapping guide. Choose or drop one UTF-8 `.json` file, or paste into the marked box. Raw text stays hidden. Use **Download example input** for a template. Result JSON cannot be reused as input.

Only supply observations from authorized synthetic tests. Keep credentials, personal information, raw URLs, cookies and browser dumps out. Limit each file to 8,192 bytes, eight nesting levels and 128 entries per list. Use plain unsigned checkout integers without decimal points or exponents. Prices are in paise. Empty observed regions and missed observations have different meanings.

To compare captures, save a complete run as Before and analyze the second file independently. Confirm that the test, fixed inputs and signal mappings match. Consent v1 carries no site identity. The tool checks supplied fields but cannot verify how you collected them. An inconclusive result or a lost control cannot demonstrate a fix.

**Clear all**, switching checks or leaving the workspace clears the in-tab work. Keep exports private. Copies you save or print remain outside the app.

## Check a release

Choose **For developers → Check a release → Try an example update** in the [local demo](#see-the-demo). Select A for an earlier fee notice, a new preselected charge and continuing measurement. Expand **Before / After evidence** and copy a bug summary. B resolves all three within scope. C lacks the measurement control after Accept. Two controls out of three cannot clear consent. Each rule uses its own synthetic journeys.

From the source root with Node 24.22.3 and npm 11.19.1:

```powershell
npm run --silent check:release -- --example A --report
```

Expect exit **1** for A, **0** for B and **2** for C. The process writes one JSON decision to stdout, a readable summary and the fresh optional HTML path to stderr. Use the exit status from this invocation. Open only its printed path. Each `--report` creates a new local directory. The sanitized HTML works offline and the comparison JSON is a report. Neither can be substituted for a v1 checker input.

### Use an authorized application test

From the source root, run `node examples/release.ts` to collect a new baseline and candidate from three local simulations. The [adapter](../examples/release.ts) changes notice placement in the pottery example and reads its three rendered receipts. A separate application changes whether an option starts selected and records both fresh paths. The panel example changes measurement emission after rejection. The command writes six synthetic inputs to a fresh local directory and runs the release checker. Expect exit 0. The replay command printed to stderr reads those files again. `--example` generates Playground observations directly.

In a test you own or have permission to run, capture again after each change. Map the visible lines, inspected notice regions and independent totals for [fees](fees.md). Capture the initial state, actions and both totals in fresh untouched and changed journeys for [extras](extras.md). Map fresh idle, Accept and Reject paths with confirmed choices, request **starts**, presence samples, observed gaps and working controls for [consent](consent.md). Use the same fixture and mapping for each pair. Never fill gaps from expected behavior. Keep raw captures private. Only sanitized synthetic observations belong here. Stop before placing an order. The command below assumes you saved the six matching files in `baseline` and `candidate` under the source root.

```powershell
npm run --silent check:release -- --fees candidate/fees.json --extras candidate/extras.json --consent candidate/consent.json --before-fees baseline/fees.json --before-extras baseline/extras.json --before-consent baseline/consent.json --confirm --report
```

- By default all three candidate files are required. Omit all before flags and `--confirm` for a candidate-only gate. For a subset use `--only fees` or `--only fees,extras` and provide just those checks. Limited runs always show excluded checks. For example, run `node scripts/check-release.ts --only fees --fees examples/fees/upfront.json`.
- Any before flag or `--compare` requires all selected pairs. Use `--confirm` only after verifying the same journeys, option and item mappings, fixed prices, timing and signals across versions. The v1 documents cannot prove provenance or independence. A change in identity or price may require a new baseline.
- Use one distinct UTF-8 v1 JSON file per slot below the working directory. Use relative paths up to 240 characters using letters A–Z, digits, period, underscore, space, hyphen and directory separators, no links or traversal, 8 KiB each, six files maximum. The existing checkout, consent, depth and duplicate-field limits apply. A paired extra file already contains both paths. Keep fee and option controls separate.
- Gate on **0** only when every requested candidate has complete evidence with no issue within scope and every requested comparison is valid. **1** means a complete run with candidate findings, including recurring findings. **2** takes precedence for invalid arguments, missing observations, gaps, incompatibility, unsupported scope or I/O failure. Inspect every row even on 2. A missing Accept control cannot erase an independently confirmed finding.
- In the browser use **Compare my test results**, or **Check in release** on a compatible workspace result. This transfers the current input in memory. Swap, scope changes and editing discard the decision and reset confirmation. The workspace keeps inputs in memory and has no accounts, uploads or URL scanning. A no-match covers the configured rules and observation windows only.

## Run a developer check

Run the [three individual commands](../README.md#run-a-developer-check) from the source root.

Individual checks exit **0** for no match within scope, **1** for a suspected issue and **2** for gaps, unsupported inputs or errors. Follow only the fresh stderr path to `report.html` and its sibling `result.json`. Invalid input can leave no report.

Copy [the mug input](../examples/fees/upfront.json) to `mine.json` in the root. Edit only `views.product.notices`. Run after each edit:

```sh
npm run --silent check:fees -- mine.json --report
```

- `[1250]` records ₹12.50 disclosed upfront (0).
- `[]` records an inspected empty region. The charge first appears at review (1).
- `null` means coverage is unknown. Disclosure timing is inconclusive (2).
- Show the fee earlier, recapture `[1250]` and rerun (0).

Map only synthetic, sanitized [receipt fields](fees.md), [paired actions and totals](extras.md) or [choice timings and signals](consent.md). Exclude credentials and browser state.

## Run the in-memory shop

Follow the [simulation instructions](../examples/shop/README.md). From source, run `node scripts/stage-shop.ts` and enter the new shop path it prints. From the extracted ZIP, enter `shop`. Keep its sibling `Trust-Probe` folder in place. Run each command separately and open only the new report it prints.

```sh
node gate.ts regression
node gate.ts
node gate.ts gap
```

Expect 1, 0 and 2. Check `$LASTEXITCODE` in PowerShell or `echo $?` in Bash immediately after each command. An unexpected process failure blocks clearance.

## Contained shop

For a [Node simulation](../examples/shop/README.md), no browser is needed. Fresh collection requires the reviewed Ubuntu 24.04 x64 D4 environment with Node 24.22.3, npm 11.19.1, libseccomp2 and the pinned Chromium shell. Follow the preparation and D4 regression in [TP-007B](../.github/workflows/tp-007b.yml) first. Stop on any failure. Source commands from the same checkout:

```bash
node scripts/shop-browser.ts regression
node scripts/shop-browser.ts
node scripts/shop-browser.ts gap
```

Run individually. Expected exits are 1, 0 and 2. Each command reads the reviewed source shop in examples/shop/shop.ts. Edit only its boolean defaults in a disposable source copy and repeat the middle command. The staged simulation has its own copy. The runner takes six fresh contexts per case. It reads the mug screens, two cup paths and three consent paths. Allow and Decline use the registry's accept and reject markers. The shop maps ping and count to health and metrics, and counter and counted to the reviewed cookie and storage presence signals. A failed launch, lost coverage or missing report blocks the run. Use only the fresh path printed by that invocation. [Scope and fixes](../examples/shop/README.md).
