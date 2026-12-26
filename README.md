# Trust-Probe
Open-source behavioral privacy and dark pattern auditing tool

## Consent build · TP-007 and TP-008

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
npm run audit -- scenarios/FairKart.json
npm run audit -- scenarios/ShadyKart.json
npm run test:consent
node tests/reports.ts
```

Each audit reads one approved bundle and compares idle, accept and reject in
fresh contexts. The in-memory fixture supplies every response. Browser launch
requires the D4 wrapper on each invocation. Windows supports static and unit
checks only. The earlier poc scripts are historical experiments outside this flow.

Open `reports/<scenario-id>.json` and read `checks.consent`. Match the finding's
journey, phase and signal to the timed facts and observations. Request starts
use document time. Storage evidence records presence only. Each post-accept
control must independently show fresh activity for a fully covered comparison.
A completed finding exits zero. A stopped or incomplete run exits nonzero and
may leave a separate `.partial.json`. Check the command status before using
an existing file. Invalid inputs and unsupported hosts stop before launch.

Coverage is limited to the reviewed pages, named signals and fixed windows.
The report withholds screenshots. Owner review is required before TP-009.
