import { labels, type Review } from './analysis.ts'
import { windowsMs } from '../windows.ts'

export type Run = { review: Review, source: 'Playground' | 'Generated example' | 'Supplied evidence' }
const rules = { fees: 'mandatory-handling/1', extras: 'basket/1', consent: 'consent/1' }
export const scope = {
  fees: 'One fixed handling fee on a signed-out, single-item INR checkout. Other charges and layouts are outside this check.',
  extras: 'One optional line, one signed-out item in INR and two fresh journeys. This check cannot establish customer intent.',
  consent: 'Top-level idle, Accept and Reject journeys. Only mapped starts and fresh presence changes count. Server activity, other keys and changes between samples can be missed.'
}
export const verify = {
  fees: 'Recheck the same product, cart and review. Inspect each notice region and add the line items independently.',
  extras: 'Repeat with fixed prices and fresh sessions. Compare untouched totals with removal or deliberate selection at cart and review.',
  consent: 'Repeat all three journeys. Verify each acknowledgment, full observation windows and all three Accept controls.'
}
export const limits = 'Synthetic evidence only. No site was visited. Capture accuracy and legal compliance are unverified.'

export function money(n: number | null | undefined) {
  if (n == null) return 'Unknown'
  const digits = Math.abs(n).toString().padStart(3, '0')
  return (n < 0 ? '−' : '') + '₹' + BigInt(digits.slice(0, -2)).toLocaleString('en-IN') + '.' + digits.slice(-2)
}

function explainGap(code: string) {
  const [path, reason, signal] = code.split(':')
  const name = path === 'idle' ? 'No choice' : path === 'accept' ? 'Accept' : 'Reject'
  const missing = signal === 'metrics' ? 'a measurement request' : signal === 'cookie' ? 'a new cookie' : 'a new storage entry'
  switch (reason) {
    case 'missing-or-duplicate': return name + ' needs exactly one journey.'
    case 'timing': return name + ' lacks verified timing or full coverage.'
    case 'health': return name + ' lacks a completed early health request.'
    case 'baseline': return name + ' lacks a verified empty starting sample.'
    case 'sample': return name + ' needs samples on both sides of each time boundary.'
    case 'missing': return 'Accept did not confirm ' + missing + '.'
    case 'unknown': return name + ' has uncertain timing for ' + missing + '.'
    default: return 'Review the coverage gaps.'
  }
}

export function summary(review: Review) {
  const r = review.result
  if (r.outcome === 'unsupported') return review.kind === 'consent'
    ? 'This check cannot follow consent controls inside a frame.'
    : 'This checkout falls outside the fixed, single-item, signed-out INR check.'
  if (r.outcome === 'inconclusive' && 'reason' in r) {
    if (review.kind === 'fees' && 'evidence' in review.result) {
      const missing = review.result.evidence.find(v => v.notice === null)
      if (missing) return 'The ' + missing.stage + ' notice area was not observed. Inspect it even if it looks empty.'
    }
    if (review.kind === 'extras' && review.result.evidence?.replay?.actions === null)
      return 'The second shopper’s actions are missing. Record whether they selected or removed the extra.'
    return 'Not enough evidence. ' + r.reason
  }
  if (review.kind === 'fees' && 'evidence' in review.result) {
    const { evidence, firstObserved, firstCharged } = review.result
    if (!firstCharged) return 'No handling fee appeared on these receipts.'
    const value = money(evidence[2].handling)
    if (r.outcome === 'suspected issue') return 'The total rose by ' + value + ' at ' + firstCharged + ' without earlier notice.'
    if (firstCharged === 'product') return 'The product price already included ' + value + ' in handling.'
    return 'The ' + value + ' fee was visible at ' + firstObserved + ' before it entered the total at ' + firstCharged + '.'
  }
  if (review.kind === 'extras' && 'attributed' in review.result) {
    if (review.result.attributed) return 'The untouched checkout includes ' + money(review.result.attributed) +
      ' without a choice. Removing the extra confirms one charge at both cart and review.'
    return 'differences' in review.result ? 'Only the shopper who chose the extra paid for it.' : review.result.reason
  }
  if (review.kind === 'consent') {
    const { facts, gaps } = review.result
    const coverage = [...new Set(gaps.map(code => {
      const path = review.result.evidence.find(t => code === t.journey + ':timing')
      if (!path || path.journey === 'idle') return explainGap(code)
      const name = path.journey === 'reject' ? 'Reject' : 'Accept'
      if (path.click === null) return name + ' has no recorded click.'
      if (path.ack === null) return name + ' has no recorded confirmation.'
      if (path.gap) return name + ' observation coverage was incomplete.'
      return explainGap(code)
    }))].join(' ')
    if (r.outcome === 'inconclusive') return 'Not enough evidence. ' + coverage
    const when = new Set<string>()
    for (const f of facts) {
      if (f.phase === 'idle' || f.phase === 'pre') when.add('before a choice')
      if (f.journey === 'reject' && f.phase === 'post') when.add('after confirmed rejection')
    }
    const start = facts.find(f => f.journey === 'reject' && f.signal === 'metrics' && f.phase === 'post')
    const ack = review.result.evidence.find(t => t.journey === 'reject')?.ack
    const elapsed = start && ack != null && Number.isSafeInteger(start.from) && Number.isSafeInteger(ack)
      ? ' The request started at ' + start.from + ' ms on the document clock, ' + (start.from - ack) + ' ms after confirmation.' : ''
    return (when.size ? 'Measurement was observed ' + [...when].join(' and ') + '.' + elapsed :
      'No measurement was observed during the idle, pre-choice or confirmed rejection windows.') +
      (coverage ? ' ' + coverage : '')
  }
  return 'Review the observations below.'
}

export function comparable({ review }: Run) {
  const { outcome } = review.result
  return !!review.key && (outcome === 'suspected issue' || outcome === 'no match within scope') &&
    (review.kind !== 'consent' || !review.result.gaps.length)
}

export function compare(before: Run, after: Run) {
  const a = before.review, b = after.review
  if (!comparable(before) || !comparable(after))
    return { ok: false, text: 'Comparison unavailable. Missing coverage cannot show a fix. Repeat with complete evidence, verified controls and an identifiable charge where applicable.' }
  if (before.source !== after.source || a.kind !== b.kind || a.key !== b.key)
    return { ok: false, text: 'Use the same source, rule, item, base price, option and charge amounts. Clear Before to start a different case.' }
  let text = ''
  if (a.kind === 'fees' && b.kind === 'fees' && 'evidence' in a.result && 'evidence' in b.result) {
    text = 'The review total stays at ' + money(b.result.evidence[2].total) +
      '. First visible · ' + (a.result.firstObserved ?? 'absent') + ' → ' + (b.result.firstObserved ?? 'absent') +
      '. First charged · ' + (a.result.firstCharged ?? 'absent') + ' → ' + (b.result.firstCharged ?? 'absent') + '.'
  }
  if (a.kind === 'extras' && b.kind === 'extras' &&
      'attributed' in a.result && 'attributed' in b.result && a.result.attributed !== undefined && b.result.attributed !== undefined) {
    const drop = a.result.attributed - b.result.attributed
    text = drop > 0 ? 'The untouched checkout costs ' + money(drop) + ' less. Required charges stay the same.' :
      drop < 0 ? 'The untouched checkout costs ' + money(-drop) + ' more with the paid default.' : 'The attributed charge is unchanged.'
  }
  if (a.kind === 'consent' && b.kind === 'consent') {
    const count = (list: string[]) => list.filter(x => x.startsWith('reject:post:')).length
    text = 'Signals after confirmed rejection · ' + count(a.result.findings) + ' → ' + count(b.result.findings) +
      '. All flagged events · ' + a.result.findings.length + ' → ' + b.result.findings.length + '. Check the document times below.'
  }
  return { ok: true, text: text + ' Both checks have complete coverage within scope.' }
}

// Project explicitly. Private compatibility keys and editor state never enter a report.
export function project(run: Run) {
  const { kind, result } = run.review
  return { rule: rules[kind], title: labels[kind], source: run.source, scope: scope[kind],
    ...(kind === 'consent' ? { windowsMs } : { unit: 'integer paise for supported INR receipts' }),
    summary: summary(run.review), result, verify: verify[kind] }
}
export function report(run: Run, before?: Run) {
  const header = { schema: 'trustprobe-workspace/1', limits }
  if (!before) return { ...header, check: project(run) }
  const difference = compare(before, run)
  if (!difference.ok) throw Error('Incompatible observations')
  return { ...header, comparison: difference.text, before: project(before), after: project(run) }
}
