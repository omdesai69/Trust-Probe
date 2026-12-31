import { test } from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { rmSync } from 'node:fs'
import { consumer } from './consumer.ts'
import { captureFees, checkFees, paise } from '../fees.ts'
import { observations, pottery, readMug } from '../examples/fees/pottery.ts'

test('separate checkout test uses the public API on independent journal fields', async t => {
  const { root, cwd, replay, offline, journal, inspect } = await consumer()
  t.after(() => rmSync(root, { recursive: true }))
  const run = spawnSync(process.execPath, ['run.ts'], { cwd, encoding: 'utf8' })
  assert.equal(run.status, 0, run.stderr)
  assert.doesNotMatch(run.stdout + run.stderr, /JOURNAL|Linen|#/)

  for (const [notice, outcome, observed] of [
    ['', 'suspected issue', 'review'],
    ['Required binding ₹8.25', 'no match within scope', 'product'],
    [null, 'inconclusive', 'review'],
    ['SEED_PRIVATE', 'inconclusive', 'review']
  ]) {
    const result = await replay(notice)
    assert.equal(result.outcome, outcome)
    assert.equal(result.firstObserved, observed)
    assert.equal(result.firstCharged, 'review')
    assert.equal(result.amount, 825)
    assert.equal(result.evidence[2].total, 19800)
    assert.doesNotMatch(JSON.stringify(result), /SEED_PRIVATE|JOURNAL|Linen|#/)
  }
  const { product, cart, review } = journal('')
  await assert.rejects(offline({ ...product, unit: null }), /base/)
  await assert.rejects(offline({ ...review, binding: null }), /handling/)
  await assert.rejects(offline({ ...review, payable: 'SEED_PRIVATE' }), /Unexpected visible price/)
  const views = { product: await offline(product), cart: await offline(cart), review: await offline(review) }
  views.review = await offline({ ...review, payable: '₹189.75' })
  assert.equal(inspect(views).outcome, 'inconclusive')
  await assert.rejects(offline({ ...review, binding: '' }), /price/)
  views.review = await offline({ ...review, binding: '—', payable: '₹189.75' })
  assert.equal(inspect(views).outcome, 'no match within scope')
  assert.equal(inspect(views).amount, null)
  const input = { version: 1, currency: 'USD', signedOut: true, fixedInputs: true, quantity: 1, views }
  assert.equal(checkFees(input).outcome, 'unsupported')
  assert.equal(checkFees({ ...input, extra: 'SEED_PRIVATE' }).outcome, 'invalid')
})

test('coverage requires a unique visible readable notice, even when the fee is itemized', async () => {
  function field(value: string) {
    return { async count() { return 1 }, async isVisible() { return true },
      async innerText() { return value }, async textContent() { return value } }
  }
  const fields = { item: field('One'), base: field('₹2.00'), total: field('₹3.00'), handling: field('₹1.00') }
  const mapping = { token: 'ONE', label: 'One', noticePrefix: 'Packing ' }
  for (const change of [
    { count: async () => 0 }, { count: async () => 2 }, { isVisible: async () => false },
    { innerText: async () => { throw Error('SEED_PRIVATE') } }, { textContent: async () => 'Hidden notice' }
  ]) {
    const view = await captureFees({ ...fields, notice: { ...field(''), ...change } }, mapping)
    assert.equal(view.notices, null)
    assert.equal(checkFees(observations({ product: view, cart: view, review: view })).outcome, 'inconclusive')
  }
})

test('mug disclosure changes alone with the same review receipt', () => {
  assert.equal(paise('₹10000000000.00'), 1000000000000)
  assert.equal(paise('₹99999999999.99'), 9999999999999)
  assert.throws(() => paise('₹100000000000.00'))
  const [product, cart, review] = pottery(false)
  const read = (html: string) => readMug(/<pre>([^<]+)<\/pre>/.exec(html)![1],
    /<aside>([^<]*)<\/aside>/.exec(html)?.[1] ?? null)
  for (const [screen, expected, first] of [
    [product, 'suspected issue', 'review'],
    [pottery(true)[0], 'no match within scope', 'product'],
    [product.replace('<aside></aside>', ''), 'inconclusive', 'review']
  ]) {
    const result = checkFees(observations({ product: read(screen), cart: read(cart), review: read(review) }))
    assert.equal(result.outcome, expected)
    assert('evidence' in result)
    assert.equal(result.firstObserved, first)
    assert.equal(result.firstCharged, 'review')
    assert.equal(result.amount, 1250)
    assert.equal(result.evidence[2].total, 33750)
  }
})
