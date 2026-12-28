import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { checkFees } from '../fees.ts'
import { checkExtras } from '../extras.ts'
import { checkConsent } from '../consent.ts'

const examples = {
  fees: ['late', 'upfront'],
  extras: ['default', 'choice'],
  consent: ['before', 'after'],
}

export function loadPairs() {
  return Object.fromEntries(Object.entries(examples).map(([rule, files]) =>
    [rule, files.map(file => JSON.parse(readFileSync(new URL(`../examples/${rule}/${file}.json`, import.meta.url), 'utf8')))]))
}

const expected = ['suspected issue', 'no match within scope']

// Validate the specific teaching examples, independently of the detector labels.
function fee(input, index) {
  const result = checkFees(input)
  assert.equal(result.outcome, expected[index])
  assert.equal(input.views.product.item, 'MUG')
  assert.equal(result.currency, 'INR')
  assert.equal(result.firstObserved, index ? 'product' : 'review')
  assert.equal(result.firstCharged, 'review')
  assert.equal(result.increase, 1250)
  assert.equal(result.amount, 1250)
  assert.deepEqual(result.evidence.map(r => [r.stage, r.base, r.notice, r.handling, r.total]), [
    ['product', 32500, index ? 1250 : 0, null, 32500],
    ['cart', 32500, 0, null, 32500],
    ['review', 32500, 0, 1250, 33750],
  ])
  return { outcome: result.outcome, first: result.firstObserved, fee: result.amount, total: result.evidence[2].total }
}

function extra(input, index) {
  const result = checkExtras(input)
  assert.equal(input.currency, 'INR')
  assert.equal(result.outcome, expected[index])
  assert.equal(result.attributed, index ? 0 : 2500)
  assert.deepEqual(result.differences, { cart: 2500, review: 2500 })
  const { untouched, replay } = result.evidence
  const initial = index ? 'off' : 'on'
  for (const path of [untouched, replay]) {
    assert(path.fresh && path.initial === initial)
    for (const { stage, observed } of path.receipts) {
      if (stage === 'removed' && (index || path === untouched)) {
        assert.equal(observed, null)
        continue
      }
      assert(observed.sameItem && observed.base === 45000)
      assert.equal(observed.mandatory, stage === 'review' ? 1500 : 0)
    }
  }
  assert.equal(input.untouched.product.item, 'PRINT')
  assert.deepEqual(untouched.actions, ['add', 'review'])
  assert.deepEqual(replay.actions, index ? ['select', 'add', 'review'] : ['add', 'remove', 'review'])
  const totals = path => path.receipts.map(r => r.observed?.total ?? null)
  const wraps = path => path.receipts.map(r => r.observed?.extra ?? null)
  assert.deepEqual(wraps(untouched), index ? ['none', 'none', null, 'none'] : ['none', 2500, null, 2500])
  assert.deepEqual(wraps(replay), index ? ['none', 2500, null, 2500] : ['none', 2500, 'none', 'none'])
  assert.deepEqual(totals(untouched), index ? [45000, 45000, null, 46500] : [45000, 47500, null, 49000])
  assert.deepEqual(totals(replay), index ? [45000, 47500, null, 49000] : [45000, 47500, 45000, 46500])
  const [, cart,, review] = totals(untouched)
  const [, selected, removed, pairedReview] = totals(replay)
  return { outcome: result.outcome, cart, review, pairedCart: removed ?? selected, pairedReview,
    wrap: result.differences.cart, postage: untouched.receipts[3].observed.mandatory }
}

function consent(input, index) {
  const result = checkConsent(input)
  assert.equal(result.support, 'top')
  assert.equal(result.outcome, expected[index])
  assert.deepEqual(result.gaps, [])
  assert.deepEqual(result.controls, { metrics: true, cookie: true, storage: true })
  assert.deepEqual(result.findings, index ? [] : ['reject:post:metrics'])
  const reject = result.evidence.find(t => t.journey === 'reject')
  const accept = result.evidence.find(t => t.journey === 'accept')
  assert.deepEqual(result.evidence.map(t => [t.journey, t.gap, t.click, t.ack]), [
    ['idle', false, null, null], ['accept', false, 1100, 1250], ['reject', false, 1100, 1250],
  ])
  const starts = result.facts.filter(f => f.signal === 'metrics')
  assert.deepEqual(starts.map(f => [f.journey, f.phase, f.from]), index ?
    [['accept', 'post', 1370]] : [['accept', 'post', 1370], ['reject', 'post', 1370]])
  const rejected = starts.find(f => f.journey === 'reject')
  return { outcome: result.outcome, rejectDelay: rejected ? rejected.from - reject.ack : null,
    acceptDelay: starts[0].from - accept.ack, controls: Object.keys(result.controls).length }
}

export function project(pairs) {
  for (const key of Object.keys(examples)) assert.equal(pairs[key].length, 2)
  return {
    fees: pairs.fees.map(fee),
    extras: pairs.extras.map(extra),
    consent: pairs.consent.map(consent),
  }
}

export function verifyPairs(pairs, projection) {
  const actual = project(pairs)
  assert.deepEqual(projection, actual, 'Stale fix examples. Review the fixtures and regenerate with node scripts/demo-fix.mjs --write.')
  return actual
}
