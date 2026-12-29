import { preset, paise, scenarioText, corrected, type Settings } from '../src/workspace/scenarios.ts'
import { compare, report, type Run } from '../src/workspace/report.ts'
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { readFileSync } from 'node:fs'
import { checkFees } from '../fees.ts'
import { checkExtras } from '../extras.ts'
import { checkConsent } from '../consent.ts'
import { analyze, type Kind } from '../src/workspace/analysis.ts'

function example(path: string) {
  return JSON.parse(readFileSync('examples/' + path + '.json', 'utf8'))
}
function parity(kind: Kind, data: unknown, outcome: string) {
  const source = JSON.stringify(data)
  const result = { fees: checkFees, extras: checkExtras, consent: checkConsent }[kind](JSON.parse(source))
  assert.equal(result.outcome, outcome)
  if (outcome === 'invalid') assert.throws(() => analyze(kind, source))
  else assert.deepEqual(analyze(kind, source).result, result)
}
const issue = 'suspected issue', clean = 'no match within scope'
test('the six documented files and invalid, unsupported, uncertain paths use identical decisions', () => {
  for (const [kind, before, after] of [
    ['fees','late','upfront'], ['extras','default','choice'], ['consent','before','after']
  ] as const) {
    const data = example(kind + '/' + before)
    parity(kind, data, issue)
    parity(kind, example(kind + '/' + after), clean)
    parity(kind, { ...data, version: 2 }, 'invalid')
    parity(kind, kind === 'consent' ? { version: 1, support: 'frame', traces: [] } :
      { ...data, currency: 'USD' }, 'unsupported')
  }
  const f = example('fees/late')
  for (const notices of [null, [1]]) {
    f.views.product.notices = notices
    parity('fees', f, 'inconclusive')
  }
  f.views.product.notices = []
  f.views.review.total++
  parity('fees', f, 'inconclusive')
  const e = example('extras/default')
  e.replay.cart = Object.fromEntries(Object.entries(e.replay.cart).reverse())
  parity('extras', e, issue)
  e.replay.review.total++
  parity('extras', e, 'inconclusive')
  e.replay.review.total--
  e.replay.actions = null
  parity('extras', e, 'inconclusive')
  const c = example('consent/before')
  c.traces[2].click = 999
  parity('consent', c, 'inconclusive')
  c.traces[2].starts.push({ signal: 'metrics', at: 700, end: 2000 })
  parity('consent', c, issue)
})
test('strict local text boundary and projection', () => {
  const f = example('fees/upfront')
  for (const v of Object.values(f.views) as { item: string }[]) v.item = 'PRIVATE-TOKEN'
  const source = JSON.stringify(f)
  assert(!JSON.stringify(analyze('fees', source).result).includes('PRIVATE'))
  for (const bad of ['{', '[]', 'https://invalid', '<script>', 'x'.repeat(8193), '['.repeat(9) + ']'.repeat(9),
    JSON.stringify(Array(129).fill(1)), source.replace('{', '{"vers\\u0069on":1,'),
    source.replace('32500', '32500.00000000000001'), source.replace('32500', '325e2'),
    source.replace('{', '{"__proto__":{},'), source.replace('{', '{"traces":[],'),
    source.replace('PRIVATE-TOKEN','<img src=SEED_PRIVATE>'), '{"log":{"entries":[]}}',
    '{"cookies":[{"value":"SEED_PRIVATE"}]}', JSON.stringify(analyze('fees', source).result)]) {
    assert.throws(() => analyze('fees', bad), error => !String(error).includes('SEED_PRIVATE'))
  }
})

function simulate(kind: Kind, settings: Partial<Settings> = {}): Run {
  return { source: 'Playground', review: analyze(kind, scenarioText(kind, { ...preset, ...settings })) }
}

test('editable prices are exact and ambiguous amounts fail', () => {
  for (const bad of ['0','-1','001','1.234','1e3','₹25','25.',' 2','1,000','1000000000','NaN','Infinity',''])
    assert.throws(() => paise(bad, 'Amount'))
  assert.equal(paise('0.01','Amount'), 1)
  assert.equal(paise('0','Postage', true), 0)
  assert.equal(paise('999999999.99','Amount'), 99999999999)
  for (const applied of ['product','cart','review']) {
    const data = JSON.parse(scenarioText('fees', { ...preset, applied, disclosure: applied }))
    parity('fees', data, applied === 'product' ? clean : issue)
    data.views.product.notices = null
    parity('fees', data, 'inconclusive')
  }
})

test('comparisons keep identity private and reject losses, unsupported scope and incompatible evidence', () => {
  for (const kind of ['fees','extras','consent'] as const) {
    const a = simulate(kind), b = simulate(kind, corrected(kind, preset))
    const result = report(b, a)
    assert('comparison' in result && result.comparison)
    assert.equal(result.before.result.outcome, issue)
    assert.equal(result.after.result.outcome, clean)
    assert(!/TEAPOT|GIFT|settings|"key"/.test(JSON.stringify(result)))
    assert(!compare(a, { ...b, source: 'Supplied evidence' }).ok)
    const uncertain = simulate(kind, { ...corrected(kind, preset), coverage: false, actions: false, control: false })
    assert.equal(uncertain.review.result.outcome, 'inconclusive')
    assert.throws(() => report(uncertain, a))
    const data = JSON.parse(scenarioText(kind, preset))
    if (kind === 'consent') { data.support = 'frame'; data.traces = [] }
    else data.currency = 'USD'
    const outside = { ...b, review: analyze(kind, JSON.stringify(data)) }
    assert.throws(() => report(outside, a))
    if (kind !== 'consent') {
      const changed = scenarioText(kind, preset).replaceAll('TEAPOT', 'DIFFERENT')
      assert(!compare(a, { ...b, review: analyze(kind, changed) }).ok)
      assert(!compare(a, simulate(kind, { price: '499' })).ok)
    }
  }
  assert(!compare(simulate('fees'), simulate('fees', { charge: '48' })).ok)
  assert(!compare(simulate('extras'), simulate('extras', { postage: '14' })).ok)
  assert(!compare(simulate('extras'), simulate('extras', { wrap: '10' })).ok)
  assert(!compare(simulate('consent'), simulate('consent', { complete: false })).ok)
  assert(!compare(simulate('fees'), simulate('extras')).ok)
})
