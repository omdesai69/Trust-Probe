import assert from 'node:assert/strict'
import { checkFees } from '../fees.ts'
import { checkExtras } from '../extras.ts'
import { checkConsent } from '../consent.ts'
import { test } from 'node:test'
import { spawnSync } from 'node:child_process'
import { mkdtempSync, writeFileSync, readFileSync, rmSync } from 'node:fs'
import { resolve, join } from 'node:path'
import { tmpdir } from 'node:os'
import { checks, evaluate, example, html, human, type Decision, type Versions } from '../src/workspace/decision.ts'

const gate = (pair: Versions, confirmed = true) => evaluate(pair,checks,true,confirmed)
const baseline = example('A')
const current = example('B')
const missing = example('C')

test('three literal update sequences and precedence', () => {
  const a = gate(baseline), b = gate(current), c = gate(missing)
  assert.deepEqual([a.exit,b.exit,c.exit],[1,0,2])
  assert.deepEqual(a.rows.map(r => r.status),['Resolved within scope','New issue','Still present'])
  assert.deepEqual(b.rows.map(r => r.status),Array(3).fill('Resolved within scope'))
  assert.equal(c.rows[2].status,'Incomplete evidence')
  assert.match(human(c),/Accept/)
  assert.match(html(c),/2\/3\./)
  assert.match(html(a),/120 ms since confirmation/)
  assert.match(html(a),/1410 ms · measurement request completed · started at 1370 ms/)
  assert.match(html(a),/₹25.00/)
  const mixed = gate({before: baseline.before,after:{...baseline.after,consent:missing.after.consent}})
  assert.equal(mixed.exit,2)
  assert(mixed.rows[1].issue)
  assert.equal(gate(current,false).exit,2)
  assert.equal(gate({before:current.before,after:current.before}).exit,1)
  const reversed = gate({before:current.after,after:current.before})
  assert(reversed.rows.every(r => r.status === 'New issue'))
})

test('coverage gaps cannot erase a confirmed signal or make the comparison pass', () => {
  const input = JSON.parse(baseline.after.consent!)
  input.traces.find((t: {journey:string}) => t.journey === 'reject').gap = true
  const value = gate({...current,after:{...current.after,consent:JSON.stringify(input)}})
  assert.equal(value.exit,2)
  assert(value.rows[2].issue)
  assert.equal(value.rows[2].complete,false)
  assert(!value.rows[2].evidence.length)
  const partial = evaluate(current,['fees'],true,true)
  assert.equal(partial.exit,0)
  assert.deepEqual(partial.rows.map(r => r.requested),[true,false,false])
  assert.match(partial.headline,/Limited run/)
  const fee = JSON.parse(current.after.fees!)
  fee.views.product.notices = null
  for (const charged of [true, false]) {
    if (!charged) {
      fee.views.review.handling = null
      fee.views.review.total = fee.views.review.base
    }
    const missing = evaluate({before:{},after:{fees:JSON.stringify(fee)}},['fees'],false,false)
    assert.equal(missing.exit,2)
    assert.equal(missing.rows[0].after.lines[1], 'First visible: unknown. First charged: ' + (charged ? 'review.' : 'absent.'))
  }
})

test('identity, scope, missing, invalid and sanitized output', () => {
  const fee = current.after.fees!.replaceAll('TEAPOT','PRIVATE-TOKEN')
  const extra = current.after.extras!.replaceAll('GIFT','OPTION-PRIVATE')
  const altered = gate({...current,after:{fees:fee,extras:extra}})
  assert.equal(altered.exit,2)
  assert.deepEqual(altered.rows.map(r => r.status),['Incompatible observations','Incompatible observations','Missing input'])
  const scope = JSON.parse(current.after.fees!)
  scope.quantity = 2
  const other = JSON.parse(current.after.consent!)
  other.support = 'frame'
  other.traces = []
  const out = gate({...current,after:{fees:JSON.stringify(scope),extras:'{}',consent:JSON.stringify(other)}})
  assert.deepEqual(out.rows.map(r => r.status),['Unsupported scope','Invalid input','Unsupported scope'])
  for (const value of [altered,out,gate(current)]) {
    assert.doesNotMatch(JSON.stringify(value)+human(value)+html(value),/PRIVATE|TEAPOT|GIFT|"traces"|"samples"|"views"|"starts"|<script/i)
  }
  for (const file of ['{',' '.repeat(8193),JSON.stringify(altered),current.after.extras!,
    '{"version":1,' + fee.slice(1),fee.replace('50000','50000.00')]) {
    assert.equal(evaluate({before:{},after:{fees:file}},['fees'],false,false).exit,2)
  }
})

test('all generated sides agree with individual Node adapters', () => {
  for (const pair of [baseline,current,missing]) {
    const decision = gate(pair)
    for (const side of ['before','after'] as const) {
      for (const row of decision.rows) {
        const check = { fees:checkFees, extras:checkExtras, consent:checkConsent }[row.kind]
        assert.equal(check(JSON.parse(pair[side][row.kind]!)).outcome,row[side].outcome)
      }
    }
  }
})

test('different consent journeys cannot be called the same continuing signal', () => {
  const traces = JSON.parse(current.after.consent!)
  const idle = traces.traces.find((t: {journey:string}) => t.journey === 'idle')
  idle.starts.push({signal:'metrics',at:500,end:1520})
  const candidate = { ...current.after, consent: JSON.stringify(traces) }
  const decision = gate({...current,after:candidate})
  assert.equal(decision.exit,1)
  assert.equal(decision.rows[2].status,'New issue')
  assert.match(decision.rows[2].evidence.join(' '),/New issue · idle/)
  assert.match(decision.rows[2].evidence.join(' '),/Resolved within scope · reject/)
  const incomplete = gate({before:missing.after,after:current.after})
  assert.equal(incomplete.exit,2)
  assert(!incomplete.rows[2].complete)
  assert.doesNotMatch(incomplete.rows[2].label,/Resolved/)
})

test('CLI exits, artifacts, bad files and path reuse', () => {
  const cwd = mkdtempSync(join(tmpdir(),'release-'))
  try {
    const dirs = new Set<string>()
    function run(code: number, ...args: string[]) {
      const proc = spawnSync(process.execPath,[resolve('scripts/check-release.ts'),...args,'--report'],{cwd,encoding:'utf8'})
      assert.equal(proc.status,code)
      assert.doesNotMatch(proc.stdout + proc.stderr,/PRIVATE|TEAPOT|GIFT|traces"|samples"/)
      const decision: Decision = JSON.parse(proc.stdout)
      assert.equal(decision.exit,code)
      const file = proc.stderr.match(/^Open (.+report\.html)$/m)?.[1]
      assert(file)
      assert(!dirs.has(file))
      dirs.add(file)
      assert.equal(readFileSync(join(cwd,file),'utf8'),html(decision))
      return decision
    }
    for (const [name,code] of [['A',1],['B',0],['C',2]] as const) run(code,'--example',name)
    writeFileSync(join(cwd,'fee.json'),current.after.fees!)
    writeFileSync(join(cwd,'before.json'),current.before.fees!)
    writeFileSync(join(cwd,'PRIVATE.json'),Buffer.from([255,254,253]))
    const args = ['--only','fees','--fees','fee.json']
    writeFileSync(join(cwd,'bom.json'),'\uFEFF' + current.after.fees!)
    assert.deepEqual(run(0,'--only','fees','--fees','bom.json'),run(0,...args))
    run(0,...args)
    run(2,'--fees','fee.json')
    run(2,...args,'--before-fees','before.json')
    run(0,...args,'--before-fees','before.json','--confirm')
    run(2,...args,'--before-fees','fee.json','--confirm')
    run(2,...args,'--fees','fee.json')
    run(2,'--fees','PRIVATE.json')
    run(2,'--fees','../PRIVATE.json')
    run(2,'--only','fees,fees')
    writeFileSync(join(cwd,'duplicate.json'),'{"version":1,' + current.after.fees!.slice(1))
    run(2,'--only','fees','--fees','duplicate.json')
    writeFileSync(join(cwd,'old.json'),JSON.stringify(run(0,...args)))
    run(2,'--only','fees','--fees','old.json')
    writeFileSync(join(cwd,'huge.json'),' '.repeat(8193))
    run(2,'--only','fees','--fees','huge.json')
    run(2,'--only','fees','--fees','before.json','--before-fees','absent.json','--confirm')
    const mixed = run(2,'--fees','before.json','--extras','PRIVATE.json')
    assert(mixed.rows[0].issue)
    assert.equal(mixed.rows[1].status,'Invalid input')
    assert.equal(mixed.rows[2].status,'Missing input')
  } finally { rmSync(cwd,{recursive:true}) }
})
