import assert from 'node:assert/strict'
import { isDeepStrictEqual } from 'node:util'
import labels from './labels.json' with { type: 'json' }
import orders from './checkout-labels.json' with { type: 'json' }
import { decide } from '../src/consent.ts'
import { reconcile } from '../src/ledger.ts'
import type { Path, Row, View } from '../src/ledger.ts'
import type { Trace } from '../src/observe.ts'
import { capture, FrameBlocked } from '../src/runner.ts'
import { checkout } from '../src/checkout.ts'
import { isolate, withBrowser } from '../src/host.ts'
import { journeys } from '../src/scenario.ts'
import { score } from './score.ts'
import type { Browser } from 'playwright'

const live = process.argv[2] === 'browser'
if (live) isolate(300000)
const cases = ['hidden','service','visible','delivery','warranty','selected','gift','bundle',
  'visiblePlus','badSum','discount','currency','account'] as const
type Case = typeof cases[number]
type Consent = 'FairKart'|'ShadyKart'|'early'|'decision'|'retained'|'broken'|'unsettled'|'silent'|'frame'

function consentInput(name: Consent): Trace[] {
  return journeys.map(journey => {
    const idle = journey === 'idle'
    const accept = journey === 'accept' && name !== 'broken' && name !== 'unsettled'
    const reject = journey === 'reject'
    const starts: Trace['starts'] = [{ signal: 'health', at: 10, end: 20 }]
    if (reject && name === 'silent') starts.push({ signal: 'health', at: 1700, end: 1750 })
    if (name === 'early') starts.push({ signal: 'metrics', at: 30, end: 50 })
    if (accept || (reject && name === 'ShadyKart')) starts.push({ signal: 'metrics', at: 1700, end: 1750 })
    const samples = [1,100,1000,1400,1500,1600,1700,2600,6000,7000].map(at => {
      const present = (name === 'retained' && at >= 100) || (accept && at >= 1700) ||
        (reject && name === 'decision' && at >= 1500)
      return { at, until: at, cookie: present, storage: present }
    })
    const gap = reject && name === 'unsettled'
    return { journey, ready: 90, gap, click: idle ? null : 1400, ack: idle || gap ? null : 1600, starts, samples }
  })
}

function orderInput(name: Case) {
  const initial = name === 'warranty' ? 'on' : name === 'selected' ? 'off' : 'absent'
  function path(mode: Path['mode']): Path {
    const views: View[] = []
    const actions: Path['actions'] = []
    function view(stage: View['stage'], removed = false) {
      const row = (id: string, type: string, amount: number): Row =>
        ({ id, type, amount, currency: 'INR', condition: type === 'quote' ? 'confirm' : 'always' })
      const product = stage === 'product'
      const review = stage === 'review'
      const lines = [row('lamp','base',100000)]
      const notices: Row[] = []
      if (name === 'visible' || name === 'visiblePlus') notices.push(row('handling','fixed',4950))
      if (name === 'delivery') {
        notices.push(row('delivery','quote',8250))
        lines.push(row('delivery','mandatory',product ? 5000 : 8250))
      }
      if (!product) {
        if (name === 'service') lines.push(row('service','mandatory',2375))
        if (!removed) {
          if (name === 'warranty' || mode === 'select') lines.push(row('warranty','optional',12525))
          if (name === 'visiblePlus' || name === 'discount') lines.push(row('protection','optional',7525))
          if (name === 'discount') lines.push(row('discount','discount',-3000))
        }
        if (name === 'gift') lines.push(row('gift','optional',0))
        if (name === 'bundle') lines.push(row('bundle','included',0))
        if (review && ['hidden','visible','visiblePlus','discount','badSum'].includes(name))
          lines.push(row('handling','mandatory',4950))
      }
      const amount = lines.reduce((sum,line) => sum + line.amount,0) + (review && name === 'badSum' ? 100 : 0)
      views.push({ stage, inputs:'fixed', confirmed:!product, lines, notices, amount,
        currency: review && name === 'currency' ? 'USD' : 'INR' })
    }
    view('product')
    if (mode === 'select') actions.push('select')
    actions.push('add','confirm')
    if (mode === 'remove') {
      view('cart')
      actions.push('remove')
    }
    view('cart', mode === 'remove')
    actions.push('review')
    view('review', mode === 'remove')
    return { mode, initial, views, actions, account:name === 'account' }
  }
  const paths = [path('untouched')]
  if (['visiblePlus','discount','warranty'].includes(name)) paths.push(path('remove'))
  if (name === 'selected') paths.push(path('select'))
  return paths
}

const counts = () => ({ TP:0, FP:0, TN:0, FN:0, inconclusive:0, unsupported:0, attempts:0, failures:0 })
const totals = { consent:counts(), pricing:counts(), basket:counts(), overall:counts() }
const scored = { consent: [] as string[], pricing: [] as string[], basket: [] as string[] }
function record(check: Exclude<keyof typeof totals,'overall'>, name:string, expected:string, actual:string, exact:boolean) {
  scored[check].push(name)
  const issue = (code:string) => !['clean','gap','unsupported'].includes(code)
  for (const row of [totals[check], totals.overall]) {
    row.attempts++
    if (!exact) row.failures++
    if (actual === 'gap') row.inconclusive++
    if (actual === 'unsupported') row.unsupported++
    if (issue(expected)) row[issue(actual) ? 'TP' : 'FN']++
    if (expected === 'clean' && issue(actual)) row.FP++
    if (expected === 'clean' && actual === 'clean') row.TN++
  }
  if (!exact) console.error('Mismatch',check,name,expected,actual)
}

async function suite(browser?: Browser) {
  for (const [key,[expected,ids]] of Object.entries(labels)) {
    const name = key.replace('-v1','') as Consent
    const traces:Trace[] = []
    let frame = !browser && name === 'frame'
    if (browser) {
      try {
        for (const journey of journeys) traces.push(await capture(browser,name,journey))
      } catch (error) {
        if (name !== 'frame' || !(error instanceof FrameBlocked)) throw error
        frame = true
      }
      assert.equal(browser.contexts().length,0)
    }
    const result = decide(frame ? [] : browser ? traces : consentInput(name), frame ? 'frame' : 'top')
    if (name === 'silent') {
      const reject = (browser ? traces : consentInput(name))[2]
      assert(reject.starts.some(entry => entry.signal === 'health' && entry.at > reject.ack!))
    }
    const facts = [...ids]
    if (name === 'early' || name === 'retained') {
      for (const journey of ['accept','reject'])
        for (const id of ids) facts.push(journey + ':pre:' + id.split(':')[2])
    }
    const codes:Record<string,string> = { 'suspected issue':'issue', 'no match within scope':'clean', inconclusive:'gap', unsupported:'unsupported' }
    record('consent',name,codes[String(expected)],codes[result.outcome],
      result.outcome === expected && isDeepStrictEqual(result.findings,facts))
  }
  for (const name of cases) {
    const value = browser ? await checkout(browser,name) : reconcile(orderInput(name))
    assert.equal(browser?.contexts().length ?? 0,0)
    assert(!JSON.stringify(value).includes('SEED_PRIVATE'))
    const actual = score(value)
    for (const [i,check] of (['pricing','basket'] as const).entries())
      record(check,name,orders[name][i],actual[i],actual[i] === orders[name][i])
  }
}

if (live) await withBrowser(suite)
else await suite()

// Freeze identities independently of iteration. Equal totals can conceal a repeated pair.
assert.deepEqual(scored.consent, ['FairKart', 'ShadyKart', 'early', 'decision', 'retained',
  'broken', 'unsettled', 'silent', 'frame'])
const expectedOrders = ['hidden', 'service', 'visible', 'delivery', 'warranty', 'selected', 'gift',
  'bundle', 'visiblePlus', 'badSum', 'discount', 'currency', 'account']
assert.deepEqual(scored.pricing, expectedOrders)
assert.deepEqual(scored.basket, expectedOrders)
const rate = (n:number,d:number) => d ? (100*n/d).toFixed(2)+'%' : 'unavailable'
for (const [check,row] of Object.entries(totals)) {
  const { TP,FP,TN,FN,inconclusive,unsupported,attempts } = row
  console.log(live ? 'browser' : 'rules',check,JSON.stringify({ ...row,
    precision:rate(TP,TP+FP), recall:rate(TP,TP+FN), inconclusiveRate:rate(inconclusive,attempts),
    unsupportedRate:rate(unsupported,attempts) }))
  assert(TP >= 2 && TN >= 2 && inconclusive && unsupported && !FP && !FN && !row.failures)
}
