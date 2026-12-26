const displayNumber = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 1 })

export function outcomeLabel(outcome: string) {
  return ({
    'no match within scope': 'No match within scope',
    'suspected issue': 'Suspected issue',
    inconclusive: 'Inconclusive',
    unsupported: 'Unsupported',
  } as Record<string, string>)[outcome] ?? 'Unrecognized outcome'
}

export function outcomeTone(outcome: string) {
  return ({
    'no match within scope': 'clean',
    'suspected issue': 'issue',
    inconclusive: 'inconclusive',
    unsupported: 'unsupported',
  } as Record<string, string>)[outcome] ?? 'unknown'
}

export function summarizeOutcomes(checks: Record<string, { outcome: string }>) {
  const outcomes = Object.values(checks).map(check => check.outcome)
  const flagged = outcomes.filter(outcome => outcome === 'suspected issue').length
  const inconclusive = outcomes.filter(outcome => outcome === 'inconclusive').length
  const unsupported = outcomes.filter(outcome => outcome === 'unsupported').length
  return {
    flagged,
    total: outcomes.length,
    label: `${flagged} of ${outcomes.length} checks flagged` +
      (inconclusive ? ` · ${inconclusive} inconclusive` : '') +
      (unsupported ? ` · ${unsupported} unsupported` : ''),
  }
}

export function formatInterval(from: number, to: number) {
  const start = displayNumber.format(from)
  if (from === to) return `${start} ms`
  const end = displayNumber.format(to)
  const suffix = start === end ? ' (distinct recorded times)' : ''
  return `${start} ms → ${end} ms${suffix}`
}
