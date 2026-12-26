# Trust-Probe
Open-source behavioral privacy and dark pattern auditing tool

## TP-009 quick start · Consent and checkout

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

Coverage is limited to the named synthetic signals, fixed windows, one product and one checkout template. Screenshots are withheld pending pixel review. Owner review is required before TP-010.
