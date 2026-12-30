# TrustProbe

**Try a checkout** in the [demo](#see-the-demo) or open **For developers → Check a release → Try an example update**. A flags paid wrap and measurement after rejection. Choose **Compare my test results** to replace the examples.

**In-memory simulation** · Run the separate [shop](examples/shop/README.md) with Node 24.22.3. No install or browser needed. Start in the folder that contains this README. The staging script creates a fresh working copy and prints its shop path.

**Source checkout · PowerShell**

```powershell
$shop = node scripts/stage-shop.ts
if ($LASTEXITCODE -eq 0) { Set-Location -LiteralPath $shop }
```

**Source checkout · Bash**

```bash
shop=$(node scripts/stage-shop.ts) && cd -- "$shop"
```

**Extracted review ZIP** · From the extracted root use `Set-Location ./shop` in PowerShell or `cd ./shop` in Bash. Keep the sibling Trust-Probe folder beside shop. The GitHub source archive uses the source instructions.

**Inside shop** run each line separately in either shell. Stop after a staging error. The source template under examples/shop needs the sibling layout.

```sh
node gate.ts regression
node gate.ts
node gate.ts gap
```

Open the new report printed each time. Regression gives **1** for late packing, a preselected ribbon and measurement after Decline. Current defaults give **0** within scope. Gap gives **2** because Allow lacks its measurement request. Any execution error blocks clearance. Check `$LASTEXITCODE` in PowerShell or `echo $?` in Bash immediately after each command.

**Contained browser** · From the source root only, run `node scripts/shop-browser.ts regression` on the approved Linux x64 D4 profile after the [pinned setup](#contained-shop). It requires a fresh browser run. The offline kit supports the simulation.

TrustProbe helps shoppers and developers spot late fees, unwanted paid extras and measurement around consent choices. Explore two fictional shops, change a checkout or check your own authorized synthetic evidence. Checks run locally. No uploads, live URL scans or legal verdicts.

**[Open the demo](#see-the-demo)** · [Use your own evidence](#check-your-own-evidence) · [Run the CLI](#run-a-developer-check) · [Verify a build](docs/MAINTAINERS.md)

| In the dashboard | What you can do |
| --- | --- |
| Try a checkout | Shop for a fictional teapot, inspect the bill at review and replay with earlier disclosure or opt-in wrap. |
| Compare stores | Explore **Recorded results** and remove protection in the saved checkout. **Try a fix** replays three separate, saved examples. |
| Try it yourself | Run the Playground. Change what a shopper sees, compare two results and print the evidence. |
| Check your own evidence | Choose a v1 format, load a generated example or supply a sanitized local JSON file. No installation needed in a running demo. |
| For developers | **Check a release** with any subset of the three rules. Find mapping guides, source checks and offline report commands. |

| What the shopper sees | What the recording shows | How to fix it |
| --- | --- | --- |
| A fee appears late | FairKart lists handling on the product page. ShadyKart first lists it at review. | Show the charge before the shopper adds the lamp. |
| An extra starts selected | Removing protection reduces both cart and review by ₹75.25. Count it once. | Start with protection off. |
| Measurement follows Reject | ShadyKart confirms rejection, then starts a metrics request. Accept provides the positive controls. | Wait for confirmed acceptance. |

## Contained shop

Use the reviewed Ubuntu 24.04 x64 D4 environment with Node 24.22.3, npm 11.19.1, libseccomp2 and the pinned Chromium shell. Follow the preparation and D4 regression in [TP-007B](.github/workflows/tp-007b.yml) first. Stop on any failure. Source commands from the same checkout:

```bash
node scripts/shop-browser.ts regression
node scripts/shop-browser.ts
node scripts/shop-browser.ts gap
```

Run individually. Expected exits are 1, 0 and 2. Each command reads the reviewed source shop in examples/shop/shop.ts. Edit only its boolean defaults in a disposable source copy and repeat the middle command. The staged simulation has its own copy. The runner takes six fresh contexts per case. It reads the mug screens, two cup paths and three consent paths. Allow and Decline use the registry's accept and reject markers. The shop maps ping and count to health and metrics, and counter and counted to the reviewed cookie and storage presence signals. A failed launch, lost coverage or missing report blocks the run. Use only the fresh path printed by that invocation. [Scope and fixes](examples/shop/README.md).

## Check a release

Choose **For developers → Check a release → Try an example update** in the [local demo](#see-the-demo). Select A for an earlier fee notice, a new preselected charge and continuing measurement. Expand **Before / After evidence** and copy a bug summary. B resolves all three within scope. C lacks the measurement control after Accept. Two controls out of three cannot clear consent. Each rule uses its own synthetic journeys.

From the source root with Node 24.22.3 and npm 11.19.1:

```powershell
npm run --silent check:release -- --example A --report
```

Expect exit **1** for A, **0** for B and **2** for C. The process writes one JSON decision to stdout, a readable summary and the fresh optional HTML path to stderr. Use the exit status from this invocation. Open only its printed path. Each `--report` creates a new local directory. The sanitized HTML works offline and the comparison JSON is a report. Neither can be substituted for a v1 checker input.

### Use an authorized application test

For a walkthrough only, run `node examples/release.ts` to collect a new baseline and candidate from three local simulations. The [adapter](examples/release.ts) changes notice placement in the pottery example and reads its three rendered receipts. A separate application changes whether an option starts selected and records both fresh paths. The panel example changes measurement emission after rejection. The command writes six synthetic inputs to a fresh local directory and runs the release checker. Expect exit 0. The replay command printed to stderr reads those files again. `--example` generates Playground observations directly.

In a test you own or have permission to run, capture again after each change. Map the visible lines, inspected notice regions and independent totals for [fees](docs/fees.md). Capture the initial state, actions and both totals in fresh untouched and changed journeys for [extras](docs/extras.md). Map fresh idle, Accept and Reject paths with confirmed choices, request **starts**, presence samples, observed gaps and working controls for [consent](docs/consent.md). Use the same fixture and mapping for each pair. Never fill gaps from expected behavior. Keep raw captures private. Only sanitized synthetic observations belong here. Stop before submission.

```powershell
npm run --silent check:release -- --fees candidate/fees.json --extras candidate/extras.json --consent candidate/consent.json --before-fees baseline/fees.json --before-extras baseline/extras.json --before-consent baseline/consent.json --confirm --report
```

- By default all three candidate files are required. Omit all before flags and `--confirm` for a candidate-only gate. For a subset use `--only fees` or `--only fees,extras` and provide just those checks. Limited runs always show excluded checks. For example, run `node scripts/check-release.ts --only fees --fees examples/fees/upfront.json`.
- Any before flag or `--compare` requires all selected pairs. Use `--confirm` only after verifying the same journeys, option and item mappings, fixed prices, timing and signals across versions. The v1 documents cannot prove provenance or independence. A change in identity or price may require a new baseline.
- Use one distinct UTF-8 v1 JSON file per slot below the working directory. Use relative paths up to 240 characters using letters A–Z, digits, period, underscore, space, hyphen and directory separators, no links or traversal, 8 KiB each, six files maximum. The existing checkout, consent, depth and duplicate-field limits apply. A paired extra file already contains both paths. Keep fee and option controls separate.
- Gate on **0** only when every requested candidate has complete evidence with no issue within scope and every requested comparison is valid. **1** means a complete run with candidate findings, including recurring findings. **2** takes precedence for invalid arguments, missing observations, gaps, incompatibility, unsupported scope or I/O failure. Inspect every row even on 2. A missing Accept control cannot erase an independently confirmed finding.
- In the browser use **Compare my test results**, or **Check in release** on a compatible workspace result. This transfers the current input in memory. Swap, scope changes and editing discard the decision and reset confirmation. No browser persistence, accounts, uploads or URL scanning. A no-match covers the configured rules and observation windows only.

## See the demo

**Try a checkout.** From the dashboard, choose **Try a checkout** → **Add to cart** → **Review bill** → **Why did the price change?** Open each receipt, choose one or both fixes and replay. The separate rule checks use fresh synthetic controls.

**Developer path.** Open **Check your own evidence** → **Check my test checkout without JSON**. Choose a rule and **Enter my observations**. Copy totals from authorized synthetic receipts. Open **Turn this into a test** on a complete result for the editable input and source command. **Download result JSON** saves the sanitized report.

**Current source.** Start beside `package.json` with Node 24.22.3 and npm 11.19.1. Use PowerShell or Bash. Installation needs downloads or cache.

```sh
npm ci
npm run build
npm exec --offline -- vite preview --host 127.0.0.1 --port 4173 --strictPort
```

Open [the local dashboard](http://127.0.0.1:4173/Trust-Probe/) with the trailing slash. Stop with Ctrl+C. For source editing, `npm run dev` normally uses `http://127.0.0.1:5173/Trust-Probe/`. Use the built preview for evidence checks.

### 60-second walkthrough

1. **0–10 s** · Compare **Review**, choose **Remove protection**, then **Restore original**. **Show me what happened** opens the recorded evidence.
2. **10–30 s** · Choose **Try it yourself**. Save the late fee as Before. Change **First disclosed** to Product, **Run check**, then **Compare**. Both reviews cost ₹549.
3. **30–45 s** · Choose **Paid extra** and **Try a corrected version**. Gift wrap costs ₹25 once, while required postage stays. Under **Consent**, turn off rejection confirmation and rerun. Inspect the gap.
4. **45–60 s** · Open **Check your own evidence**, **Load example** and **Run analysis**. Download result JSON or choose **Print / Save as PDF**. The browser controls printing and saving.

The recorded ShadyKart request starts at 1,142 ms on the document clock. The recording cannot tell us the delay after confirmation. The saved **Try a fix** path still offers **Gift wrap**, **Show the fix** and **Reset**. Only the new workspace runs editable scenarios.

## Turn this into a test

In **Try it yourself**, choose a check and **Try a corrected version**. Open **Turn this into a test** below the evidence. **Download editable input** saves the current synthetic case (After in a comparison). **Download result JSON** saves a separate reading copy. An imported file stays private. Keep the original or start over with **Download example input**.

Move the input into a disposable source root and run the command shown. Use the [fee test](docs/fees.md#use-this-in-my-tests), [paid-extra test](docs/extras.md#use-this-in-my-tests) or [consent test](docs/consent.md#use-this-in-my-tests) to make a finding fail your test. Only exit 0 passes. Replaying an example checks the detector. To test a change to your application, capture fresh authorized synthetic observations on every run.

## Check your own evidence

Select the rule first. Use the [fee](docs/fees.md), [extra](docs/extras.md) or [consent](docs/consent.md) mapping guide. Choose or drop one UTF-8 `.json` file, or paste into the marked box. Raw text stays hidden. Use **Download example input** for a template. Result JSON cannot be reused as input.

Only supply observations from authorized synthetic tests. Keep credentials, personal information, raw URLs, cookies and browser dumps out. Limit each file to 8,192 bytes, eight nesting levels and 128 entries per list. Use plain unsigned checkout integers without decimal points or exponents. Prices are in paise. Empty observed regions and missed observations have different meanings.

To compare captures, save a complete run as Before and analyze the second file independently. Confirm that the test, fixed inputs and signal mappings match. Consent v1 carries no site identity. The tool checks supplied fields but cannot verify how you collected them. An inconclusive result or a lost control cannot demonstrate a fix.

**Clear all**, switching checks or leaving the workspace clears the in-tab work. Keep exports private. Copies you save or print remain outside the app.

## Extracted demo

Extract the ZIP. Open `release/Trust-Probe/FairKart.html` or `release/Trust-Probe/ShadyKart.html` offline. No install needed. For the dashboard, enter `release` beside `demo.mjs`, `files.json` and `NOTICES.txt`. Run `node demo.mjs` with Node 24.22.3. Visit `http://127.0.0.1:4173/Trust-Probe/` with its trailing slash. GitHub source archives omit the built demo.

[Historical tp-022b release](https://github.com/omdesai69/Trust-Probe/releases/tag/tp-022b) predates **Try a fix**.

## Run a developer check

From the source root with Node 24.22.3 and npm 11.19.1, before installation:

```sh
npm run demo:fix
```

From the output:

```text
Mug · suspected issue → no match within scope. Show ₹12.50 on the product page instead of at review. Both totals ₹337.50.
```

Exit 0 means all six outcomes and controls matched expectations, including three deliberate findings.

**Capture → check coverage → compare receipts or events → inspect the report**

Expect exits **0, 1, 0**. Default wrap triggers the finding. Run separately.

```sh
npm run --silent check:fees -- examples/fees/upfront.json --report
npm run --silent check:extras -- examples/extras/default.json --report
npm run --silent check:consent -- examples/consent/after.json --report
```

Individual checks exit **0** for no match within scope, **1** for a suspected issue and **2** for gaps, unsupported inputs or errors. Follow only the fresh stderr path to `report.html` and its sibling `result.json`. Invalid input can leave no report.

Copy [the mug input](examples/fees/upfront.json) to `mine.json` in the root. Edit only `views.product.notices`. Run after each edit:

```sh
npm run --silent check:fees -- mine.json --report
```

- `[1250]` records ₹12.50 disclosed upfront (0).
- `[]` records an inspected empty region. The charge first appears at review (1).
- `null` means coverage is unknown. Disclosure timing is inconclusive (2).
- Show the fee earlier, recapture `[1250]` and rerun (0).

Map only synthetic, sanitized [receipt fields](docs/fees.md), [paired actions and totals](docs/extras.md) or [choice timings and signals](docs/consent.md). Exclude credentials and browser state.

[First-use checklist](docs/MAINTAINERS.md#first-time-trial) · [Linux containment, audit exits and packaging](docs/MAINTAINERS.md) · [Scope](docs/REQUIREMENTS.md) · [Notices](docs/NOTICES.md)
