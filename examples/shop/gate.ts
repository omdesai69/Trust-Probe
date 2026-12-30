import { mkdtempSync, writeFileSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import { observe } from './observe.ts'
import { candidate, shop } from './shop.ts'

export function check(inputs: ReturnType<typeof observe>) {
  const folder = mkdtempSync('.trustprobe-release-inputs-')
  const args = ['../Trust-Probe/scripts/check-release.ts', '--report']
  for (const [kind, value] of Object.entries(inputs)) {
    const file = folder + '/' + kind + '.json'
    writeFileSync(file, JSON.stringify({ fixture: 'STUDIO_V1', ...value }), { flag: 'wx', mode: 0o600 })
    args.push('--' + kind, file)
  }
  console.error('Synthetic replay: node ' + args.join(' '))
  const run = spawnSync(process.execPath, args, { stdio: 'inherit' })
  return run.status === 0 || run.status === 1 ? run.status : 2
}

if (import.meta.main) {
  try {
    if (process.argv.length > 3) throw Error()
    const settings = { ...candidate }
    switch (process.argv[2]) {
      case undefined: break
      case 'regression':
        settings.upfront = false
        settings.ribbon = true
        settings.countDeclines = true
        break
      case 'gap':
        settings.countAllows = false
        break
      default: throw Error()
    }
    process.exitCode = check(observe(shop(settings)))
  } catch {
    console.error('Capture failed. Check the local mapping and output directory.')
    process.exitCode = 2
  }
}
