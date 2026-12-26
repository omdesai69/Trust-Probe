# Trust-Probe
Open-source behavioral privacy and dark pattern auditing tool

## TP-010 quick start · Recorded dashboard

The static dashboard opens with verified recorded results for FairKart and ShadyKart. It reads a committed, allowlisted snapshot whose provenance points to TP-009 Linux run 51970706085. No live scan, upload, runtime API or external asset is used. The ignored raw reports are needed only to regenerate snapshots; a clean checkout can build from the digest-verified bundled snapshot.

On Windows PowerShell, with Node 24.22.3 and npm installed:

```powershell
npm ci
npm run build
npm run dev
```

Open <http://127.0.0.1:5173/>. The static instructions are also available at `/instructions.html`. The dashboard shows all three checks side by side and expands each check for evidence, reasoning, limits and reproduction steps. ShadyKart's recorded checkout is ₹1,000 → ₹1,075.25 → ₹1,124.75; removing protection lowers cart and review by ₹75.25 while the ₹49.50 handling fee remains in review.

To regenerate the snapshot from both ignored reports, place the canonical, TP-009-verified files in `reports/`, then run `npm run snapshot:reports`. Their schema and SHA-256 must match the recorded provenance. `npm run build` verifies the committed snapshot digest, so the Windows preview works without raw reports. `reports/` remains Git-ignored.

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
