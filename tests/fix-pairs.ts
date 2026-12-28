import assert from 'node:assert/strict'
import { test } from 'node:test'
import { rmSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { loadPairs, project, verifyPairs } from '../scripts/fix-pairs.mjs'
import { separate } from './extra-consumer.ts'
import { collect } from '../examples/consent/layouts.ts'
import saved from '../src/data/fixes.json' with { type: 'json' }

test('both synthetic checkout journeys match the offline print adapter', async t => {
  const shop = await separate()
  t.after(() => rmSync(shop.root, { recursive: true }))
  const pairs = loadPairs()
  for (const index of [0, 1]) {
    assert.deepEqual(pairs.extras[index], await shop.collect(shop.open('print', index === 0), 'print', true))
    assert.deepEqual(pairs.consent[index], collect('panel', index === 0))
  }
  const mug = structuredClone(pairs.fees[1])
  mug.views.product.notices = []
  assert.deepEqual(mug, pairs.fees[0])
})

test('all six outputs and allowed fields match on repeated runs', () => {
  const pairs = loadPairs()
  const original = structuredClone(pairs)
  for (let i = 0; i < 2; i++) {
    const actual: typeof saved = verifyPairs(pairs, saved)
    for (const pair of Object.values(actual)) {
      assert.deepEqual(pair.map(r => r.outcome), ['suspected issue', 'no match within scope'])
    }
    assert.deepEqual(actual.fees.map(f => [f.fee, f.total]), [[1250, 33750],[1250, 33750]])
    assert.deepEqual(actual.extras.map(f => [f.cart, f.pairedCart, f.review, f.pairedReview]),
      [[47500, 45000, 49000, 46500],[45000, 47500, 46500, 49000]])
    assert.deepEqual(actual.consent.map(c => [c.rejectDelay, c.acceptDelay, c.controls]), [[120, 120, 3],[null, 120, 3]])
    assert.deepEqual(pairs, original)
  }
  const run = () => execFileSync(process.execPath, ['scripts/demo-fix.mjs'], { encoding: 'utf8' })
  const output = run()
  assert.equal(run(), output)
  assert.equal(output.trim().split('\n').length, 4)
  assert.equal(output.match(/suspected issue → no match within scope/g)?.length, 3)
  assert(output.includes('npm run check:fees'))
})

test('reject stale projections, missing observations and scope drift', () => {
  for (const change of [
    (p: typeof saved) => { p.fees[0].fee++ },
    (p: typeof saved) => { p.extras[1].outcome = 'suspected issue' },
    (p: typeof saved) => { p.consent[0].rejectDelay = 1370 },
    (p: typeof saved) => { Object.assign(p.consent[1], { raw: 'PRIVATE_TEST' }) },
  ]) {
    const copy = structuredClone(saved)
    change(copy)
    assert.throws(() => verifyPairs(loadPairs(), copy))
  }
  for (const change of [
    (p: ReturnType<typeof loadPairs>) => { p.fees[1].views.cart.notices = null },
    (p: ReturnType<typeof loadPairs>) => { p.fees[0].currency = 'USD' },
    (p: ReturnType<typeof loadPairs>) => { p.extras[1].replay = null },
    (p: ReturnType<typeof loadPairs>) => { p.extras[0].untouched.cart.total++ },
    (p: ReturnType<typeof loadPairs>) => { p.consent[1].traces.splice(1, 1) },
    (p: ReturnType<typeof loadPairs>) => { p.consent[0].version = 2 },
    (p: ReturnType<typeof loadPairs>) => { p.consent.reverse() },
    (p: ReturnType<typeof loadPairs>) => { p.consent.pop() },
  ]) {
    const pairs = loadPairs()
    change(pairs)
    assert.throws(() => project(pairs))
  }
})
