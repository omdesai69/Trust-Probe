import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const data = JSON.parse(readFileSync('src/data/recorded.json', 'utf8'))
assert.equal(data.label, 'Recorded results')
assert.deepEqual(data.stores.map((store: { id: string }) => store.id), ['FairKart', 'ShadyKart'])
const [fair, shady] = data.stores
assert.deepEqual(Object.values(fair.checks).map((check: any) => check.outcome),
  ['no match within scope', 'no match within scope', 'no match within scope'])
assert.deepEqual(Object.values(shady.checks).map((check: any) => check.outcome),
  ['suspected issue', 'suspected issue', 'suspected issue'])
assert.deepEqual(shady.checkout[0].views.map((view: any) => view.amount), [100000, 107525, 112475])
const removal = shady.checkout.find((path: any) => path.mode === 'remove')
assert.deepEqual(removal.views.map((view: any) => view.amount), [100000, 107525, 100000, 104950])
assert.deepEqual(shady.checks.basket.drops, [7525, 7525])
assert.equal(shady.checks.pricing.findings[0].amount, 4950)
assert.equal(shady.checks.basket.findings[0].amount, 7525)
console.log('Dashboard snapshots preserve all three check outcomes and verified checkout deltas')
