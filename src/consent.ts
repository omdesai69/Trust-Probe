import { journeys, windowsMs } from './windows.ts'
import type { Journey } from './windows.ts'
import type { Trace, Sample } from './observe.ts'

const { before, ackLimit, after } = windowsMs
const deadline = before + ackLimit
const horizon = deadline + after
export const names = Object.freeze(['metrics', 'cookie', 'storage'] as const)
type Signal = typeof names[number]
type Phase = 'idle' | 'pre' | 'delay' | 'decision' | 'post' | 'excluded' | 'unknown'

export function phase(t: Pick<Trace, 'journey' | 'click' | 'ack'>, at: number): Phase {
  if (at < 0 || at >= horizon) return 'excluded'
  if (t.journey === 'idle') return 'idle'
  if (at < Math.min(before, t.click ?? before)) return 'pre'
  if (t.click === null || t.click < before || t.click >= deadline) return 'unknown'
  if (at < t.click) return 'delay'
  if (t.ack === null || t.ack < t.click || t.ack >= deadline) return 'unknown'
  if (at < t.ack) return 'decision'
  return at < t.ack + after ? 'post' : 'excluded'
}

export function transition(t: Trace, key: 'cookie' | 'storage', left: Sample, right: Sample) {
  if (left[key] || !right[key]) return null
  const start = phase(t, left.at)
  return start === phase(t, right.until) ? start : 'unknown'
}

export function decide(traces: Trace[], support: 'top' | 'frame' = 'top') {
  const controls = { metrics: false, cookie: false, storage: false }
  const findings: string[] = []
  const gaps: string[] = []
  const facts: { id: string, signal: Signal, journey: Journey, phase: Phase, from: number, to: number }[] = []
  function record(journey: Journey, signal: Signal, period: Phase, from: number, to: number) {
    const id = journey + ':' + period + ':' + signal
    facts.push({ id: id + ':' + facts.length, signal, journey, phase: period, from, to })
    if (period === 'unknown') gaps.push(id)
    if (period === 'post' && journey === 'accept') controls[signal] = true
    if (period === 'idle' || period === 'pre' || (period === 'post' && journey === 'reject')) {
      findings.push(id)
    }
  }

  const supported = support === 'frame' ? [] : traces
  for (const journey of journeys) {
    const paths = supported.filter(t => t.journey === journey)
    if (paths.length !== 1) {
      gaps.push(journey + ':missing-or-duplicate')
      continue
    }
    const t = paths[0]
    const { click, ack, samples, starts } = t
    const idle = journey === 'idle'
    const verified = click !== null && click >= before && click < deadline &&
      ack !== null && ack >= click && ack < deadline
    if (t.gap || t.ready >= before || (idle ? click !== null || ack !== null : !verified)) {
      gaps.push(journey + ':timing')
    }
    if (!starts.some(s => s.signal === 'health' && s.at < before && s.end < before)) {
      gaps.push(journey + ':health')
    }
    for (const start of starts) {
      if (start.signal !== 'metrics') continue
      const ambiguous = !idle && (start.at === click || start.at === ack)
      record(journey, 'metrics', ambiguous ? 'unknown' : phase(t, start.at), start.at, start.at)
    }

    const cutoffs = idle ? [before, deadline, horizon] : [before]
    if (!idle && click !== null) cutoffs.push(click)
    if (!idle && verified && ack !== null) cutoffs.push(ack, ack + after)
    if (!samples.length || samples[0].cookie || samples[0].storage ||
        samples[0].until > t.ready || samples[0].until >= before) {
      gaps.push(journey + ':baseline')
    }
    let previous = 0
    for (const cutoff of new Set(cutoffs)) {
      // Paired samples with no intervening instrumented mutation prove state
      // through the split. A change across it is scored separately below.
      if (!samples.some(s => s.at >= previous && s.until <= cutoff && s.at < cutoff) ||
          !samples.some(s => s.at >= cutoff)) {
        gaps.push(journey + ':sample')
      }
      previous = cutoff
    }
    for (let i = 1; i < samples.length; i++) {
      const left = samples[i - 1]
      const right = samples[i]
      for (const signal of ['cookie', 'storage'] as const) {
        const period = transition(t, signal, left, right)
        if (period) record(journey, signal, period, left.at, right.until)
      }
    }
  }
  for (const name of names) if (!controls[name]) gaps.push('accept:missing:' + name)
  const outcome = support === 'frame' ? 'unsupported' : findings.length ? 'suspected issue' :
    gaps.length ? 'inconclusive' : 'no match within scope'
  return { schema: 'decision/1', rule: 'consent/1', outcome, controls, findings, gaps, facts }
}
