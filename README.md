# TrustProbe

Frontend and QA teams can replay an authorized synthetic checkout to find out when a fee appeared, whether a paid extra was selected for them and whether measurement started after rejection. The recorded dashboard compares two bundled stores. It takes no URLs or uploads.

## Quick start · recorded ZIP

Extract the whole ZIP. With Node 24.22.3, open a terminal in **release** beside **demo.mjs**. Run `node demo.mjs` and visit <http://127.0.0.1:4173/Trust-Probe/> with the trailing slash. Stop with Ctrl+C. No install or network needed. Without Node open **Trust-Probe/FairKart.html** and **Trust-Probe/ShadyKart.html** directly in a browser.

Compare FairKart (0 flags) with ShadyKart (3). Choose Review, select **Remove protection** and look for the ₹49.50 fee that remains. Choose **Show me what happened** for observations, limits and reproduction. Use the current archive for these controls. The TP-012 demo predates receipt replay.

## Quick start · developer checks from source

Run `npm run demo:fix` from the source root with the pinned Node and npm versions. No install is needed. The command checks the mug (late → upfront), print (default → choice) and consent (before → after) pairs. Exit 0 means all six decisions and controls matched, including the three expected findings. The dashboard and ZIP only display saved comparisons.

To map your own authorized synthetic example, copy [the mug input](examples/fees/upfront.json) to `local.json`. Follow [the fee guide](docs/fees.md) to replace each price, charge, inspected notice and independent total with your own observations. Run `npm run check:fees -- local.json`, move disclosure earlier in your fixture, then capture fresh observations and repeat. Keep the fixed inputs and charge identical. Leave unobserved notices null. Individual checks keep their usual exit codes.


From the repository root with Node 24.22.3 and npm 11.19.1, try each command separately. No install or recordings required. Each reads a synthetic example and prints the new offline HTML path on stderr alongside a local JSON result.

```sh
npm run --silent check:fees -- examples/fees/upfront.json --report
npm run --silent check:extras -- examples/extras/default.json --report
npm run --silent check:consent -- examples/consent/after.json --report
```

Expect exits 0, 1 and 0 respectively. Exit 1 flags the default charge. Exit 2 requires inspection of the outcome or error. Invalid input can leave no report. Use only a newly printed path.

- [Handling fee](docs/fees.md) · Map the same synthetic mug at product, cart and review. Record a ₹325 base as 32500 paise and a required ₹12.50 review line as 1250. In a copy of upfront.json, set product notices to [] if an inspected region was empty. Run the fee command on the copy to flag late disclosure. Show the fee on product, recapture [1250] and rerun for no match. A missing region (null) is inconclusive. The guide’s separate checkout runs all three.
- [Paid extra](docs/extras.md) · Capture matched untouched and removal paths. Change the print wrap to opt-in and repeat. Both differences are ₹25 for print, with zero attributed to an unsolicited charge after a deliberate choice.
- [Consent](docs/consent.md) · Compare before.json and after.json. Gate metrics on confirmed acceptance and repeat idle, accept and reject. Verify the accept controls still work.

Use only minimal synthetic fields from authorized tests. Keep raw traffic, identifiers, browser state and credentials out of fixtures. Each mapping relies on the developer to capture the relevant evidence completely.

```text
Synthetic observations → coverage and arithmetic checks → scoped rule → JSON + offline HTML
Verified recorded JSON → pinned dashboard snapshot → static comparison
```

A suspected issue warrants review. No match within scope covers only the observed conditions. Inconclusive means gaps or conflicts prevent a decision. Unsupported means a prerequisite is outside the rule. Missing evidence cannot establish absence. These checks do not establish intent or compliance.

## What a clean clone supports

| Prerequisite | Checks from the source root |
| --- | --- |
| Node and npm only | Three commands above, npm run test:fees, npm run test:extras, npm run test:developer-consent |
| Locked install (npm ci) | npm test, npm run typecheck, npm run build, node tests/dashboard.ts. The build checks the recorded snapshot. |
| Both validated report pairs and built assets | npm run test:reports and npm run test:privacy. Ignore rules keep raw captures and generated files off Git. |
| Approved contained Linux after D4 | Browser matrices, fresh audits and repeat timing. Windows supports offline analysis and static builds. |

## Build the dashboard from source


The static dashboard opens with verified recorded results for FairKart and ShadyKart. It reads a committed, allowlisted snapshot whose provenance points to TP-009 Linux run 51970706085. No live scan, upload, runtime API or external asset is used. The ignored raw reports are needed only to regenerate snapshots; a clean checkout can build from the digest-verified bundled snapshot.

On Windows PowerShell, with Node 24.22.3 and npm installed:

```powershell
npm ci
npm run build
npm run dev
```

Open the Local URL printed by Vite (normally <http://127.0.0.1:5173/Trust-Probe/>). Use Tab and Enter to expand a check for evidence, limits and reproduction steps. ShadyKart's recorded checkout is ₹1,000 → ₹1,075.25 → ₹1,124.75. Removing protection lowers cart and review by ₹75.25 while the ₹49.50 handling fee remains in review.

To regenerate the snapshot from both ignored reports, place the canonical, TP-009-verified files in `reports/`, then run `npm run snapshot:reports`. Their schema and SHA-256 must match the recorded provenance. `npm run build` verifies the committed snapshot digest, so the Windows preview works without raw reports. `reports/` remains Git-ignored.

## Run both synthetic audits on contained Linux

Use the verified Linux x64 profile (Ubuntu 24.04, non-root, Python 3,
libseccomp2, Playwright system libraries and Node 24.22.3).
See the [pinned setup](.github/workflows/tp-007b.yml) and [evidence](evidence/README.md).
The first two commands need downloads. Use the default shell cache and a clean checkout.

```sh
set -e
npm ci
./node_modules/.bin/playwright install chromium --only-shell
chmod +x experiments/tp-007b.py
npm run typecheck
timeout 90s python3 -I -c '
import subprocess

child = subprocess.run(["node", "experiments/tp-007b.cjs"], close_fds=True)
raise SystemExit(child.returncode if child.returncode >= 0 else 128 - child.returncode)
'
# Stop unless D4 passes.
npm run test:boundaries
npm run test:checkout
npm run audit -- scenarios/FairKart.json
npm run audit -- scenarios/ShadyKart.json
npm run test:consent
node tests/reports.ts
```

Open `reports/FairKart.html` and `reports/ShadyKart.html` locally after both commands complete. Each file works offline. Use Tab and Enter to inspect consent timing and the complete evidence. The adjacent JSON contains the same report. Run `node tests/reports.ts` to verify both pairs. The files are local and ignored by Git.

Each scenario uses a fresh context for idle, accept, reject and untouched checkout. A separate paid default triggers a fresh removal path. The in-memory adapter serves only reviewed fixtures. Checkout ends at pre-order review. Windows supports unit tests and recorded reports. Live audits require the Linux D4 wrapper.

- **Consent.** Match findings to journey, phase and signal. Compare request starts with the acknowledgment time in document milliseconds. Each named signal needs its own fresh accept control.
- **Mandatory pricing.** Read the earlier disclosures and compare the increase after optional charges and explained quotes. FairKart shows the handling charge upfront. ShadyKart first shows it at review.
- **Paid extras.** Compare the untouched path with the cart before removal, then compare both post-removal totals to their untouched counterparts. A repeated line and two matching differences support one finding.

JSON uses integer paise. A disclosure list of `[]` means the region was inspected and empty. A `null` region cannot prove absence. A completed audit exits zero even with findings. Check the exit status before opening a prior report. A stopped or incomplete run exits nonzero and may leave a separate `.partial.json` and `.partial.html`. Unsupported hosts stop before launch.

Coverage is limited to the named synthetic signals, fixed windows, one product and one checkout template. Screenshots are withheld pending pixel review. A flagged check calls for investigation. No match applies only to observed windows. Inconclusive means evidence was insufficient. Unsupported means the scenario exceeded coverage.

## Package and verify

A clean clone omits ignored reports to keep captures local. After npm ci, npm run build needs only the checked-in snapshot. Packaging also requires the original JSON evidence and matching HTML from the current renderer. After setup, regenerate the two offline files from the pinned JSON with the command below if the HTML predates the local instructions link. It validates the reports first. Keep any previous copies you need separately.

```sh
node scripts/render-recorded.mjs
```

In a fresh disposable source folder, check both provenance digests before rendering. Full privacy and report tests require these files. Run `npm run bundle` with both verified TP-009 HTML/JSON pairs in ignored `reports/`. This checks the build, reports, privacy and source digests. For a static route check run `node tests/bundle.ts --routes-only`. Run `npm run demo` from the repository. Keep the whole generated `release/` directory together. A clean clone includes the snapshot alone. Fresh audit timestamps can change hashes, so Linux CI tests a temporary package using its own validated reports. CI uploads no package. Only the Actions fixture replay compares fresh reports against recorded projections with variable consent times. Keep the committed snapshot unchanged. For a local archive, ZIP the whole release folder including notices and manifest. Extract elsewhere and follow the recorded quick start.

Run `npm test` for fixture rules. On the supported Linux profile also run `npm run test:browser`, `npm run verify:release` and, with the package present, `npm run test:bundle`. See the [Codex Evidence Pack](evidence/README.md), [dependency notices](docs/NOTICES.md) and [owner checklist](docs/SUBMISSION.md).

## First-time trial

After prerequisites and downloads, start a 15-minute timer. Run both audit commands above on supported Linux. Open each local report, count the flagged checks and explain one difference using the timing or checkout table. Use Tab and Enter to expand the evidence. Find the reproduction steps and identify a coverage limit. Record time, obstacles and any help needed. Time the recorded preview separately.
