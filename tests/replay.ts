import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { test } from 'node:test'
import { analyze, type Kind } from '../src/workspace/analysis.ts'
import { corrected, preset, scenarioText } from '../src/workspace/scenarios.ts'

function cli(kind: Kind, source: string | undefined, outcome: string, exit: number) {
  const cwd = mkdtempSync(join(tmpdir(), 'tp-replay-'))
  try {
    if (source !== undefined) writeFileSync(join(cwd, 'case.json'), source)
    const run = spawnSync(process.execPath, [resolve('scripts/check-' + kind + '.ts'), 'case.json'],
      { cwd, encoding: 'utf8' })
    assert.equal(run.stderr, '')
    assert.equal(run.status, exit)
    const result = JSON.parse(run.stdout)
    assert.equal(result.outcome, outcome)
    if (source !== undefined) {
      if (outcome === 'invalid') assert.throws(() => analyze(kind, source))
      else assert.deepEqual(analyze(kind, source).result, result)
    }
    return result
  } finally { rmSync(cwd, { recursive: true }) }
}

for (const kind of ['fees','extras','consent'] as const) {
  test(kind + ' · replay, correct, regress and fail closed through the public CLI', () => {
    const issue = scenarioText(kind, preset)
    const clean = scenarioText(kind, corrected(kind, preset))
    const before = cli(kind, issue, 'suspected issue', 1)
    const after = cli(kind, clean, 'no match within scope', 0)
    // Independent expectations for the synthetic observations, in paise or document ms.
    if (kind === 'fees') {
      for (const r of [before, after]) {
        assert.deepEqual(r.evidence.map((v: { total: number }) => v.total), [50000,50000,54900])
        assert.deepEqual([r.firstCharged, r.increase, r.amount], ['review',4900,4900])
      }
      assert.deepEqual([before.firstObserved, after.firstObserved], ['review','product'])
      assert.deepEqual([before.evidence[0].notice, after.evidence[0].notice], [0,4900])
    } else if (kind === 'extras') {
      for (const r of [before, after]) {
        assert.deepEqual(r.differences, { cart: 2500, review: 2500 })
        assert.equal(r.evidence.untouched.receipts[3].observed.mandatory, 1500)
      }
      assert.deepEqual([before.attributed, after.attributed], [2500,0])
      assert.deepEqual([before, after].map(r => r.evidence.untouched.receipts[3].observed.total), [54000,51500])
    } else {
      assert.deepEqual(before.findings, ['reject:post:metrics'])
      assert.equal(before.evidence[2].ack, 1250)
      assert.equal(before.facts.at(-1).from, 1370)
      assert.deepEqual(after.findings, [])
      assert.deepEqual(after.controls, { metrics: true, cookie: true, storage: true })
      assert.deepEqual(after.gaps, [])
    }
    cli(kind, issue, 'suspected issue', 1)
    const incomplete = JSON.parse(clean)
    if (kind === 'fees') incomplete.views.product.notices = null
    if (kind === 'extras') incomplete.replay.actions = null
    if (kind === 'consent') incomplete.traces[2].ack = null
    cli(kind, JSON.stringify(incomplete), 'inconclusive', 2)
    const outside = kind === 'consent' ? { version: 1, support: 'frame', traces: [] } :
      { ...JSON.parse(clean), currency: 'USD' }
    cli(kind, JSON.stringify(outside), 'unsupported', 2)
    cli(kind, '{}', 'invalid', 2)
    cli(kind, undefined, 'invalid', 2)
  })
}

test('checkout numbers cannot round into clean evidence during JSON parsing', () => {
  for (const kind of ['fees','extras'] as const) {
    const source = scenarioText(kind, corrected(kind, preset))
    for (const token of ['50000.00000000000001','5e4']) {
      cli(kind, source.replace('50000', token), 'invalid', 2)
    }
  }
})
