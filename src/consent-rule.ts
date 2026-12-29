import { feeRule } from './fee-rule.ts'
import { decide } from './consent.ts'
import { journeys } from './windows.ts'
import type { Trace } from './observe.ts'

export type ConsentInput = { version: 1, support: 'top' | 'frame', traces: Trace[] }

export function consentFailure(reason: string) {
  return { outcome: 'invalid', reason, next: 'Check consent v1 fields, signal names and ordered millisecond intervals.' } as const
}

export function consentRule(isProxy: (value: unknown) => boolean) {
  const { exact } = feeRule(isProxy)

  function fields(value: unknown, keys: string) {
    return !isProxy(value) && exact(value, keys)
  }

  // Read only ordinary JSON data. Reject holes, extra properties and getters.
  function list(value: unknown) {
    if (isProxy(value) || !Array.isArray(value) || value.length > 128 ||
        Object.getPrototypeOf(value) !== Array.prototype || Reflect.ownKeys(value).length !== value.length + 1) return false
    for (let i = 0; i < value.length; i++) {
      const field = Object.getOwnPropertyDescriptor(value, i)
      if (!field?.enumerable || !Object.hasOwn(field, 'value')) return false
    }
    return true
  }

  function time(value: number) {
    return Number.isFinite(value) && value >= 0 && value <= 60000
  }

  function valid(t: Trace) {
    if (!fields(t, 'journey ready click ack samples starts gap') || !journeys.includes(t.journey) ||
        !time(t.ready) || typeof t.gap !== 'boolean' || !list(t.samples) || !list(t.starts)) return false
    if (t.click !== null && (!time(t.click) || t.click < t.ready)) return false
    if (t.ack !== null && (!time(t.ack) || t.click === null || t.ack < t.click)) return false
    if (t.journey === 'idle' && (t.click !== null || t.ack !== null)) return false
    let last = 0
    for (const s of t.samples) {
      if (!fields(s, 'at until cookie storage') || !time(s.at) || !time(s.until) ||
          s.at < last || s.until < s.at || typeof s.cookie !== 'boolean' || typeof s.storage !== 'boolean') return false
      last = s.until
    }
    for (const s of t.starts) {
      if (!fields(s, 'signal at end') || (s.signal !== 'health' && s.signal !== 'metrics') ||
          !time(s.at) || !time(s.end) || s.end < s.at) return false
    }
    return true
  }

  const invalid = () => consentFailure('Invalid consent observations')

  function checkConsent(input: unknown) {
    try {
      if (!fields(input, 'version support traces')) return invalid()
      const { version, support, traces } = input as ConsentInput
      if (version !== 1 || (support !== 'top' && support !== 'frame') ||
          !list(traces) || traces.length > (support === 'frame' ? 0 : 3) || !traces.every(valid)) return invalid()
      const evidence = structuredClone(traces)
      const decision = decide(evidence, support)
      const advice = {
        'suspected issue': 'Gate measurement requests and writes on confirmed acceptance. Check startup and rejection handlers, then recapture all three journeys.',
        'no match within scope': 'Keep the three journeys as a regression check.',
        inconclusive: 'Inspect gaps, confirm both choices and repeat with all three acceptance controls.',
        unsupported: 'Use a reviewed top-level synthetic layout.'
      }
      const outcome = decision.outcome as keyof typeof advice
      if (!Object.hasOwn(advice, outcome)) return invalid()
      return { ...decision, outcome, next: advice[outcome], support, evidence }
    } catch {
      return invalid()
    }
  }

  return checkConsent
}
