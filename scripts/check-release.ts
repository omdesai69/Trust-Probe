import { closeSync, fstatSync, lstatSync, mkdtempSync, openSync, readSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import type { Kind } from '../src/workspace/analysis.ts'
import { checks, evaluate, example, examples, html, human, type Example, type Versions } from '../src/workspace/decision.ts'

function load(path: string, used: Set<string>) {
  try {
    if (path.length > 240 || !/^[\w. /\\-]+\.json$/i.test(path) || /^[\\/]/.test(path)) return ''
    // Restrict to ordinary local descendants. Never follow a fixture link.
    const parts = path.split(/[\\/]/)
    let here = '.'
    for (const part of parts) {
      if (part === '..' || !part) return ''
      here = resolve(here,part)
      if (lstatSync(here).isSymbolicLink()) return ''
    }
    if (!lstatSync(here).isFile()) return ''
    const fd = openSync(here, 'r')
    try {
      const info = fstatSync(fd, { bigint: true })
      const key = info.dev + ':' + info.ino
      if (!info.isFile() || info.size > 8192n || used.has(key)) return ''
      used.add(key)
      const bytes = Buffer.alloc(8193)
      const size = readSync(fd, bytes)
      if (BigInt(size) !== info.size || fstatSync(fd,{bigint:true}).size !== info.size) return ''
      return new TextDecoder('utf-8',{ fatal:true, ignoreBOM:true }).decode(bytes.subarray(0,size))
    } finally { closeSync(fd) }
  } catch { return '' }
}

const usage = 'Use --example A, B or C, or one relative .json per rule (--fees, --extras, --consent). Use --only fees for a subset. Pair --before-fees etc. with --confirm. Do not repeat flags.'
function main(args: string[]) {
  let selected = checks
  let paired = false, confirmed = false, simulate: Example | undefined
  const files: Versions = { before: {}, after: {} }
  const flags = new Set<string>()
  if (args.length > 19) throw Error()
  for (let i = 0; i < args.length; i++) {
    const flag = args[i]
    if (flags.has(flag)) throw Error()
    flags.add(flag)
    if (flag === '--confirm') { confirmed = true; continue }
    if (flag === '--compare') { paired = true; continue }
    if (flag === '--report') continue
    const value = args[++i]
    if (!value || value.startsWith('--')) throw Error()
    if (flag === '--example') {
      if (!Object.hasOwn(examples,value)) throw Error()
      simulate = value as Example
    } else if (flag === '--only') {
      const list = value.split(',') as Kind[]
      if (!list.every(k => checks.includes(k)) || new Set(list).size !== list.length) throw Error()
      selected = checks.filter(k => list.includes(k))
    } else {
      const before = flag.startsWith('--before-')
      const rule = checks.find(k => flag === (before ? '--before-' : '--') + k)
      if (!rule) throw Error()
      files[before ? 'before' : 'after'][rule] = value
      if (before) paired = true
    }
  }
  if (confirmed && !paired) throw Error()
  const inputs: Versions = { before: {}, after: {} }
  const used = new Set<string>()
  for (const side of ['after','before'] as const) {
    for (const k of checks) {
      const path = files[side][k]
      if (!path) continue
      if (simulate || !selected.includes(k)) throw Error()
      inputs[side][k] = load(path,used)
    }
  }
  if (simulate && paired) throw Error()
  return simulate ? evaluate(example(simulate),selected,true,true,'Generated update ' + simulate) :
    evaluate(inputs, selected, paired, confirmed)
}

export function publish(decision: ReturnType<typeof evaluate>, report: boolean) {
  if (report) {
    try {
      const file = mkdtempSync('.trustprobe-release-') + '/report.html'
      writeFileSync(file,html(decision),{flag:'wx',mode:0o600})
      console.error('Open ' + file)
    } catch {
      console.error('Report unavailable. Discard any incomplete file.')
      decision = { ...decision, exit: 2, conclusion: 'Report writing failed',
        headline: 'Report writing failed · ' + decision.headline }
    }
  }
  console.error(human(decision))
  console.log(JSON.stringify(decision))
  return decision.exit
}

if (import.meta.main) {
  const args = process.argv.slice(2)
  let decision
  try { decision = main(args) }
  catch {
    console.error(usage)
    decision = evaluate({before:{},after:{}},checks,false,false,'Invalid invocation',true)
  }
  process.exitCode = publish(decision,args.includes('--report'))
}
