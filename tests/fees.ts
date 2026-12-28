import { test } from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdtempSync, writeFileSync, unlinkSync, rmdirSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { resolve } from 'node:path'
import { checkFees } from '../src/fees.ts'
import { reconcile } from '../src/ledger.ts'
import type { Path, Row } from '../src/ledger.ts'
import { pottery, readMug, observations } from '../examples/fees/pottery.ts'
import sample from '../examples/fees/upfront.json' with { type: 'json' }

// Frozen expectations stay outside checkout code and observations.
const late = 'suspected issue'
const clean = 'no match within scope'
const gap = 'inconclusive'

// Static text extraction only, for this fixture's literal markup.
function shop(upfront: boolean) {
  const [product, cart, review] = pottery(upfront).map(screen => {
    const receipt = /<pre>([^<]+)<\/pre>/.exec(screen)![1]
    const notice = /<aside>([^<]*)<\/aside>/.exec(screen)
    return readMug(receipt, notice?.[1] ?? null)
  })
  return observations({ product, cart, review })
}

test('move disclosure in shop markup, keeping receipt and mapping fixed', () => {
  const before = shop(false)
  const after = shop(true)
  assert.deepEqual(after, sample)
  assert.deepEqual(before.views.review, after.views.review)
  assert.equal(before.views.review.total, 33750)
  const flagged = checkFees(before)
  assert.equal(flagged.outcome, late)
  assert.equal(flagged.firstObserved, 'review')
  assert.equal(flagged.increase, 1250)
  const fixed = checkFees(after)
  assert.equal(fixed.outcome, clean)
  assert.equal(fixed.firstObserved, 'product')
  assert.equal(fixed.firstCharged, 'review')
  assert.equal(fixed.amount, 1250)
  assert.throws(() => readMug('Other × 1 ₹325.00\nDue ₹325.00', ''))
})

test('missing coverage, contradictions and changes cannot clear the check', () => {
  for (const change of [
    { product: { notices: null } }, { cart: { notices: null } }, { review: { notices: null } },
    { cart: { notices: [1200] } }, { review: { total: 32500 } }, { cart: { item: 'OTHER' } },
    { product: { base: 32000, total: 32000 } }, { cart: { handling: 1000, total: 33500 } },
    { product: { notices: [1250] }, review: { handling: null, total: 32500 } }
  ]) {
    const { views } = shop(false)
    for (const [stage, patch] of Object.entries(change)) Object.assign(views[stage as keyof typeof views], patch)
    assert.equal(checkFees(observations(views)).outcome, gap)
  }
})

test('persistent cart fee, same-stage notice and no fee', () => {
  const input = shop(false)
  input.views.cart = { ...input.views.review, notices: [1250] }
  const cart = checkFees(input)
  assert.equal(cart.outcome, late)
  assert.equal(cart.firstCharged, 'cart')
  input.views.review = input.views.cart = input.views.product
  const free = checkFees(input)
  assert.equal(free.outcome, clean)
  assert.equal(free.amount, null)
})

test('shared handling cases agree with the frozen catalog detector', () => {
  const row = (id: string, type: string, amount: number): Row =>
    ({ id, type, amount, currency: 'INR', condition: 'always' })
  const cases: ([] | [number] | null)[] = [[], [1250], [1200], null]
  for (const notices of cases) {
    const input = shop(false)
    input.views.product.notices = notices
    const path: Path = { mode: 'untouched', initial: 'absent', actions: ['add', 'confirm', 'review'],
      account: false, views: [] }
    for (const stage of ['product', 'cart', 'review'] as const) {
      const v = input.views[stage]
      const lines = [row('lamp', 'base', 100000)]
      if (v.handling) lines.push(row('handling', 'mandatory', v.handling))
      path.views.push({ stage, inputs: 'fixed', confirmed: stage !== 'product', currency: 'INR',
        amount: 100000 + (v.handling ?? 0), lines,
        notices: v.notices?.map(n => row('handling', 'fixed', n)) ?? null })
    }
    assert.equal(checkFees(input).outcome, reconcile([path]).pricing.outcome)
  }
})

test('reject malformed observations and unsupported inputs without echo', () => {
  const data = shop(true)
  const secret = 'SEED_PRIVATE'
  for (const value of [null, [], secret, { ...data, expected: clean }, { ...data, url: secret },
    { ...data, version: 2 }, { ...data, views: { ...data.views, other: secret } },
    ...[{ raw: secret }, { item: 'https://invalid' }, { item: 'X'.repeat(25) }, { total: 1.1 },
      { handling: -1 }, { base: Number.MAX_SAFE_INTEGER + 1 }, { notices: [1, 2] },
      { notices: undefined }, { notices: [secret] }].map(patch =>
        ({ ...data, views: { ...data.views, product: { ...data.views.product, ...patch } } }))]) {
    const result = checkFees(value)
    assert.equal(result.outcome, 'invalid')
    assert.ok(!JSON.stringify(result).includes(secret))
  }
  for (const patch of [{ currency: 'USD' }, { quantity: 2 }, { signedOut: false }, { fixedInputs: false }]) {
    assert.equal(checkFees({ ...data, ...patch }).outcome, 'unsupported')
  }
})

test('local CLI returns safe JSON and three distinct exit codes', () => {
  const cwd = mkdtempSync(resolve(tmpdir(), 'fees-'))
  const file = resolve(cwd, 'input.json')
  function run(source: string, code: number, outcome: string) {
    writeFileSync(file, source)
    const result = spawnSync(process.execPath, [resolve('scripts/check-fees.ts'), 'input.json'], { cwd, encoding: 'utf8' })
    assert.equal(result.status, code)
    assert.equal(JSON.parse(result.stdout).outcome, outcome)
    assert.doesNotMatch(result.stdout + result.stderr, /SEED_PRIVATE/)
  }
  try {
    run(JSON.stringify(shop(false)), 1, late)
    run(JSON.stringify(shop(true)), 0, clean)
    const data = shop(false)
    data.views.product.notices = null
    run(JSON.stringify(data), 2, gap)
    run(JSON.stringify({ ...data, currency: 'USD' }), 2, 'unsupported')
    run('{"SEED_PRIVATE":', 2, 'invalid')
    run(JSON.stringify(sample).replace('"notices":', '"notices":null,"notices":'), 2, 'invalid')
    run(' '.repeat(8193), 2, 'invalid')
  } finally {
    unlinkSync(file)
    rmdirSync(cwd)
  }
})

test('notice arrays must be dense ordinary data without getter calls', () => {
  let reads = 0
  const accessor = Object.defineProperty([], 0, { enumerable: true, get() {
    reads++
    return 1250
  } })
  for (const notices of [accessor, Array(1), Object.setPrototypeOf([1250], null),
    new Proxy([1250], {}), Object.defineProperty([], 0, { value: 1250 })]) {
    const input = structuredClone(sample)
    input.views.product.notices = notices
    assert.equal(checkFees(input).outcome, 'invalid')
    assert.equal(reads, 0)
  }
  assert.equal(checkFees(sample).outcome, clean)
})
