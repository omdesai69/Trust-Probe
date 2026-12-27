import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { readFileSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { test } from 'node:test'
import type { FeeInput } from '../fees.ts'
import { observations, readMug } from '../examples/fees/pottery.ts'
import { consumer } from './consumer.ts'
import { compare, journalScreens, labels, mugScreens, parseTea, scope, tea, variants, type Variant } from './fee-controls.ts'

const inr = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' })
function verifyReceipts(html: string, input: FeeInput) {
  const receipts = [...html.matchAll(/<article>([\s\S]*?)<\/article>/g)]
  assert.equal(receipts.length, 3)
  for (const [index, stage] of (['product', 'cart', 'review'] as const).entries()) {
    const view = input.views[stage]
    const receipt = receipts[index][1]
    assert.match(receipt, new RegExp('<h3>' + stage + '</h3>', 'i'))
    const lines = [...receipt.matchAll(/<dd>([^<]*)<\/dd>/g)].map(match => match[1])
    assert.deepEqual(lines, [
      inr.format(view.base / 100),
      view.notices === null ? 'Unknown' : view.notices.length ? inr.format(view.notices[0] / 100) : 'Inspected, empty',
      view.handling === null ? 'No charge' : inr.format(view.handling / 100),
      inr.format(view.total / 100)
    ])
  }
}

function mug(variant: Variant) {
  const [product, cart, review] = mugScreens(variant).map(screen =>
    readMug(/<pre>([^<]+)<\/pre>/.exec(screen)![1], /<aside>([^<]*)<\/aside>/.exec(screen)?.[1] ?? null))
  return observations({ product, cart, review })
}

function tin(variant: Variant): FeeInput {
  const read = (stage: keyof FeeInput['views']) => parseTea(tea(stage, variant))
  return {
    version: 1, currency: 'INR', signedOut: true, quantity: 1, fixedInputs: true,
    views: { product: read('product'), cart: read('cart'), review: read('review') }
  }
}

test('three independent captures per condition and layout through the local report CLI', async t => {
  const { root, offline, journal, evidence } = await consumer()
  t.after(() => rmSync(root, { recursive: true }))
  async function book(variant: Variant): Promise<FeeInput> {
    const { product, cart, review } = journalScreens(journal, variant)
    return evidence({ product: await offline(product), cart: await offline(cart), review: await offline(review) })
  }

  for (const [shop, collect, base, fee] of [
    ['mug', mug, 32500, 1250], ['journal', book, 18975, 825], ['tin', tin, 41000, 1675]
  ] as const) {
    const cwd = mkdtempSync(join(tmpdir(), 'local-fee-'))
    t.after(() => rmSync(cwd, { recursive: true }))
    const folders = new Set()
    for (const variant of variants) {
      const [label, code] = labels[variant]
      let baseline
      for (let repeat = 0; repeat < 3; repeat++) {
        const data = scope(await collect(variant), variant)
        if (variant === 'upfront') {
          const before = await collect('late')
          before.views.product.notices = [fee]
          assert.deepEqual(data, before, 'Only the product disclosure may change')
        }
        writeFileSync(join(cwd, 'test.json'), JSON.stringify(data))
        const run = spawnSync(process.execPath, [resolve('scripts/check-fees.ts'), 'test.json', '--report'],
          { cwd, encoding: 'utf8' })
        assert.equal(run.status, code, shop + ' ' + variant)
        const result = JSON.parse(run.stdout)
        compare(variant, data, result, base, fee)
        const file = /^Open (\.trustprobe-fees\/run-[a-zA-Z0-9]+)\/report\.html$/.exec(run.stderr.trim())![1]
        assert(!folders.has(file))
        folders.add(file)
        const json = readFileSync(join(cwd, file, 'result.json'), 'utf8')
        const html = readFileSync(join(cwd, file, 'report.html'), 'utf8')
        const record = JSON.parse(json)
        assert.deepEqual(record.result, result)
        assert(html.includes('<strong>' + label + '</strong>'))
        assert.doesNotMatch(html + json, /FairKart|ShadyKart|Recorded results|JOURNAL|MUG|\bTEA\b|<script|https?:|test\.json/i)
        assert(html.includes(record.action))
        if (variant !== 'varying') verifyReceipts(html, data)
        if (variant === 'arithmetic') assert.match(record.action, /base/)
        if (variant === 'varying') assert.doesNotMatch(html, /<article>|₹/)
        if (baseline) assert.deepEqual({ json, html }, baseline)
        else baseline = { json, html }
      }
      console.log(shop, variant, label, 'exit', code, '3 identical pairs')
    }
    assert.equal(folders.size, variants.length * 3)
  }
})
