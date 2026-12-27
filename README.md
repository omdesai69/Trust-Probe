# Trust-Probe
Open-source behavioral privacy and dark pattern auditing tool

## [Check synthetic consent offline](docs/consent.md)

Run `npm run --silent check:consent -- examples/consent/after.json --report` to inspect three journeys and their acceptance controls.

## [Use TrustProbe with your own checkout test](docs/fees.md)

Check for a paid option added without an observed choice. [Run the paid-extra example and verify the fix](docs/extras.md) with two fresh synthetic journeys. Try `npm run --silent check:extras -- examples/extras/default.json --report` from the source root.

Save your result with `npm run --silent check:fees -- examples/fees/upfront.json --report`. Open the new local HTML file printed by the command. [Generate and compare offline reports](docs/fees.md#save-your-fee-check).

Check when a mandatory handling fee appears using sanitized developer-supplied evidence. Run `npm run check:fees -- examples/fees/upfront.json` from the source checkout.

Run `node tests/developer.ts` with Node 24.22.3 to try two offline checkouts. It runs a separate consumer in a temporary folder. The [quick start](docs/fees.md#try-a-separate-checkout-offline) shows how to map your own Playwright fields.

## Try the recorded demo

With Node 24.22.3, run `node demo.mjs` inside the extracted `release` directory. Open <http://127.0.0.1:4173/Trust-Probe/>. Stop with Ctrl+C. For offline use, open `Trust-Probe/FairKart.html` and `Trust-Probe/ShadyKart.html` directly. The dashboard needs the local server. Both HTML reports work without Node.

The demo accepts a query such as `?utm_source=chatgpt.com` on the recorded URL. It ignores query values and serves only the exact packaged paths. Keep the trailing slash. If the preview shows 404 on a tracked link, stop the older preview with Ctrl+C and start the updated server from the new folder. If the port is occupied, check which preview is running before restarting it.

## Build the dashboard from source

In the TP-014 source preview, use Product, Cart and Review to compare receipts. Remove protection replays a second recording at cart and review. Restore original returns to the first path. Choose any outcome under Evidence to open its observations and steps. For developers explains the separate offline check. The TP-012 archive predates these controls.

The static dashboard opens with verified recorded results for FairKart and ShadyKart. It reads a committed, allowlisted snapshot whose provenance points to TP-009 Linux run 51970706085. No live scan, upload, runtime API or external asset is used. The ignored raw reports are needed only to regenerate snapshots; a clean checkout can build from the digest-verified bundled snapshot.

On Windows PowerShell, with Node 24.22.3 and npm installed:

```powershell
npm ci
npm run build
npm run dev
```

Open <http://127.0.0.1:5173/Trust-Probe/>. Use Tab and Enter to expand a check for evidence, limits and reproduction steps. ShadyKart's recorded checkout is ₹1,000 → ₹1,075.25 → ₹1,124.75. Removing protection lowers cart and review by ₹75.25 while the ₹49.50 handling fee remains in review.

To regenerate the snapshot from both ignored reports, place the canonical, TP-009-verified files in `reports/`, then run `npm run snapshot:reports`. Their schema and SHA-256 must match the recorded provenance. `npm run build` verifies the committed snapshot digest, so the Windows preview works without raw reports. `reports/` remains Git-ignored.

## Run both synthetic audits on contained Linux

Use the verified Linux x64 profile (Ubuntu 24.04, non-root, Python 3,
libseccomp2, Playwright system libraries and Node 24.22.3).
See the [pinned setup](.github/workflows/tp-007b.yml) and [evidence](evidence/README.md).
The first two commands need downloads. Use the default shell cache and a clean checkout.

```sh
npm ci
./node_modules/.bin/playwright install chromium --only-shell
chmod +x experiments/tp-007b.py
npm run typecheck
npm run test:boundaries
npm run test:checkout
npm run audit -- scenarios/FairKart.json
npm run audit -- scenarios/ShadyKart.json
npm run test:consent
node tests/reports.ts
```

Open [FairKart](reports/FairKart.html) and [ShadyKart](reports/ShadyKart.html) locally after both commands complete. Each file works offline. Use Tab and Enter to inspect consent timing and the complete evidence. The adjacent JSON contains the same report. Run `node tests/reports.ts` to verify both pairs. The files are local and ignored by Git.

Each scenario uses a fresh context for idle, accept, reject and untouched checkout. A separate paid default triggers a fresh removal path. The in-memory adapter serves only reviewed fixtures. Checkout ends at pre-order review. Windows supports unit tests and recorded reports. Live audits require the Linux D4 wrapper.

- **Consent.** Match findings to journey, phase and signal. Compare request starts with the acknowledgment time in document milliseconds. Each named signal needs its own fresh accept control.
- **Mandatory pricing.** Read the earlier disclosures and compare the increase after optional charges and explained quotes. FairKart shows the handling charge upfront. ShadyKart first shows it at review.
- **Paid extras.** Compare the untouched path with the cart before removal, then compare both post-removal totals to their untouched counterparts. A repeated line and two matching differences support one finding.

JSON uses integer paise. A disclosure list of `[]` means the region was inspected and empty. A `null` region cannot prove absence. A completed audit exits zero even with findings. Check the exit status before opening a prior report. A stopped or incomplete run exits nonzero and may leave a separate `.partial.json` and `.partial.html`. Unsupported hosts stop before launch.

Coverage is limited to the named synthetic signals, fixed windows, one product and one checkout template. Screenshots are withheld pending pixel review. A flagged check calls for investigation. No match applies only to observed windows. Inconclusive means evidence was insufficient. Unsupported means the scenario exceeded coverage.

## Package and verify

The recorded dashboard build needs only the checked-in snapshot. Packaging also requires the original JSON evidence and matching HTML from the current renderer. After setup, regenerate the two offline files from the pinned JSON with the command below if the HTML predates the local instructions link. It validates the reports first. Keep any previous copies you need separately.

```sh
node scripts/render-recorded.mjs
```

Run `npm run bundle` with both verified TP-009 HTML/JSON pairs in ignored `reports/`. This checks the build, reports, privacy and source digests. Run `npm run demo` from the repository. Keep the whole generated `release/` directory together. A clean clone includes the snapshot alone. Fresh audit timestamps can change hashes, so Linux CI tests a temporary package using its own validated reports. CI uploads no package.

Run `npm test` for fixture rules. On the supported Linux profile also run `npm run test:browser`, `npm run verify:release` and, with the package present, `npm run test:bundle`. See the [Codex Evidence Pack](evidence/README.md), [dependency notices](docs/NOTICES.md) and [owner checklist](docs/SUBMISSION.md).

## First-time trial

After prerequisites and downloads, start a 15-minute timer. Run both audit commands above on supported Linux. Open each local report, count the flagged checks and explain one difference using the timing or checkout table. Use Tab and Enter to expand the evidence. Find the reproduction steps and identify a coverage limit. Record time, obstacles and any help needed. Time the recorded preview separately.
