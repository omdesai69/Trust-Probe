import { verifyShop } from './shop-process.ts'
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { mkdtempSync, rmSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { spawnSync } from 'node:child_process'
import { verifyObserved } from './observed-release.ts'
import { stageShop } from '../scripts/stage-shop.ts'
import { checks, example, evaluate } from '../src/workspace/decision.ts'

test('isolated sibling project gates freshly displayed receipts and synthetic controls', () => {
  const root = mkdtempSync(join(tmpdir(),'shop test '))
  const cwd = join(root,'shop')
  try {
    stageShop(root)
    const compile = spawnSync(process.execPath, ['node_modules/typescript/bin/tsc','--noEmit',
      '--strict','--allowImportingTsExtensions','--module','NodeNext','--target','es2024',
      '--skipLibCheck',join(cwd,'gate.ts')],{encoding:'utf8'})
    assert.equal(compile.status,0,compile.stdout)
    function gate(...args: string[]) {
      const run = spawnSync(process.execPath,['gate.ts',...args],{cwd,encoding:'utf8'})
      const result = JSON.parse(run.stdout)
      assert.equal(run.status,result.exit)
      assert(!run.stdout.includes('STUDIO_V1'))
      return result
    }
    assert.throws(() => stageShop(root))
    if (process.platform !== 'linux') {
      const blocked = spawnSync(process.execPath,[join(process.cwd(),'scripts/shop-browser.ts'),'current'],{cwd,encoding:'utf8'})
      assert.equal(blocked.status,2)
      assert.match(blocked.stderr,/D4/)
      assert(!blocked.stdout && !blocked.stderr.includes('report.html'))
    }
    verifyShop(cwd,false)
    const bad = gate('regression')
    assert.equal(bad.exit,1)
    assert.deepEqual(bad.rows.map((r: {issue:boolean}) => r.issue),[true,true,true])
    assert.equal(gate().exit,0)
    for (const [id, code] of [['A',1],['B',0],['C',2]] as const) {
      const sample = example(id)
      const decision = evaluate(sample, checks, true, true)
      assert.equal(decision.exit,code)
      for (const row of decision.rows) {
        verifyObserved(row.kind,JSON.parse(sample.after[row.kind]!),row.after.outcome!)
      }
    }
    assert.equal(gate('gap').exit,2)
    const file = join(cwd,'shop.ts')
    const original = readFileSync(file,'utf8')
    writeFileSync(file,original.replace('ribbon: false','ribbon: true'))
    const changed = gate()
    assert.equal(changed.exit,1)
    assert.deepEqual(changed.rows.map((row: {issue:boolean}) => row.issue),[false,true,false])
    writeFileSync(file,original)
    assert.equal(gate().exit,0)
    const badArgs = spawnSync(process.execPath,['gate.ts','SEED_PRIVATE'],{cwd,encoding:'utf8'})
    assert.equal(badArgs.status,2)
    assert.match(badArgs.stderr,/node gate.ts/)
    assert(!badArgs.stdout && !badArgs.stderr.includes('SEED_PRIVATE'))
    writeFileSync(file,original.replace('320.00','321.00'))
    assert.equal(gate().exit,2)
  } finally { rmSync(root,{recursive:true}) }
})

test('release fixture mismatches suppress transitions even with confirmation', () => {
  const inputs = example('B')
  for (const kind of checks) {
    inputs.before[kind] = JSON.stringify({...JSON.parse(inputs.before[kind]!),fixture:'SAMPLE_A'})
    inputs.after[kind] = JSON.stringify({...JSON.parse(inputs.after[kind]!),fixture:'SAMPLE_B'})
  }
  const result = evaluate(inputs,checks,true,true)
  assert.equal(result.exit,2)
  assert(result.rows.every(row => row.status === 'Incompatible observations' && !row.evidence.length))
  assert(!JSON.stringify(result).includes('SAMPLE_'))
  const oneSided = { before: inputs.before, after: example('B').after }
  assert.equal(evaluate(oneSided,checks,true,true).exit,2)
})
