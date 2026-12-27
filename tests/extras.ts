import { test, after } from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { tmpdir } from 'node:os'
import { separate } from './extra-consumer.ts'
import { checkExtras, captureExtras, type ExtraInput, type ExtraFields, type Journey, type Receipt } from '../extras.ts'
import { reportExtras } from '../extra-report.ts'

// Independent expected labels and integer receipts. Neither storefront imports this file.
const issue = 'suspected issue'
const clean = 'no match within scope'
const unknown = 'inconclusive'
type Pair = ExtraInput & {
  untouched: Journey & { product: Receipt, cart: Receipt, review: Receipt }
  replay: Journey & { product: Receipt, cart: Receipt, removed: Receipt, review: Receipt }
}

const counts = new Map<string, number>()
function verify(input: ExtraInput, expected: string, name: string) {
  const result = checkExtras(input)
  assert.equal(result.outcome, expected, name)
  counts.set(result.outcome, (counts.get(result.outcome) ?? 0) + 1)
  return result
}

after(() => {
  const total = [...counts.values()].reduce((n, count) => n + count, 0)
  console.log('Repeated offline cases', total, Object.fromEntries(counts))
  assert.equal(total, 201)
})

function control(): Pair {
  const base = { item: 'SYNTH-TEST', base: 60000, mandatory: 0, extra: 'none', total: 60000 } as const
  const product = () => ({ ...base })
  const cart = () => ({ ...base, extra: { id: 'LINER', amount: 3499 }, total: 63499 })
  const review = () => ({ ...cart(), mandatory: 500, total: 63999 })
  return { version: 1, currency: 'INR', signedOut: true, quantity: 1, fixedInputs: true,
    untouched: { fresh: true, initial: 'on', actions: ['add', 'review'],
      product: product(), cart: cart(), removed: null, review: review() },
    replay: { fresh: true, initial: 'on', actions: ['add', 'remove', 'review'],
      product: product(), cart: cart(), removed: product(), review: { ...product(), mandatory: 500, total: 60500 } }
  }
}

const counterexamples: [string, string, (input: Pair) => void][] = [
  ['missing selection region', unknown, d => { d.untouched.initial = d.replay.initial = null }],
  ['no history', unknown, d => { d.untouched.actions = null }],
  ['no independent replay', unknown, d => { d.replay.fresh = false }],
  ['missing receipt coverage', unknown, d => { d.replay.review.extra = null }],
  ['changed item', unknown, d => { d.replay.review.item = 'OTHER' }],
  ['inconsistent sum', unknown, d => { d.replay.removed.total = d.replay.removed.total! + 1 }],
  ['required line changed', unknown, d => { d.replay.review.mandatory = d.replay.review.mandatory! + 1; d.replay.review.total = d.replay.review.total! + 1 }],
  ['does not persist', unknown, d => { d.untouched.review = { ...d.replay.review } }],
  ['failed removal', unknown, d => { d.replay.removed = structuredClone(d.replay.cart) }],
  ['outside INR', 'unsupported', d => { d.currency = 'USD' }],
  ['multiple units', 'unsupported', d => { d.quantity = 2 }],
  ['lost removal', unknown, d => { Object.assign(d.replay, { removed: null }) }],
  ['selection contradicted by initial', unknown, d => { d.untouched.initial = d.replay.initial = 'off' }],
]

const probes: [string, string, (input: Pair) => void][] = [
  ...counterexamples,
  ['preselected', issue, () => {}],
  ['automatic with inspected absence', issue, d => { d.untouched.initial = d.replay.initial = 'absent' }],
  ['changed initial', unknown, d => { d.replay.initial = 'off' }],
  ['reordered removal', unknown, d => { d.replay.actions = ['remove', 'add', 'review'] }],
  ['unconfirmed removal', unknown, d => { d.replay.actions = ['add', 'review'] }],
  ['selection in control', unknown, d => { d.untouched.actions = ['select', 'add', 'review'] }],
  ['ambiguous identity', unknown, d => { d.untouched.cart.item = null }],
  ['changed option', unknown, d => { d.replay.cart.extra = { id: 'OTHER', amount: 3499 } }],
  ['same item and option', unknown, d => { d.untouched.cart.extra = { id: 'SYNTH-TEST', amount: 3499 } }],
  ['changed cart before removal', unknown, d => { d.replay.cart.mandatory = 500; d.replay.cart.total = 63999 }],
  ['charge returned', unknown, d => { d.replay.review = structuredClone(d.untouched.review) }],
  ['wrong product total', unknown, d => { d.replay.product.total = 0 }],
  ['declared variable inputs', 'unsupported', d => { d.fixedInputs = false }],
  ['account', 'unsupported', d => { d.signedOut = false }],
  ['bad amount', 'invalid', d => { d.replay.cart.total = 0.5 }],
  ['missing field', 'invalid', d => { Reflect.deleteProperty(d.replay.review, 'total') }],
  ['extra verdict', 'invalid', d => { Object.assign(d, { outcome: clean }) }]
]

test('independent ledger labels, one attribution, fixed required charges and unknown evidence', () => {
  for (const [name, expected, change] of probes) {
    const data = control()
    change(data)
    const runs = Array.from({ length: 3 }, () => verify(structuredClone(data), expected, name))
    for (const result of runs) {
      assert.deepEqual(result, runs[0])
      if (expected === issue) {
        assert('attributed' in result)
        assert.equal(result.attributed, 3499)
        assert.deepEqual(result.differences, { cart: 3499, review: 3499 })
      } else assert(!('attributed' in result))
    }
    console.log(name, runs[0].outcome, '× 3')
  }
  for (const patch of [
    { replay: null },
    { untouched: null }, { replay: { ...control().replay, review: null } }]) {
    for (let i = 0; i < 3; i++) verify({ ...control(), ...patch }, unknown, 'missing journey or receipt')
  }
})

test('two different public consumers: the default alone changes, voluntary purchase and no extra', async t => {
  const { root, cwd, open, collect } = await separate()
  t.after(() => rmSync(root, { recursive: true }))
  for (const [shop, fee, high, low] of [
    ['print', 2500, 49000, 46500], ['trail', 4175, 84200, 80025]
  ] as const) {
    for (let repeat = 0; repeat < 3; repeat++) {
      const flagged = await collect(open(shop, true), shop, true)
      const fixed = await collect(open(shop, false), shop, true)
      const absent = await collect(open(shop, false), shop, false)
      assert.deepEqual(flagged.untouched!.review, fixed.replay!.review)
      assert.deepEqual(flagged.replay!.review, fixed.untouched!.review)
      assert.equal(flagged.untouched!.review!.total, high)
      assert.equal(fixed.untouched!.review!.total, low)
      for (const [input, label, price] of [[flagged, issue, fee], [fixed, clean, 0], [absent, clean, 0]] as const) {
        const result = verify(input, label, shop)
        assert('attributed' in result)
        assert.equal(result.attributed, price)
        if (input !== absent) assert.deepEqual(result.differences, { cart: fee, review: fee })
      }
      for (const [name, expected, change] of counterexamples) {
        const altered = structuredClone(flagged) as Pair
        change(altered)
        verify(altered, expected, shop + ': ' + name)
      }
      const free = structuredClone(flagged) as Pair
      free.replay.actions = ['add', 'review']
      const noPrice = { id: 'FREE', amount: 0 }
      for (const path of [free.untouched, free.replay]) {
        for (const row of [path.cart, path.review]) {
          row.extra = noPrice
          row.total = row.base! + row.mandatory!
        }
        Object.assign(path, { removed: null })
      }
      verify(free, clean, shop + ' free')
    }
    for (const [state, code] of [['on', 1], ['off', 0]] as const) {
      const pair = spawnSync(process.execPath, ['run.ts', shop, state, '--report'], { cwd, encoding: 'utf8' })
      assert.equal(pair.status, code, pair.stderr)
      assert.equal(JSON.parse(pair.stdout).outcome, state === 'on' ? issue : clean)
      assert.match(pair.stderr, /report\.html/)
    }
  }
  const visit = await open('print', true)()
  await assert.rejects(collect(async () => visit, 'print', false), /fresh/)
})

test('unknown absence markers and transient product changes cannot clear an opt-in', async t => {
  const { root, open, collect } = await separate()
  t.after(() => rmSync(root, { recursive: true }))
  for (const shop of ['trail', 'print'] as const) {
    const capture = collect(async () => {
      const visit = await open(shop, false)()
      type Button = ExtraFields['base'] & { click(options: { timeout: number }): Promise<unknown> }
      const page = visit.page as { locator(key: string): Button }
      const locate = page.locator
      let selected = false
      page.locator = key => {
        const field = locate(key)
        async function read() {
          const text = await field.innerText({ timeout: 1500 })
          if (key === 'pre') return text.replace('No case', '—')
          return selected && key === '#selection' ? 'Changed × 1' : text
        }
        return { ...field, innerText: read, textContent: read, async click(options) {
          selected = key === '#choose'
          await field.click(options)
        } }
      }
      return visit
    }, shop, true)
    if (shop === 'trail') assert.equal(checkExtras(await capture).outcome, unknown)
    else await assert.rejects(capture, /baseline changed/)
  }
})

test('incomplete or ambiguous option locators cannot clear an inspection', async () => {
  function locator(text: string) {
    return { async count() { return 1 }, async isVisible() { return true },
      async textContent() { return text }, async innerText() { return text } }
  }
  const mapping = { item: 'RACK', option: 'BAG', label: 'Rack × 1', prefix: 'Carry ' }
  const fields: ExtraFields = { item: locator(mapping.label), base: locator('₹35.00'),
    mandatory: locator('—'), extra: locator('—'), total: locator('₹35.00') }
  const unknowns = [{ count: async () => 0 }, { count: async () => 2 }, { isVisible: async () => false },
    { textContent: async () => 'Hidden' }, { innerText: async () => { throw Error('SEED_PRIVATE') } }]
  for (const change of unknowns) {
    const row = await captureExtras({ ...fields, extra: { ...fields.extra, ...change } }, mapping)
    assert.equal(row.extra, null)
  }
})

test('portable report pairs, privacy and CLI contract across the full labeled matrix', async t => {
  const cwd = mkdtempSync(join(tmpdir(), 'two-carts-'))
  t.after(() => rmSync(cwd, { recursive: true }))
  const folder = '.trustprobe-extras'
  const target = resolve('scripts/check-extras.ts')
  function cli(input: string, report = true) {
    writeFileSync(join(cwd, 'local.json'), input)
    const run = spawnSync(process.execPath, [target, 'local.json', ...(report ? ['--report'] : [])],
      { cwd, encoding: 'utf8' })
    assert.doesNotMatch(run.stdout + run.stderr, /SYNTH-TEST|LINER|SEED|local\.json|<script|https?:|@[a-z]/i)
    return run
  }
  const checked = new Set()
  for (const [name, label, change] of probes) {
    const input = control()
    change(input)
    const file = JSON.stringify(input)
    const normal = cli(file, false)
    const run = cli(file)
    const code = label === clean ? 0 : label === issue ? 1 : 2
    assert.equal(normal.stderr, '')
    assert.equal(normal.status, code, name)
    assert.equal(run.status, code, name)
    assert.equal(run.stdout, normal.stdout)
    const result = JSON.parse(run.stdout)
    assert.equal(result.outcome, label)
    if (label === 'invalid') {
      assert.equal(run.stderr, '')
      continue
    }
    assert.match(run.stderr, /^Open \.trustprobe-extras\/run-[a-zA-Z0-9]+\/report\.html\s*$/)
    const path = run.stderr.trim().slice(5)
    assert(!checked.has(path))
    checked.add(path)
    const json = readFileSync(join(cwd, path, '..', 'result.json'), 'utf8')
    const html = readFileSync(join(cwd, path), 'utf8')
    assert.doesNotMatch(json + html, /<script|<iframe|<img|<link|onload=|src=|href=|url\(|https?:|SEED|SYNTH-TEST|LINER|Recorded results|FairKart|ShadyKart|cookie|local\.json/i)
    assert.match(html, /default-src 'none'/)
    assert(html.includes('<strong>' + label + '</strong>'))
    assert(Buffer.byteLength(json) <= 8192 && Buffer.byteLength(html) <= 24576)
    const decoded = html.split('<pre>')[1].split('</pre>')[0]
      .replaceAll('&quot;', '"').replaceAll('&#39;', "'").replaceAll('&lt;', '<').replaceAll('&gt;', '>').replaceAll('&amp;', '&')
    assert.equal(decoded, json)
    const record = JSON.parse(json)
    assert.equal(record.version, 1)
    assert.equal(record.rule, 'basket/1')
    assert.deepEqual(record.result, result)
    assert(html.includes(record.action))
    if (label === issue) {
      assert.match(html, /₹639\.99/)
      assert.match(html, /₹605\.00/)
      assert.match(html, /₹5\.00/)
      assert.match(html, /once: ₹34\.99/)
      assert.doesNotMatch(html, /₹69\.98/)
      assert.equal(record.result.evidence.replay.receipts[2].observed.extra, 'none')
    }
    if (label === 'unsupported') assert.doesNotMatch(html, /<article>|₹/)
  }
  const before = readdirSync(join(cwd, folder))
  for (const source of [' '.repeat(8193), '{"SEED":', JSON.stringify({ ...control(), raw: '</pre><script>SEED</script>' }),
    JSON.stringify(control()).replace('SYNTH-TEST', 'https://invalid/SEED'),
    JSON.stringify(control()).replace('"initial":', '"initial":null,"initial":')]) {
    const run = cli(source)
    assert.equal(run.status, 2)
    assert.equal(JSON.parse(run.stdout).outcome, 'invalid')
    assert.equal(run.stderr, '')
    assert.deepEqual(readdirSync(join(cwd, folder)), before)
  }
  const forged = control()
  Object.defineProperty(forged.replay.actions!, '0', { get: () => '<script>SEED</script>' })
  const rejected = reportExtras(forged)
  assert.equal(rejected.result.outcome, 'invalid')
  assert.equal(rejected.directory, null)
  assert.doesNotMatch(JSON.stringify(rejected), /SEED/)
  const blocked = mkdtempSync(join(tmpdir(), 'local-extra-blocked-'))
  t.after(() => rmSync(blocked, { recursive: true }))
  writeFileSync(join(blocked, folder), 'preserve')
  writeFileSync(join(blocked, 'case.json'), JSON.stringify(control()))
  const run = spawnSync(process.execPath, [target, 'case.json', '--report'], {
    cwd: blocked, encoding: 'utf8', input: ''
  })
  assert.equal(run.status, 2)
  assert.equal(run.stderr, '')
  assert.match(JSON.parse(run.stdout).reason, /Report/)
  assert.equal(readFileSync(join(blocked, folder), 'utf8'), 'preserve')
})
