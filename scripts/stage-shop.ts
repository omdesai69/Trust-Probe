import { copyFileSync, mkdirSync } from 'node:fs'
import { join, dirname } from 'node:path'

// Keep the sibling rehearsal and the offline owner kit on the same file list.
export function stageShop(root: string) {
  function copy(file: string, target: string) {
    const destination = join(root, target)
    mkdirSync(dirname(destination), { recursive: true })
    copyFileSync(file, destination)
  }
  for (const name of ['README.md','package.json','gate.ts','shop.ts','observe.ts']) {
    copy('examples/shop/' + name, 'shop/' + name)
  }
  const files = [
    'LICENSE','package.json','scripts/check-release.ts','examples/release.ts',
    'examples/fees/pottery.ts','examples/consent/layouts.ts','fees.ts','extras.ts','consent.ts',
    'src/fee-rule.ts','src/extra-rule.ts','src/consent-rule.ts','src/consent.ts','src/windows.ts',
    'src/basket.ts','src/ledger.ts','src/observe.ts','src/scenario.ts','src/extras.ts','src/fees.ts',
    'src/workspace/analysis.ts','src/workspace/decision.ts','src/workspace/report.ts','src/workspace/scenarios.ts'
  ]
  for (const file of files) copy(file, 'Trust-Probe/' + file)
}
