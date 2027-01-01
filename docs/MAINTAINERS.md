# TrustProbe maintainer guide

[Live demo and offline setup](../README.md) · [Developer commands](DEVELOPERS.md) · [Release verification](SUBMISSION.md#release-verification)

Commands below assume a source checkout unless a release folder is specified. Keep existing reports and release directory separate from temporary builds.

## Developer verification

The six source comparisons and the three individual commands need no dependency installation. For expected findings, run commands separately and inspect `$LASTEXITCODE` in PowerShell or `$?` in Bash immediately. Do not let exit 1 prevent checking the next deliberate case.

Run `npm run demo:fix` before installing dependencies. It reads the six saved inputs through the public Node modules. The recorded dashboard imports only allowlisted comparison fields from `src/data/fixes.json`. Verify the expected values with `node --test tests/fix-pairs.ts`. If an approved example changes, review the input and independent expectations, run `node scripts/demo-fix.mjs --write` and review the projection diff. A build refuses a stale comparison. This file is independent of the recorded snapshot.

## What a clean clone supports

| Prerequisite | Checks from the source root |
| --- | --- |
| Node and npm only | The [three README checks](../README.md#run-a-developer-check), npm run demo:fix, npm run test:fees, npm run test:extras, npm run test:developer-consent, node tests/developer.ts, node tests/fee-report.ts, node tests/fee-readiness.ts |
| Locked install (npm ci) | npm test, npm run typecheck, npm run build, node tests/dashboard.ts. The build checks the recorded snapshot. |
| Both validated report pairs and built assets | npm run test:reports and npm run test:privacy. Ignore rules keep raw captures and generated files off Git. |
| Approved contained Linux after D4 | Browser matrices, fresh audits and repeat timing. Windows supports offline analysis and static builds. |

## Build the dashboard from source

The static dashboard opens with verified recorded results for FairKart and ShadyKart. It reads a committed, allowlisted snapshot whose provenance points to TP-009 Linux run 51970706085. No live scan, upload, runtime API or external asset is used. A clean checkout can build from the digest-verified bundled snapshot. Regenerating snapshots, reconstructing both reports and comparing their embedded evidence in the bundle test require the matching report inputs.

For local editing, use PowerShell or Bash with Node 24.22.3 and npm 11.19.1. For release verification use the [built preview](DEVELOPERS.md#see-the-demo).

```powershell
npm ci --ignore-scripts --no-audit --no-fund
npm run build
npm run dev
```

Open the Local URL printed by Vite (normally <http://127.0.0.1:5173/Trust-Probe/>). Use Tab and Enter to expand a check for evidence, limits and reproduction steps. ShadyKart's recorded checkout is ₹1,000 → ₹1,075.25 → ₹1,124.75. Removing protection lowers cart and review by ₹75.25 while the ₹49.50 handling fee remains in review.

To regenerate the snapshot from both ignored reports, place the canonical, TP-009-verified files in `reports/`, then run `npm run snapshot:reports`. Their schema and SHA-256 must match the recorded provenance. `npm run build` verifies the committed snapshot digest, so the Windows preview works without raw reports. `reports/` remains Git-ignored.

## Verify the local workspace

Run `node --test tests/workspace.ts tests/replay.ts` for public checker parity, input rejection, pricing, comparison guards and CLI regressions. Use `npm run typecheck`, `npm test`, the developer suites above and the build. The workspace shares the v1 decisions and accepts a bounded subset of their serialized inputs. The Node entry points retain runtime object protections.

For production preview use `npm exec --offline -- vite preview --host 127.0.0.1 --port 4173 --strictPort` after building. The workspace production document blocks network connections. The Vite development server uses hot reload and is for editing. Do not expose either server to the network.

After packaging in a **fresh disposable copy**, run `node tests/workspace-static.ts` with the pinned installed Chromium. It fulfills only the package manifest in isolated offline contexts, tests seven widths and never launches a live checkout. Keep generated releases separate. Packaging does not remove older assets from pre-existing release directories. Only the ten manifest files are served.

The [executed release sequence](SUBMISSION.md#release-verification) on `build/tp-043-final-experience` checked the packaged workspace and input downloads after the fresh audits. Local rehearsal and Linux containment are separate checks.

## Run both synthetic audits on contained Linux

Use only the authorized synthetic scenarios on a separately approved host. The launcher must enforce containment on every run. Stop at any failed prerequisite. The [release verification record](SUBMISSION.md#release-verification) covers developer integrations and release checks under the same boundary.

Use the verified Linux x64 profile (Ubuntu 24.04, non-root, Python 3,
libseccomp2, Playwright system libraries and Node 24.22.3).
See the [pinned setup](../.github/workflows/tp-007b.yml) and [evidence](../evidence/README.md).
The first two commands need downloads. Use the default shell cache and a clean checkout.

```sh
set -e
npm ci --ignore-scripts --no-audit --no-fund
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
npm run test:consent
npm run audit -- scenarios/FairKart.json
npm run audit -- scenarios/ShadyKart.json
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

[Local instructions](../public/instructions.html) ship in the ZIP. In the source checkout, `npm run demo` requires a completed bundle. In the extracted archive, run `node release/demo.mjs` from the extracted root.

### Check the inputs first

The local packager needs both original JSON files listed by the recorded snapshot. In the source root, before writing any generated files, run this digest check in either shell:

```sh
node --input-type=module -e "import {readFileSync as read} from 'node:fs'; import {createHash} from 'node:crypto'; import assert from 'node:assert/strict'; for (const s of JSON.parse(read('src/data/recorded.json')).stores) { const sum = createHash('sha256').update(read('reports/'+s.id+'.json')).digest('hex'); assert.equal(sum,s.provenance.digest); console.log(s.id,sum) }"
```

Stop if either file is missing or differs. In the disposable copy only, render offline HTML after verification. Never overwrite owner originals. The local preview build and snapshot check work even if packaging is blocked.

### Assemble the archive

With a locked install in that disposable checkout, keep the two verified JSON files in ignored `reports/`. Reconstruct their offline HTML through the current renderer.

```sh
node scripts/render-recorded.mjs
```

Run `npm run bundle` for the example check, snapshot guard, static build, report parity, privacy checks and packaging. Run `node tests/bundle.ts --routes-only` to test the exact allowlist locally. Leave the entire generated `release/` tree together. The [extracted demo](../README.md#extracted-demo) needs no owner files.

A fresh audit changes timestamps. Only the established CI fixture replay compares new reports with the recorded projection while allowing timing variation. CI uploads no release files. Replaying a fixture cannot prove which bytes are in a local ZIP.

Run `npm test` for fixture rules. On the supported Linux profile also run `npm run test:browser`, `npm run verify:release` and, with the package present, `npm run test:bundle`. See the [historical engineering index](../evidence/README.md), [dependency notices](NOTICES.md) and [review checklist](SUBMISSION.md).

### Archive inspection

For tp-045, the ZIP also contains START.md, SHA256.txt, the separate shop and a small source subset for replay. The following allowlist applies to the static site. Keep release/NOTICES.txt with the distributed assets.

Inspect `files.json`, `NOTICES.txt`, `demo.mjs` and the allowlisted site files. Check that the dashboard, guide anchors, two recorded HTML reports and asset requests work offline. Keep source inputs, raw JSON, reports directories and credentials outside the served site. Hash the ZIP and verify every file after extraction before owner review.

## First-time trial

Give a new reviewer the [one-minute path](../README.md#60-second-walkthrough) and no coaching. Record actual time, first obstacle and assistance separately for source, ZIP and source checks. Use no AI hints.

- [ ] Identify the two stores and all three differences. Explain the handling disclosure and the protection charge separately.
- [ ] Remove the option, read both totals, restore it and explain why the verdict stays recorded.
- [ ] Open the consent evidence. Which control detects a failed measurement setup? What timing is unavailable?
- [ ] Compare a fix, reverse it, reset and find the local checker and mapping guide.
- [ ] Follow a developer example and open only its new report. Record the status and follow-up action.
- [ ] Check narrow reflow, keyboard focus and offline navigation. Note any reading or screen-reader barriers. A scripted run does not complete this human checklist.

### Separate contained audit trial

After prerequisites and downloads, start a 15-minute timer. Run both audit commands above on supported Linux. Open each local report, count the flagged checks and explain one difference using the timing or checkout table. Use Tab and Enter to expand the evidence. Find the reproduction steps and identify a coverage limit. Record time, obstacles and any help needed. Time the recorded preview separately.
