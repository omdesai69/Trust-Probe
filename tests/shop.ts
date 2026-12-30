import assert from 'node:assert/strict'
import { test } from 'node:test'
import { cpSync, mkdtempSync, rmSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { spawnSync } from 'node:child_process'
import { checks, example, evaluate } from '../src/workspace/decision.ts'

test('isolated sibling project gates freshly displayed receipts and synthetic controls', () => {
  const root = mkdtempSync(join(tmpdir(),'shop test '))
  const cwd = join(root,'shop')
  try {
    cpSync('examples/shop',cwd,{recursive:true})
    for (const path of ['src','examples/fees/pottery.ts','examples/consent/layouts.ts','scripts/check-release.ts',
      'fees.ts','extras.ts','consent.ts','package.json']) {
      cpSync(path,join(root,'Trust-Probe',path),{recursive:true})
    }
    function gate(...args: string[]) {
      const run = spawnSync(process.execPath,['gate.ts',...args],{cwd,encoding:'utf8'})
      const result = JSON.parse(run.stdout)
      assert.equal(run.status,result.exit)
      assert(!run.stdout.includes('STUDIO_V1'))
      return result
    }
    const bad = gate('regression')
    assert.equal(bad.exit,1)
    assert.deepEqual(bad.rows.map((r: {issue:boolean}) => r.issue),[true,true,true])
    assert.equal(gate().exit,0)
    assert.equal(gate('gap').exit,2)
    const file = join(cwd,'shop.ts')
    const original = readFileSync(file,'utf8')
    writeFileSync(file,original.replace('ribbon: false','ribbon: true'))
    assert.equal(gate().exit,1)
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
