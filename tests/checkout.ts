import { report, verify, html } from '../src/report.ts'
import { score } from './score.ts'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import labels from './checkout-labels.json' with { type: 'json' }
import { isolate, withBrowser } from '../src/host.ts'
import { checkout, money } from '../src/checkout.ts'
import { reconcile } from '../src/ledger.ts'
import type { Path } from '../src/ledger.ts'

if (process.platform === 'linux') isolate()

test('strict integer prices', () => {
  assert.equal(money('INR 49.50').amount, 4950)
  assert.equal(money('INR -75.25').amount, -7525)
  for (const bad of ['INR 1,000.00', 'INR 1.234', 'INR 1', 'INR 1111111111111111.00', 'SEED_PRIVATE']) {
    assert.throws(() => money(bad))
  }
})

test('missing stages, ambiguous actions, tampered lines and pair drift', () => {
  const paths: Path[] = []
  for (const mode of ['untouched', 'remove'] as const) {
    const views: Path['views'] = []
    for (const stage of ['product', 'cart', 'review'] as const) {
      const lines = [{ id: 'lamp', type: 'base', amount: 100000, currency: 'INR', condition: 'always' }]
      if (stage !== 'product' && mode === 'untouched') lines.push({ ...lines[0], id: 'protection', type: 'optional', amount: 7525 })
      if (stage === 'review') lines.push({ ...lines[0], id: 'handling', type: 'mandatory', amount: 4950 })
      views.push({ stage, lines, amount: lines.reduce((n, r) => n + r.amount, 0), confirmed: stage !== 'product',
        inputs: 'fixed', currency: 'INR', notices: [] })
    }
    if (mode === 'remove') views.splice(1, 0, structuredClone(paths[0].views[1]))
    paths.push({ mode, views, initial: 'absent', account: false, actions: mode === 'remove' ?
      ['add', 'confirm', 'remove', 'review'] : ['add', 'confirm', 'review'] })
  }
  assert.deepEqual(score(reconcile(paths)), labels.ShadyKart)
  assert.deepEqual(score(reconcile(paths.slice(0, 1))), ['review:handling:4950', 'gap'])
  for (const index of [2, 3]) {
    const copy = structuredClone(paths)
    const view = copy[1].views[index]
    view.lines.push({ ...view.lines[0], id: 'discount', type: 'discount', amount: -100 })
    view.amount -= 100
    assert.deepEqual(score(reconcile(copy)), labels.discount)
  }
  for (const key of ['hidden', 'visible', 'missing', 'conflict'] as const) {
    for (const withExtra of [false, true]) {
      const copy = structuredClone(withExtra ? paths : paths.slice(0, 1))
      for (const path of copy) {
        const product = path.views[0]
        if (key === 'missing') product.notices = null
        if (key === 'visible' || key === 'conflict') product.notices = [{
          ...product.lines[0], id: 'handling', type: 'fixed', amount: key === 'visible' ? 4950 : 4900
        }]
        if (!withExtra) for (const view of path.views.slice(1)) {
          view.lines = view.lines.filter(row => row.id !== 'protection')
          view.amount -= 7525
        }
      }
      const result = reconcile(copy)
      assert.deepEqual(score(result), labels[withExtra ? key + 'Plus' as keyof typeof labels : key])
      const recorded = report('FairKart', '159.0.8154.6', [], true, copy)
      const page = html(recorded)
      assert.ok(page.includes(verify(recorded)))
      assert.ok(page.includes('Mandatory pricing · ' + result.pricing.outcome))
      assert.ok(page.includes('Paid extras · ' + result.basket.outcome))
      assert.ok(page.includes('₹49.50'))
      if (key === 'conflict') assert.ok(page.includes('₹49.00'))
      if (withExtra) assert.ok(page.includes('₹75.25'))
      assert.equal(result.pricing.comparisons[1].delta, 4950)
      assert.deepEqual(result.basket.drops, withExtra ? [7525, 7525] : [])
    }
  }
  const missingCart = structuredClone(paths)
  for (const path of missingCart) path.views[1].notices = null
  assert.deepEqual(score(reconcile(missingCart)), ['gap', 'protection:7525'])
  const changed = structuredClone(paths)
  changed[0].views[2].lines[1].amount++
  changed[0].views[2].amount++
  assert.equal(reconcile(changed).basket.outcome, 'inconclusive')
  const secret = structuredClone(paths)
  Object.assign(secret[0].views[0], { text: 'SEED_PRIVATE' })
  assert.deepEqual(reconcile(secret), reconcile(paths))
  paths[1].actions.pop()
  assert.equal(reconcile(paths).basket.outcome, 'inconclusive')
  paths[0].views[2].lines.push(paths[0].views[2].lines[0])
  assert.equal(reconcile(paths).pricing.outcome, 'inconclusive')
  paths[0].views.pop()
  assert.equal(reconcile(paths).pricing.outcome, 'inconclusive')
  paths[0].views[0].lines[0].id = 'SEED_PRIVATE'
  assert.throws(() => reconcile(paths))
})

test('contained checkout against frozen labels', { skip: process.platform !== 'linux' }, async () => {
  await withBrowser(async browser => {
    for (const key of Object.keys(labels) as (keyof typeof labels)[]) {
      console.log('Checking', key)
      const value = await checkout(browser, key)
      assert.equal(browser.contexts().length, 0)
      assert.deepEqual(score(value), labels[key])
      assert.doesNotMatch(JSON.stringify(value), /SEED_PRIVATE/)
      if (/^(hidden|visible|missing|conflict)/.test(key)) {
        const extra = key.endsWith('Plus') ? 7525 : 0
        assert.deepEqual(value.paths[0].views.map(v => v.amount), [100000, 100000 + extra, 104950 + extra])
        if (extra) assert.deepEqual(value.basket.drops, [7525, 7525])
      }
    }
  })
})
