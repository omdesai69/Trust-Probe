import { mkdtempSync, writeFileSync } from 'node:fs'
import { evaluate, checks, type Inputs } from '../Trust-Probe/src/workspace/decision.ts'
import { publish } from '../Trust-Probe/scripts/check-release.ts'
import { observe } from './observe.ts'
import { settingsFor, shop, type Case } from './shop.ts'

export function check(inputs: ReturnType<typeof observe>) {
  const folder = mkdtempSync('.trustprobe-release-inputs-')
  const args = ['../Trust-Probe/scripts/check-release.ts', '--report']
  const after: Inputs = {}
  for (const [kind, value] of Object.entries(inputs)) {
    const file = folder + '/' + kind + '.json'
    const input = JSON.stringify({ fixture: 'STUDIO_V1', ...value })
    if (!checks.includes(kind as keyof Inputs)) throw Error('Unknown input')
    after[kind as keyof Inputs] = input
    writeFileSync(file, input, { flag: 'wx', mode: 0o600 })
    args.push('--' + kind, file)
  }
  console.error('Synthetic replay: node ' + args.join(' '))
  return publish(evaluate({before:{},after},checks,false,false,'In-memory simulation · Separate shop'), true)
}

if (import.meta.main) {
  try {
    if (process.argv.length > 3) throw Error()
    const name = (process.argv[2] ?? 'current') as Case
    process.exitCode = check(observe(shop(settingsFor(name))))
  } catch {
    console.error('Simulation failed. Use node gate.ts [regression|current|gap] in the staged shop. Check directory permissions.')
    process.exitCode = 2
  }
}
