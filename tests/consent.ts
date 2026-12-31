import assert from 'node:assert/strict'
import { test } from 'node:test'
import labels from './labels.json' with { type: 'json' }
import { decide, phase, transition } from '../src/consent.ts'
import { journeys, stores, windowsMs } from '../src/scenario.ts'
import { capture } from '../src/runner.ts'
import { isolate, withBrowser } from '../src/host.ts'
import { report, verify, html } from '../src/report.ts'
import type { Sample, Trace } from '../src/observe.ts'

// Re-enter before registering tests so the parent never exits from an active test.
const variants = [...stores, 'early', 'decision', 'retained', 'broken', 'unsettled',
  'writes', 'late', 'silent'] as const
const { before, ackLimit, after, stageLimit } = windowsMs
const journeyBudget = before + ackLimit + after + stageLimit
if (process.platform === 'linux') isolate(30000 + variants.length * journeys.length * journeyBudget)

function sample(at: number, present = false): Sample {
  return { at, until: at, cookie: present, storage: present }
}

function clean(): Trace[] {
  return journeys.map(journey => {
    const idle = journey === 'idle'
    const accept = journey === 'accept'
    return {
      journey, ready: 90, gap: false, click: idle ? null : 1400, ack: idle ? null : 1600,
      samples: [sample(1), sample(1000), sample(1400), sample(1600), sample(1700, accept),
        sample(2600, accept), sample(6000, accept), sample(7000, accept)],
      starts: [{ signal: 'health', at: 10, end: 20 },
        ...(accept ? [{ signal: 'metrics' as const, at: 1700, end: 1800 }] : [])]
    }
  })
}

test('invalid choices cannot supply post findings or controls, even with later activity', () => {
  for (const [click, ack] of [[999, 1250], [6000, 6050], [6001, 6050],
    [5999, 6000], [1400, 6001], [1400, null], [null, null]] as const) {
    for (const journey of ['accept', 'reject'] as const) {
      const traces = clean()
      const path = traces.find(t => t.journey === journey)!
      path.click = click
      path.ack = ack
      const at = (ack ?? 1600) + 100
      path.starts = [path.starts[0], { signal: 'metrics', at, end: at + 50 }]
      path.samples = [sample(1), sample(at - 50), sample(at, true)]
      const result = decide(traces)
      assert.equal(result.outcome, 'inconclusive')
      assert.deepEqual(result.findings, [])
      assert.ok(result.gaps.includes(journey + ':timing'))
      for (const key of ['metrics', 'cookie', 'storage'] as const) {
        assert.ok(result.gaps.includes(journey + ':unknown:' + key))
        assert.equal(result.controls[key], journey === 'reject')
      }
    }
  }
})

test('opening dispatch and final timely acknowledgment keep the original post window', () => {
  for (const [click, ack] of [[1000, 1200], [1001, 1200], [5998, 5999]] as const) {
    const traces = clean()
    const [, accept, reject] = traces
    for (const path of [accept, reject]) {
      path.click = click
      path.ack = ack
      path.samples = [...new Set([1, 1000, click, ack, ack + 1, ack + 1000])]
        .map(at => sample(at, path === accept && at > ack))
      path.starts = [path.starts[0], { signal: 'metrics', at: ack + 1000, end: ack + 1010 }]
    }
    accept.starts.push({ signal: 'metrics', at: ack + 999, end: ack + 1010 })
    const result = decide(traces)
    assert.deepEqual(result.controls, { metrics: true, cookie: true, storage: true })
    assert.deepEqual(result.gaps, [])
    assert.equal(result.outcome, 'no match within scope')
    reject.starts.push({ signal: 'metrics', at: ack + 999, end: ack + 1010 })
    for (const s of reject.samples) s.cookie = s.storage = s.at > ack
    assert.deepEqual(decide(traces).findings, ['reject:post:metrics', 'reject:post:cookie', 'reject:post:storage'])
  }
})

test('early dispatch truncates pre-choice proof and preserves separate evidence', () => {
  const traces = clean()
  const [, accept, reject] = traces
  reject.click = 999
  for (const at of [999, 1000, 1600, 1700]) reject.starts.push({ signal: 'metrics', at, end: 2000 })
  reject.samples = [sample(1), sample(998), sample(999, true)]
  assert.equal(decide(traces).outcome, 'inconclusive')
  reject.samples.splice(1, 0, sample(997, true))
  reject.starts.push({ signal: 'metrics', at: 998, end: 2000 })
  const result = decide(traces)
  assert.deepEqual(result.findings, ['reject:pre:metrics', 'reject:pre:cookie', 'reject:pre:storage'])
  assert.ok(result.gaps.includes('reject:timing'))
  assert.equal(result.outcome, 'suspected issue')

  accept.click = 999
  const independent = decide([traces[0], accept, clean()[2]])
  assert.equal(independent.outcome, 'inconclusive')
  const validReject = clean()[2]
  validReject.starts.push({ signal: 'metrics', at: 1700, end: 1800 })
  const limited = decide([traces[0], accept, validReject])
  assert.deepEqual(limited.findings, ['reject:post:metrics'])
  assert.ok(limited.gaps.includes('accept:timing'))
  assert.equal(limited.outcome, 'suspected issue')
})

test('fixed splits, excluded endpoints, uncertainty and late completion', () => {
  const traces = clean()
  const [idle, accept, reject] = traces
  assert.deepEqual([6999, 7000].map(at => phase(idle, at)), ['idle', 'excluded'])
  assert.deepEqual([999, 1000, 1400, 1600, 2600].map(at => phase(reject, at)),
    ['pre', 'delay', 'decision', 'post', 'excluded'])
  for (const at of [1000, 1500, 2600]) reject.starts.push({ signal: 'metrics', at, end: 3000 })
  assert.equal(decide(traces).outcome, 'no match within scope')
  assert.equal(decide([], 'frame').outcome, 'unsupported')
  const populated = structuredClone(traces)
  populated[0].starts.push({ signal: 'metrics', at: 490, end: 500 })
  assert.deepEqual(decide(populated, 'frame'), decide([], 'frame'))
  for (const change of [{ click: 6000 }, { ack: 6000 }, { ack: null }, { gap: true },
    { samples: [sample(1), sample(2601)] }, { samples: [sample(2601)] }, { starts: [] }, { click: 999 }]) {
    assert.equal(decide([idle, accept, { ...reject, ...change }]).outcome, 'inconclusive')
  }
  reject.starts.push({ signal: 'metrics', at: 1600, end: 1800 })
  assert.equal(decide(traces).outcome, 'inconclusive')
  reject.starts.push({ signal: 'metrics', at: 999, end: 2000 })
  assert.deepEqual(decide(traces).findings, ['reject:pre:metrics'])
})

test('decision writes, straddles and retained state for each signal', () => {
  for (const key of ['cookie', 'storage'] as const) {
    const traces = clean()
    const [, accept, reject] = traces
    assert.equal(transition(reject, key, sample(1450), sample(1500, true)), 'decision')
    assert.equal(transition(reject, key, sample(1500), sample(1700, true)), 'unknown')
    assert.equal(transition(reject, key, sample(1610), sample(1700, true)), 'post')
    assert.equal(transition(reject, key, sample(1500, true), sample(1700, true)), null)
    reject.samples = [sample(1), sample(1000), sample(1400), sample(1500), sample(1700, true), sample(2600, true)]
    assert.equal(decide(traces).outcome, 'inconclusive')
    assert.deepEqual(decide(traces).findings, [])
    accept.samples.splice(1, 0, sample(990), sample(995))
    for (const s of accept.samples) s[key] = s.at >= 995
    const scored = decide(traces)
    assert.equal(scored.controls[key], false)
    assert.equal(scored.controls.metrics, true)
    assert.ok(scored.gaps.includes('accept:missing:' + key))
    assert.equal(scored.outcome, 'suspected issue')
  }
})

test('reconstruct safe evidence and reject tampering', () => {
  const traces = clean()
  Object.assign(traces[0].samples[0], { secret: 'SEED_PRIVATE' })
  const value = report(stores[0], '159.0.8154.6', traces)
  const json = verify(value)
  assert.doesNotMatch(html(value), /SEED_PRIVATE|<script|<img|href(?!="#replay")|src=/i)
  assert.throws(() => html({ ...value, steps: ['SEED_PRIVATE'] }))
  assert.doesNotMatch(json, /SEED_PRIVATE|127\.0\.0\.1:\d+|<script|Set-Cookie/i)
  assert.equal(verify(JSON.parse(json)), json)
  const edited = report(stores[0], '159.0.8154.6', traces)
  Reflect.set(edited.scope.inputs, 'sku', 'TEST-EDIT')
  assert.throws(() => verify(edited))
  assert.throws(() => html(edited))
  Reflect.set(edited.scope.journeys, 'length', 2)
  assert.equal(verify(report(stores[0], '159.0.8154.6', traces)), json)
  assert.equal(decide(traces.slice(0, 2)).outcome, 'inconclusive')
  assert.throws(() => verify(Object.assign({}, value, { secret: 'SEED_PRIVATE' })))
  value.checks.consent.facts[0].id = 'bad'
  assert.throws(() => verify(value))
  assert.throws(() => report(stores[0], 'unknown', traces))
  assert.equal(report(stores[0], '159.0.8154.6', [], true).checks.consent.outcome, 'inconclusive')
})

test('Linux observations against frozen labels', { skip: process.platform !== 'linux' }, async () => {
  await withBrowser(async browser => {
    for (const variant of variants) {
      console.log('Observing', variant)
      const traces: Trace[] = []
      for (const journey of journeys) traces.push(await capture(browser, variant, journey))
      const result = decide(traces)
      const label = labels[(variant + '-v1') as keyof typeof labels] ?? labels[variant as keyof typeof labels]
      if (variant === 'early' || variant === 'retained') {
        // These two labels name idle facts. The same page also loads before both clicks.
        const idle = result.findings.filter(id => id.startsWith('idle:'))
        assert.deepEqual([result.outcome, idle], label)
        const signals = variant === 'early' ? ['metrics'] : ['cookie', 'storage']
        assert.deepEqual(result.findings, [
          ...idle, ...signals.map(s => 'accept:pre:' + s), ...signals.map(s => 'reject:pre:' + s)
        ])
      } else if (label) {
        assert.deepEqual([result.outcome, result.findings], label)
      }
      if (variant === 'decision') {
        // Replay the same browser observations after losing the decision samples.
        const reject = traces[2]
        const crossing = reject.samples.filter(s => s.at < reject.click! || s.at >= reject.ack!)
        const partial = decide([traces[0], traces[1], { ...reject, samples: crossing }])
        assert.equal(partial.outcome, 'inconclusive')
        assert.deepEqual(partial.findings, [])
        assert.ok(partial.gaps.includes('reject:unknown:cookie'))
        assert.ok(partial.gaps.includes('reject:unknown:storage'))
        assert.deepEqual(result.facts.filter(f => f.journey === 'reject').map(f => f.phase), ['decision', 'decision'])
      }
      if (variant === 'retained') assert.deepEqual(result.controls, { metrics: true, cookie: false, storage: false })
      if (variant === 'writes') assert.deepEqual(result.findings,
        ['reject:post:metrics', 'reject:post:cookie', 'reject:post:storage'])
      if (variant === 'late') {
        const start = traces[2].starts.find(s => s.signal === 'metrics')!
        assert.ok(start.at < 1000 && start.end > traces[2].ack!)
        assert.ok(result.findings.includes('reject:pre:metrics'))
        assert.ok(!result.findings.includes('reject:post:metrics'))
      }
      if (variant === 'silent') assert.equal(result.outcome, 'no match within scope')
      console.log(variant, result.outcome, result.findings, result.gaps)
    }
  })
})
