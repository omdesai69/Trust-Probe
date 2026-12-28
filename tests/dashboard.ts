import { execFileSync } from 'node:child_process'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { createServer } from 'vite'
import { formatInterval, outcomeLabel, summarizeOutcomes } from '../src/dashboard/presentation.ts'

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

assert.equal(summarizeOutcomes(fair.checks).label, '0 of 3 checks flagged')
assert.equal(summarizeOutcomes(shady.checks).label, '3 of 3 checks flagged')
assert.equal(summarizeOutcomes({ consent: { outcome: 'inconclusive' }, pricing: { outcome: 'unsupported' } }).label,
  '0 of 2 checks flagged · 1 inconclusive · 1 unsupported')
assert.equal(outcomeLabel('inconclusive'), 'Inconclusive')
assert.equal(outcomeLabel('unsupported'), 'Unsupported')
assert.notEqual(outcomeLabel('inconclusive'), outcomeLabel('no match within scope'))
assert.equal(formatInterval(1146, 1146), '1,146 ms')
assert.equal(formatInterval(1146.5999999, 1146.6), '1,146.6 ms → 1,146.6 ms (distinct recorded times)')
assert.equal(formatInterval(1146.05, 1146.14), '1,146.1 ms → 1,146.1 ms (distinct recorded times)')
assert.equal(formatInterval(1146.11, 1146.29), '1,146.1 ms → 1,146.3 ms')

const vite = await createServer({ server: { middlewareMode: true }, appType: 'custom' })
try {
  const { default: App, recordedView, disclosure, protectionDelta } = await vite.ssrLoadModule('/src/dashboard/view.tsx')
  const { Example } = await vite.ssrLoadModule('/src/dashboard/TryFix.tsx')
  const money = (n: number) => '₹' + (n / 100).toFixed(2)
  for (const [choice, before, after] of [
    ['fees', '₹12.50', '₹337.50'], ['extras', '₹475.00', '₹450.00'], ['consent', '120 ms after Reject', 'No metrics request'],
  ]) {
    const show = (fixed: boolean) => renderToStaticMarkup(React.createElement(Example, { choice, after: fixed, money }))
    assert(show(false).includes(before) && show(false).includes('Suspected issue'))
    assert(show(true).includes(after) && show(true).includes('No match within scope'))
  }
  const markup = renderToStaticMarkup(React.createElement(App))
  assert.equal((markup.match(/<h1\b/g) ?? []).length, 1)
  assert(markup.includes(data.label))
  for (const question of ['Did a fee appear late?', 'Was an extra selected for me?', 'Did measurement start after Reject?']) {
    assert(markup.includes(question))
  }
  assert(markup.includes('Same lamp. Why does one cost more?'))
  assert(markup.includes('Recorded results · Two fictional stores'))
  assert(markup.includes('href="#evidence">Show me what happened'))
  assert(markup.includes('npm run demo:fix'))
  assert(markup.includes('Same ₹49.50 fee.'))
  const landing = readFileSync('README.md', 'utf8')
  assert(landing.includes('npm run demo:fix'))
  const packagedUrl = readFileSync('scripts/demo.mjs', 'utf8').match(/http:\/\/127[^']+/)![0]
  assert(landing.includes(packagedUrl))
  const printed = execFileSync(process.execPath, ['scripts/demo-fix.mjs'], { encoding: 'utf8' })
  assert(landing.includes(printed.split(/\r?\n/)[0]))
  for (const control of ['Remove protection', 'Restore original', 'Show me what happened', 'Try a fix', 'Gift wrap', 'Show the fix', 'For developers']) {
    assert(landing.includes(control), control)
  }
  const instructions = readFileSync('public/instructions.html', 'utf8')
  assert(instructions.includes(packagedUrl))
  for (const name of ['fees', 'extras', 'consent']) {
    const guide = readFileSync('docs/' + name + '.md', 'utf8')
    assert(markup.includes('href="./instructions.html#' + name + '.md"'))
    assert(instructions.includes('id="' + name + '.md"'))
    const command = markup.match(new RegExp('check:' + name + ' -- ([^ <]+)'))![1]
    assert(guide.includes(command))
    assert(instructions.includes(command))
    const invocation = `npm run --silent check:${name} -- ${command} --report`
    for (const source of [guide, landing, markup, instructions]) assert(source.includes(invocation), invocation)
    JSON.parse(readFileSync(command, 'utf8'))
  }
  for (const store of data.stores) {
    for (const fact of store.checks.consent.facts) {
      for (const time of [fact.from, fact.to]) {
        if (String(time).split('.')[1]?.length > 4) assert(!markup.includes(String(time)))
      }
    }
  }
  assert.deepEqual(disclosure(fair), { stage: 'product', amount: 4950 })
  assert.deepEqual(disclosure(shady), { stage: 'review', amount: 4950 })
  const incomplete = structuredClone(shady)
  incomplete.checkout[0].views[0].notices = null
  assert.equal(disclosure(incomplete), null)
  const mismatch = structuredClone(fair)
  mismatch.checkout[0].views[0].notices[0].amount++
  assert.equal(disclosure(mismatch), null)
  const absent = structuredClone(shady)
  absent.checkout[0].views.pop()
  assert.equal(recordedView(absent, 'review', false), undefined)
  assert.equal(disclosure(absent), null)
  assert.equal(protectionDelta(absent), null)
  const broken = structuredClone(shady)
  broken.checkout[1].views[2].amount++
  assert.equal(protectionDelta(broken), null)
  for (const [i, stage] of ['product', 'cart', 'review'].entries()) {
    for (const store of [fair, shady]) {
      const view = recordedView(store, stage, false)
      assert.deepEqual(view, store.checkout[0].views[i])
      assert.equal(view.amount, view.lines.reduce((sum: number, row: any) => sum + row.amount, 0))
      assert.deepEqual(recordedView(store, stage, true), store === fair ? view : removal.views[[0, 2, 3][i]])
      assert.deepEqual(recordedView(store, stage, false), view)
    }
  }
  const reject = shady.checks.consent.facts.find((f: any) => f.journey === 'reject')
  assert(markup.includes('reject:post:metrics'))
  assert(markup.includes(formatInterval(reject.from, reject.to) + ' on the document clock'))
  assert(!markup.includes(formatInterval(reject.from, reject.to) + ' after'))
  assert.equal((markup.match(/<details id=/g) ?? []).length, 6)
  for (const store of data.stores) {
    for (const key of Object.keys(store.checks)) {
      const id = store.id + '-' + key
      assert(markup.includes('href="#' + id + '-summary"'))
      assert(markup.includes('<details id="' + id + '"'))
    }
  }
  const table = markup.slice(markup.indexOf('<table'), markup.indexOf('</table>'))
  for (const text of ['Consent signals', 'Mandatory pricing', 'Paid extras', 'No match within scope', 'Suspected issue']) {
    assert(table.includes(text), `verdict table omitted ${text}`)
  }
  assert.match(table, /FairKart[\s\S]*0 of 3 checks flagged[\s\S]*ShadyKart[\s\S]*3 of 3 checks flagged/)
  assert(markup.includes('FairKart&#x27;s product notice lists the ₹49.50 handling charge.'))
  assert(markup.includes('ShadyKart&#x27;s report flags the same ₹49.50 handling line at review'))
  assert(markup.includes('its earlier inspected product and cart notices do not list that line'))
  const paidSummary = markup.indexOf('Paid extras · Suspected issue')
  const cartRemoval = markup.indexOf('Cart: ₹1,075.25 − ₹75.25 = ₹1,000.00.')
  const reviewRemoval = markup.indexOf('Review: ₹1,124.75 − ₹75.25 = ₹1,049.50.')
  assert(paidSummary >= 0 && paidSummary < cartRemoval && cartRemoval < reviewRemoval)
  assert(markup.indexOf('</details>', reviewRemoval) > reviewRemoval)
  assert(markup.includes('1,146.6 ms → 1,146.7 ms'))
} finally {
  await vite.close()
}
console.log('Dashboard rendered summaries, evidence explanations, detail placement and timestamp formatting passed')
