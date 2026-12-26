import { test } from 'node:test'
import assert from 'node:assert/strict'
import labels from './checkout-labels.json' with { type: 'json' }
import { isolate, withBrowser } from '../src/host.ts'
import { checkout, money } from '../src/checkout.ts'
import { reconcile } from '../src/ledger.ts'
import type { Path } from '../src/ledger.ts'

if (process.platform === 'linux') isolate()

export function score(value: ReturnType<typeof reconcile>) {
  const { pricing, basket } = value
  const codes: Record<string, string> = {
    'no match within scope': 'clean', inconclusive: 'gap', unsupported: 'unsupported'
  }
  return [pricing, basket].map((check, index) => {
    if (check.outcome !== 'suspected issue') {
      assert.equal(check.findings.length, 0)
      return codes[check.outcome]
    }
    assert.equal(check.findings.length, 1)
    const item = check.findings[0]
    return ('stage' in item ? item.stage + ':' : '') + item.id + ':' + item.amount
  })
}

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
    assert.equal(reconcile(copy).basket.outcome, 'inconclusive')
  }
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
