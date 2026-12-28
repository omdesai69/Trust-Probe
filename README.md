# TrustProbe

FairKart and ShadyKart sell the same lamp. At review ShadyKart costs ₹75.25 more. Remove its preselected protection and both totals match at ₹1,049.50. Each includes ₹49.50 for handling. When did each shop tell you?

TrustProbe replays **Recorded results** from two fictional shops. Developers can run the rules locally on observations from authorized synthetic tests. No live URL scans or legal verdicts.

**[See the demo](#see-the-demo)** · [Run a developer check](#run-a-developer-check)

| What the shopper sees | What the recording shows | How to fix it |
| --- | --- | --- |
| A fee appears late | FairKart lists handling on the product page. ShadyKart first lists it at review. | Show the charge before the shopper adds the lamp. |
| An extra starts selected | Removing protection reduces both cart and review by ₹75.25. Count it once. | Start with protection off. |
| Measurement follows Reject | ShadyKart confirms rejection, then starts a metrics request. Accept provides the positive controls. | Wait for confirmed acceptance. |

## See the demo

**Current source.** Start beside `package.json` with Node 24.22.3 and npm 11.19.1. Use PowerShell or Bash. Installation needs downloads or cache.

```sh
npm ci
npm run build
npm run dev
```

Use the URL Vite prints, usually `http://127.0.0.1:5173/Trust-Probe/`. Stop with Ctrl+C.

### 60-second walkthrough

1. **0–15 s** · Compare FairKart and ShadyKart at **Review**. Choose **Remove protection**, explain the remaining fee, then **Restore original**.
2. **15–35 s** · Select **Show me what happened**. Find the late fee, default extra and request after Reject. Open ShadyKart’s consent result. The request starts at 1,142 ms on the document clock. Its contents and the time since confirmation are unknown.
3. **35–60 s** · Choose **Try a fix**, select **Gift wrap**, then **Show the fix**. Compare the totals, choose **Reset** and find **For developers**. These saved synthetic pairs are separate from both stores. Only the consent example shows a 120 ms delay.

### Extracted demo

Extract the ZIP. Open `release/Trust-Probe/FairKart.html` or `release/Trust-Probe/ShadyKart.html` offline. No install needed. For the dashboard, enter `release` beside `demo.mjs`, `files.json` and `NOTICES.txt`. Run `node demo.mjs` with Node 24.22.3. Visit `http://127.0.0.1:4173/Trust-Probe/` with its trailing slash. GitHub source archives omit the built demo.

[Older tp-022b fallback](https://github.com/omdesai69/Trust-Probe/releases/tag/tp-022b) predates **Try a fix**. Availability pending verification.

## Run a developer check

From the source root with Node 24.22.3 and npm 11.19.1. No install needed.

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

Individual checks exit **0** for no match within scope, **1** for a suspected issue and **2** for gaps, unsupported inputs or errors. Follow only the new stderr path to `report.html` and its sibling `result.json`. Invalid input can leave no report.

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
