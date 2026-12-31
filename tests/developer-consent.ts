import assert from 'node:assert/strict'
import { test } from 'node:test'
import { mkdtempSync, readFileSync, rmSync, writeFileSync, readdirSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { spawnSync } from 'node:child_process'
import { windowsMs, checkConsent, type ConsentInput } from '../consent.ts'
import { collect, drawer, panel } from '../examples/consent/layouts.ts'
import { reportConsent } from '../consent-report.ts'

const clean = 'no match within scope'
const issue = 'suspected issue'
const fresh = () => collect('panel', false)

test('empty baseline must finish by readiness', () => {
  for (const key of ['cookie', 'storage'] as const) {
    const input = fresh()
    input.traces[0].samples[0][key] = true
    const result = checkConsent(input)
    assert('gaps' in result && result.gaps.includes('idle:baseline'))
  }
  for (const until of [89, 90, 91, 999, 1000]) {
    const input = fresh()
    const first = input.traces[0].samples[0]
    first.at = until === 999 ? 999 : 0
    first.until = until
    const result = checkConsent(input)
    assert('gaps' in result)
    assert.equal(result.outcome, until <= 90 ? clean : 'inconclusive')
    assert.equal(result.gaps.includes('idle:baseline'), until > 90)
    input.traces[2].starts.push({ signal: 'metrics', at: 490, end: 510 })
    assert.equal(checkConsent(input).outcome, issue)
  }
})

test('unexpected actions truncate both layouts before the first interruption', () => {
  for (const journey of ['accept', 'reject'] as const) {
    const accept = journey === 'reject'
    for (const wrong of [false, true]) {
      for (const at of [700, 500, 490]) {
        const times = [0, 490, 500, 700]
        const paths = [
          panel(journey, { opened: 90, tap: { button: wrong ? '?' : accept ? 'Allow' : 'Decline', time: 500 },
            status: { text: accept ? 'Allowed' : 'Declined', time: 600 },
            resources: [{ route: '/count', start: at, finish: 750 }],
            reads: times.map(time => ({ time, cookies: time >= 500 ? ['counter'] : [], keys: [] })) }),
          drawer(journey, { visible: 90, action: [wrong ? '?' : accept ? 'Enable' : 'Disable', 500],
            preference: [accept, 600], transfers: [[at, 750, 'view']],
            snapshots: times.map(time => [time, time >= 500, false]) })
        ]
        for (const path of paths) {
          assert(path.samples.every(sample => sample.until < 500))
          assert(path.starts.every(start => start.at < 500))
          const input = fresh()
          input.traces[journey === 'accept' ? 1 : 2] = path
          const result = checkConsent(input)
          assert('findings' in result)
          assert.equal(result.outcome, at < 500 ? issue : 'inconclusive')
          assert.deepEqual(result.findings, at < 500 ? [journey + ':pre:metrics'] : [])
        }
      }
    }
  }
})

test('an earlier preference interrupts even a recognized action before a write', () => {
  for (const at of [450, 470, 500]) {
    for (const path of [
      panel('reject', { opened: 90, tap: { button: 'Decline', time: 1100 },
        status: { text: 'Allowed', time: 470 }, resources: [{ route: '/count', start: at, finish: 1200 }],
        reads: [{ time: 0, cookies: [], keys: [] }, { time: 500, cookies: ['counter'], keys: [] }] }),
      drawer('reject', { visible: 90, action: ['Disable', 1100], preference: [true, 470],
        transfers: [[at, 1200, 'view']], snapshots: [[0, false, false], [500, true, false]] })
    ]) {
      const input = fresh()
      input.traces[2] = path
      const result = checkConsent(input)
      assert('findings' in result)
      assert.equal(result.outcome, at < 470 ? issue : 'inconclusive')
      assert.deepEqual(result.findings, at < 470 ? ['reject:pre:metrics'] : [])
    }
  }
  const paths = [
    panel('reject', { opened: 90, tap: { button: '?', time: 500 },
      status: { text: 'Allowed', time: 470 }, resources: [{ route: '/count', start: 480, finish: 710 }],
      reads: [{ time: 0, cookies: [], keys: [] }, { time: 480, cookies: [], keys: ['counted'] }] }),
    drawer('reject', { visible: 90, action: ['?', 500], preference: [true, 470],
      transfers: [[480, 710, 'view']], snapshots: [[0, false, false], [480, false, true]] })
  ]
  for (const path of paths) {
    assert.deepEqual(path.starts, [])
    assert.equal(path.samples.length, 1)
    const input = fresh()
    input.traces[2] = path
    assert.equal(checkConsent(input).outcome, 'inconclusive')
  }
})

test('runtime timing metadata stays pinned', () => {
  assert.equal(Reflect.set(windowsMs, 'before', 999), false)
  assert.deepEqual(windowsMs, { before: 1000, ackLimit: 5000, after: 1000, stageLimit: 5000 })
})

test('a 999 ms rejection cannot authorize post-reject scoring', () => {
  const input = collect('panel', true)
  const reject = input.traces[2]
  reject.click = 999
  const result = checkConsent(input)
  assert('findings' in result)
  assert.equal(result.outcome, 'inconclusive')
  assert.deepEqual(result.findings, [])
  assert.ok(result.gaps.includes('reject:timing'))
  assert.ok(result.gaps.includes('reject:unknown:metrics'))

  reject.starts.push({ signal: 'metrics', at: 998, end: 1500 })
  const limited = checkConsent(input)
  assert('findings' in limited)
  assert.equal(limited.outcome, issue)
  assert.deepEqual(limited.findings, ['reject:pre:metrics'])
  assert.deepEqual(limited.gaps, result.gaps)
})

test('stale or unordered confirmation cannot authenticate a choice or erase independent proof', () => {
  for (const time of [900, 1100]) {
    const paths = [
      panel('reject', { opened: 90, tap: { button: 'Decline', time: 1100 },
        status: { text: 'Declined', time }, resources: [{ route: '/count', start: 1300, finish: 1400 }], reads: [] }),
      drawer('reject', { visible: 90, action: ['Disable', 1100], preference: [false, time],
        transfers: [[1300, 1400, 'view']], snapshots: [] })
    ]
    for (const path of paths) {
      assert.equal(path.ack, null)
      assert.equal(path.gap, true)
      const input = fresh()
      input.traces[2] = path
      assert.equal(checkConsent(input).outcome, 'inconclusive')
      input.traces[0].starts.push({ signal: 'metrics', at: 6999, end: 7010 })
      const result = checkConsent(input)
      assert('findings' in result)
      assert.deepEqual(result.findings, ['idle:idle:metrics'])
      assert.equal(result.outcome, issue)
    }
  }
})

test('idle evidence stops before an unexpected action or preference', () => {
  const paths = [
    panel('idle', { opened: 90, tap: { button: 'Allow', time: 1200 }, status: null,
      resources: [{ route: '/count', start: 1200, finish: 1300 }],
      reads: [{ time: 1300, cookies: ['counter'], keys: [] }] }),
    drawer('idle', { visible: 90, action: null, preference: [true, 1200],
      transfers: [[1300, 1400, 'view']], snapshots: [[1300, true, false]] })
  ]
  for (const path of paths) {
    const input = fresh()
    input.traces[0] = path
    assert.equal(checkConsent(input).outcome, 'inconclusive')
    assert.deepEqual(path.samples, [])
    assert.deepEqual(path.starts, [])
  }
})

test('fixed windows, late completion and independent findings with incomplete comparisons', () => {
  for (const [at, expected] of [[1000, 'delay'], [1249, 'decision'], [2250, 'excluded']] as const) {
    const input = fresh()
    input.traces[2].starts.push({ signal: 'metrics', at, end: 2500 })
    const result = checkConsent(input)
    assert('facts' in result)
    assert.equal(result.facts.at(-1)?.phase, expected)
    assert.equal(result.outcome, clean)
  }
  const input = fresh()
  input.traces[0].starts.push({ signal: 'metrics', at: 7000, end: 7010 })
  assert.equal(checkConsent(input).outcome, clean)
  input.traces[2].starts.push({ signal: 'metrics', at: 999, end: 2500 })
  for (const traces of [[input.traces[2]], [input.traces[0], input.traces[0], input.traces[2]]]) {
    const result = checkConsent({ ...input, traces })
    assert('findings' in result)
    assert.deepEqual(result.findings, ['reject:pre:metrics'])
    assert.equal(result.outcome, issue)
    assert.ok(result.gaps.includes('accept:missing:metrics'))
  }
})

test('retained and uncertain writes cannot establish a post-reject transition', () => {
  for (const key of ['cookie', 'storage'] as const) {
    const input = fresh()
    const reject = input.traces[2]
    for (const s of reject.samples) s[key] = true
    assert.equal(checkConsent(input).outcome, 'inconclusive')
    for (const s of reject.samples) s[key] = s.at >= 1250
    const result = checkConsent(input)
    assert('gaps' in result)
    assert.ok(result.gaps.includes('reject:unknown:' + key))
    assert.equal(result.outcome, 'inconclusive')
    reject.starts.push({ signal: 'metrics', at: 1370, end: 1400 })
    assert.equal(checkConsent(input).outcome, issue)
  }
})

test('two layouts, distinct confirmation times and independent labels', () => {
  for (const layout of ['panel', 'drawer'] as const) {
    for (const send of [true, false]) {
      const input = collect(layout, send)
      const result = checkConsent(input)
      assert('findings' in result)
      assert.equal(result.outcome, send ? issue : clean)
      assert.deepEqual(result.findings, send ? ['reject:post:metrics'] : [])
      assert.deepEqual(result.controls, { metrics: true, storage: true, cookie: true })
      assert.deepEqual(result.gaps, [])
      if (layout === 'panel') assert.deepEqual(input, JSON.parse(readFileSync(
        'examples/consent/' + (send ? 'before' : 'after') + '.json', 'utf8')))
    }
  }
})

test('start attribution, essential activity and uncertain splits', () => {
  for (const [at, expected, phase] of [
    [999, issue, 'pre'], [1100, 'inconclusive', 'unknown'], [1190, clean, 'decision'],
    [1250, 'inconclusive', 'unknown'], [1251, issue, 'post'], [2250, clean, 'excluded']
  ] as const) {
    const input = fresh()
    input.traces[2].starts.push({ signal: 'metrics', at, end: 2400 })
    const result = checkConsent(input)
    assert('facts' in result)
    assert.equal(result.outcome, expected)
    assert.equal(result.facts.at(-1)?.phase, phase)
    assert(!result.facts.some(f => String(f.signal) === 'health'))
  }
})

test('each fresh write and each missing acceptance control', () => {
  for (const key of ['cookie', 'storage'] as const) {
    const input = fresh()
    const reject = input.traces[2]
    for (const sample of reject.samples.slice(-2)) sample[key] = true
    const result = checkConsent(input)
    assert('findings' in result)
    assert.deepEqual(result.findings, ['reject:post:' + key])
    reject.samples.splice(3, 2)
    assert.equal(checkConsent(input).outcome, 'inconclusive')
    const control = fresh()
    for (const sample of control.traces[1].samples) sample[key] = false
    assert.equal(checkConsent(control).outcome, 'inconclusive')
  }
})

test('coverage losses, precedence and unsupported frame', () => {
  const changes: ((t: ConsentInput['traces']) => void)[] = [
    t => { t[1].starts.pop() }, t => { t[2].ack = null }, t => { t[1].ack = null },
    t => { t[0].gap = true }, t => { t[2].samples.pop() }, t => { t[2].starts = [] },
    t => { t.pop() }, t => { t[1] = t[0] }
  ]
  for (const change of changes) {
    const input = fresh()
    change(input.traces)
    assert.equal(checkConsent(input).outcome, 'inconclusive')
  }
  const input = collect('drawer', true)
  input.traces[1].ack = null
  assert.equal(checkConsent(input).outcome, issue)
  input.support = 'frame'
  assert.equal(checkConsent(input).outcome, 'invalid')
  assert.equal(reportConsent(input).directory, null)
  input.traces = []
  assert.equal(checkConsent(input).outcome, 'unsupported')
})

test('reject malformed fields, accessors and unapproved signals without echo', () => {
  const input = fresh()
  const reject = input.traces[2]
  const getter = Object.defineProperty(fresh(), 'support', { get() { assert.fail() } })
  for (const value of [getter, null, { ...input, raw: '<script>SEED</script>' },
    { ...input, support: 'SEED' }, { ...input, version: 2 },
    ...[{ ready: NaN }, { ack: 100 }, { samples: reject.samples.toReversed() },
      { starts: [{ signal: 'SEED', at: 12, end: 18 }] }, { samples: [{ ...reject.samples[0], cookie: 'SEED' }] }]
      .map(change => ({ ...input, traces: [{ ...reject, ...change }] }))]) {
    const result = reportConsent(value)
    assert.equal(result.result.outcome, 'invalid')
    assert.equal(result.directory, null)
    assert(!JSON.stringify(result).includes('SEED'))
  }
})

test('idle, retained state, timing gaps and uncertain rejection', () => {
  const input = fresh()
  input.traces[0].starts.push({ signal: 'metrics', at: 6200, end: 6210 })
  const idle = checkConsent(input)
  assert('findings' in idle)
  assert.deepEqual(idle.findings, ['idle:idle:metrics'])
  const retained = fresh()
  for (const s of retained.traces[1].samples) s.cookie = true
  const result = checkConsent(retained)
  assert('controls' in result)
  assert.equal(result.controls.cookie, false)
  assert.equal(result.outcome, 'inconclusive')
  const missing = fresh()
  missing.traces[2].ack = null
  missing.traces[2].starts.push({ signal: 'metrics', at: 1500, end: 1530 })
  assert.equal(checkConsent(missing).outcome, 'inconclusive')
})

test('CLI codes, paired evidence, no active content or secret echo', t => {
  const cwd = mkdtempSync(join(tmpdir(), 'consent-'))
  t.after(() => rmSync(cwd, { recursive: true }))
  const root = join(cwd, '.trustprobe-consent')
  const run = (data: string, code: number, report = true) => {
    writeFileSync(join(cwd, 'input.json'), data)
    const child = spawnSync(process.execPath, [resolve('scripts/check-consent.ts'), 'input.json',
      ...(report ? ['--report'] : [])], { cwd, encoding: 'utf8' })
    assert.equal(child.status, code, child.stderr)
    assert(!/SEED|<script/i.test(child.stderr + child.stdout))
    return JSON.parse(child.stdout)
  }
  run(JSON.stringify(fresh()), 0, false)
  run('{"version":2,"version":1,' + JSON.stringify(fresh()).slice(1 + '"version":1,'.length), 2)
  run(JSON.stringify({ ...fresh(), raw: '<script>SEED</script>' }), 2)
  const seeded = fresh()
  Object.assign(seeded.traces[1].samples[0], { cookie: 'SEED_COOKIE', storage: 'SEED_STORAGE' })
  run(JSON.stringify(seeded), 2)
  run(JSON.stringify(seeded), 2, false)
  run(JSON.stringify(fresh()).replace('"health"', '"https://SEED.invalid/private"'), 2)
  assert.deepEqual(readdirSync(cwd), ['input.json'])
  const populated = { ...collect('panel', true), support: 'frame' }
  const previousFiles = readdirSync(cwd)
  assert.equal(run(JSON.stringify(populated), 2).outcome, 'invalid')
  assert.equal(run(JSON.stringify(populated), 2, false).outcome, 'invalid')
  assert.deepEqual(readdirSync(cwd), previousFiles)
  assert.deepEqual(readdirSync(cwd), ['input.json'])
  const late = fresh()
  late.traces[0].samples[0] = { ...late.traces[0].samples[0], at: 999, until: 999 }
  assert.equal(run(JSON.stringify(late), 2, false).outcome, 'inconclusive')
  const early = collect('panel', true)
  early.traces[2].click = 999
  const independent = structuredClone(early)
  independent.traces[2].starts.push({ signal: 'metrics', at: 998, end: 1500 })
  const previous = new Set<string>()
  for (const [input, code] of [[fresh(), 0], [collect('panel', true), 1], [early, 2], [independent, 1],
    [{ ...fresh(), traces: [] }, 2], [{ ...fresh(), support: 'frame', traces: [] }, 2]] as const) {
    const result = run(JSON.stringify(input), code)
    assert.deepEqual(result, checkConsent(input))
    const dir = readdirSync(root).find(name => !previous.has(name))!
    previous.add(dir)
    const json = readFileSync(join(root, dir, 'result.json'), 'utf8')
    const page = readFileSync(join(root, dir, 'report.html'), 'utf8')
    assert.deepEqual(JSON.parse(json).result, result)
    if (input === early || input === independent) {
      assert.ok(page.includes('reject:timing'))
      assert.ok(page.includes('reject:unknown:metrics'))
      assert.ok(!page.includes('reject:post:metrics'))
      assert.equal(page.includes('reject:pre:metrics'), input === independent)
    }
    assert(page.includes('<pre>' + json.replaceAll('"', '&quot;') + '</pre>'))
    assert(page.includes("default-src 'none'"))
    assert(!/SEED|<script|<iframe|https?:|src=|href=/i.test(page + json))
  }
  assert.equal(readdirSync(root).length, 6)
  rmSync(root, { recursive: true })
  writeFileSync(root, 'private placeholder')
  assert.equal(run(JSON.stringify(fresh()), 2).outcome, 'invalid')
  assert.equal(readFileSync(root, 'utf8'), 'private placeholder')
})
