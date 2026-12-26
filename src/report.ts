import { isDeepStrictEqual } from 'node:util'
import { decide } from './consent.ts'
import { scenario, stores, journeys } from './scenario.ts'
import type { Store, Journey } from './scenario.ts'
import type { Trace } from './observe.ts'

function check(condition: unknown): asserts condition {
  if (!condition) throw Error('Invalid evidence')
}

function time(value: number) {
  check(Number.isFinite(value) && value >= 0 && value <= 120000)
  return value
}

function flag(value: boolean) {
  check(typeof value === 'boolean')
  return value
}

function normalize(t: Trace, journey: Journey) {
  check(t.journey === journey && t.samples.length > 0 && t.samples.length <= 64 &&
    t.starts.length <= 8 && Array.isArray(t.samples) && Array.isArray(t.starts))
  const click = t.click === null ? null : time(t.click)
  const ack = t.ack === null ? null : time(t.ack)
  check(click === null || (journey !== 'idle' && click >= t.ready))
  check(ack === null || (click !== null && ack >= click))
  const samples = t.samples.map(({ at, until, cookie, storage }, i) => {
    check(time(until) >= time(at) && (!i || at >= t.samples[i - 1].until))
    return { at, until, cookie: flag(cookie), storage: flag(storage) }
  })
  const starts = t.starts.map(({ signal, at, end }) => {
    check((signal === 'health' || signal === 'metrics') && time(end) >= time(at))
    return { signal, at, end }
  }).sort((a, b) => a.at - b.at || a.signal.localeCompare(b.signal))
  return { journey, ready: time(t.ready), click, ack, samples, starts, gap: flag(t.gap) }
}

export function report(id: Store, version: string, traces: Trace[], blocked = false) {
  check(stores.includes(id) && version === '159.0.8154.6')
  check(traces.length <= journeys.length && (blocked || traces.length === journeys.length))
  const observations = traces.map((trace, i) => normalize(trace, journeys[i]))
  const consent = decide(observations)
  const status = blocked ? 'stopped' : consent.gaps.length ? 'incomplete' : 'completed'
  return {
    schema: 'report/1', producer: 'TrustProbe/0.1', status,
    browser: { engine: 'Chromium', version, revision: '1255', profile: 'desktop-1280x800-UTC-1x' },
    scope: scenario(id), observationSchema: 'observations/1', observations,
    stop: blocked ? { step: journeys[traces.length] ?? 'cleanup', reason: 'boundary-or-runtime' } : null,
    checks: { consent, pricing: { outcome: 'unsupported', reason: 'outside-consent-build' },
      basket: { outcome: 'unsupported', reason: 'outside-consent-build' } },
    interpretation: 'Confirmed observations use document milliseconds. Only eligible starts and fresh transitions qualify.',
    limits: ['named synthetic signals only', 'transient and same-presence writes may be missed',
      'no proxy, worker, fingerprint or server-side coverage', 'top-level only'],
    media: 'withheld-unreviewed-pixels',
    replay: ['npm ci', 'npx --no-install playwright install chromium --only-shell',
      'chmod +x experiments/tp-007b.py', 'npm run audit -- scenarios/' + id + '.json']
  }
}

export function verify(value: ReturnType<typeof report>) {
  const rebuilt = report(value.scope.id, value.browser.version, value.observations, value.status === 'stopped')
  check(isDeepStrictEqual(value, rebuilt))
  return JSON.stringify(rebuilt, null, 2)
}
