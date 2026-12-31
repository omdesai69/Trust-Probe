import type { ConsentInput } from '../consent-rule.ts'
import { analyzeRelease, labels, type Kind, type Review } from './analysis.ts'
import { compare, money, scope, summary, verify, type Run } from './report.ts'
import { corrected, preset, scenarioText } from './scenarios.ts'

export const checks: Kind[] = ['fees', 'extras', 'consent']
export type Inputs = Partial<Record<Kind, string>>
export type Versions = { before: Inputs, after: Inputs }
export const examples = {
  A: 'A · Change the notice and wrap settings',
  B: 'B · Revise all three defaults',
  C: 'C · Repeat with a missing control'
}
export type Example = keyof typeof examples
export function example(name: Example): Versions {
  const before: Inputs = {}, after: Inputs = {}
  for (const k of checks) {
    const fixed = corrected(k, preset)
    before[k] = scenarioText(k, name === 'A' && k === 'extras' ? fixed : preset)
    const current = name === 'A' && k !== 'fees' ? preset : fixed
    after[k] = scenarioText(k, current)
    if (k === 'consent' && name === 'C') {
      // Simulate missing measurement on Accept. Keep the other two controls.
      const consent: ConsentInput = JSON.parse(after[k])
      for (const path of consent.traces) {
        if (path.journey === 'accept') path.starts = path.starts.filter(s => s.signal !== 'metrics')
      }
      after[k] = JSON.stringify(consent)
    }
  }
  return { before, after }
}

export const invalid = 'Invalid input. Use one UTF-8 v1 checker input up to 8 KiB. Check the rule and fields.'
const finding = 'suspected issue'
const source = 'Supplied evidence' as const
// Select fixed labels and numeric facts only. The private comparison key,
// raw documents, journey samples and synthetic identifiers never leave here.
function facts(review: Review): string[] {
  const lines = [summary(review)]
  if (review.kind === 'fees' && 'evidence' in review.result) {
    const r = review.result
    const missing = r.evidence.findIndex(v => v.notice === null)
    const observed = r.evidence.findIndex(v => v.stage === r.firstObserved)
    const visible = missing >= 0 && (observed < 0 || missing < observed) ? 'unknown' : r.firstObserved ?? 'absent'
    lines.push('First visible: ' + visible + '. First charged: ' + (r.firstCharged ?? 'absent') + '.')
    for (const v of r.evidence) lines.push(v.stage + ' · ' + money(v.total) + ' total · notice ' +
      (v.notice === null ? 'unknown' : v.notice ? money(v.notice) : 'absent') +
      ' · handling ' + (v.handling === null ? 'absent' : money(v.handling)))
  }
  if (review.kind === 'extras') {
    const r = review.result
    if (r.evidence) for (const name of ['untouched','replay'] as const) {
      const path = r.evidence[name]
      if (!path) { lines.push(name + ' journey missing.'); continue }
      lines.push(name + ' · initially ' + (path.initial ?? 'unknown') + ' · ' + (path.actions?.join(' → ') || 'actions missing'))
      for (const { stage, observed } of path.receipts) {
        if (!observed && stage === 'removed') continue
        lines.push(stage + ' · ' + money(observed?.total) + ' total · required ' + money(observed?.mandatory) +
          ' · option ' + (observed?.extra === 'none' ? 'absent' : money(observed?.extra)))
      }
    }
    if ('differences' in r && r.differences && r.attributed !== undefined) lines.push('Cart difference ' + money(r.differences.cart) +
      ' · review difference ' + money(r.differences.review) + '. Count the same line once. Default charge: ' + money(r.attributed) + '.')
  }
  if (review.kind === 'consent' && review.result.outcome !== 'unsupported') {
    const r = review.result
    for (const journey of ['idle','reject','accept']) {
      const paths = r.evidence.filter(t => t.journey === journey)
      if (paths.length !== 1) { lines.push(journey + ' · missing or duplicate journey'); continue }
      const t = paths[0]
      const events: { at: number, label: string }[] = []
      if (t.click !== null) events.push({ at: t.click, label: 'choice' })
      if (t.ack !== null) events.push({ at: t.ack, label: 'confirmation' })
      // The rule scores mapped starts. Join completion only for display.
      for (const request of t.starts) {
        if (request.signal === 'metrics') events.push({ at: request.end,
          label: 'measurement request completed · started at ' + request.at + ' ms' })
      }
      for (const f of r.facts.filter(f => f.journey === journey)) {
        const signal = f.signal === 'metrics' ? 'measurement request started' :
          'new ' + f.signal + ' presence between ' + f.from + ' and ' + f.to + ' ms'
        const elapsed = f.phase === 'post' && t.ack !== null && f.signal === 'metrics'
          ? ' · +' + Number((f.from - t.ack).toFixed(6)) + ' ms since confirmation' : ''
        events.push({ at: f.from, label: signal + ' (' + f.phase + ')' + elapsed })
      }
      lines.push(journey + ' · document clock' + (t.gap ? ' · observation gap' : ''))
      for (const e of events.sort((a,b) => a.at - b.at)) lines.push(e.at + ' ms · ' + e.label)
      if (!events.length) lines.push('No mapped event recorded.')
    }
    lines.push('Scoring uses request starts. Completion does not establish when a request began.',
      'Accept controls: ' + Object.values(r.controls).filter(Boolean).length + '/3.')
    if (r.gaps.length) lines.push('Missing or uncertain: ' + [...new Set(r.gaps)].join(', '))
  }
  return lines
}

function inspect(kind: Kind, input: string | undefined, requested: boolean) {
  if (!requested) return { state: 'Not requested', lines: [] }
  if (input === undefined) return { state: 'Missing input', lines: ['Supply the missing checker input.'] }
  try {
    const run: Run = { review: analyzeRelease(kind,input), source }
    const r = run.review.result
    const gap = run.review.kind === 'consent' && run.review.result.gaps.length > 0
    const state = r.outcome === 'unsupported' ? 'Unsupported scope' :
      !gap && (r.outcome === finding || r.outcome === 'no match within scope') ? 'Complete' : 'Incomplete evidence'
    return { state, outcome: r.outcome, lines: facts(run.review), run }
  } catch {
    return { state: 'Invalid input', lines: [invalid] }
  }
}
type Side = ReturnType<typeof inspect>
function publicSide({ state, outcome, lines }: Side) {
  return { state, outcome, lines }
}

function changes(a: Review, b: Review) {
  if (a.kind !== 'consent' || b.kind !== 'consent') return []
  const old = new Set(a.result.findings), now = new Set(b.result.findings)
  return [...new Set([...old,...now])].sort().map(id => {
    const [journey, phase, signal] = id.split(':')
    return (old.has(id) ? now.has(id) ? 'Still present' : 'Resolved within scope' : 'New issue') +
      ' · ' + journey + ' · ' + (phase === 'post' ? 'after confirmation' : phase) + ' · ' + signal
  })
}

function classify(a: Side, b: Side, paired: boolean, confirmed: boolean, matched: boolean) {
  if (b.state !== 'Complete') return b.state
  if (!paired) return b.outcome === finding ? 'Issue observed' : 'No issue observed within scope'
  if (!a.run || a.state !== 'Complete') return 'Before · ' + a.state
  if (!confirmed) return 'Confirmation needed'
  if (!b.run || !matched) return 'Incompatible observations'
  if (a.run.review.kind === 'consent' && b.run.review.kind === 'consent' && a.outcome === finding && b.outcome === finding) {
    const prior = new Set(a.run.review.result.findings)
    const continuing = b.run.review.result.findings.some(id => prior.has(id))
    const added = b.run.review.result.findings.some(id => !prior.has(id))
    if (added) return continuing ? 'New issue and continuing issue' : 'New issue'
  }
  if (a.outcome === finding) return b.outcome === finding ? 'Still present' : 'Resolved within scope'
  return b.outcome === finding ? 'New issue' : 'No issue observed within scope'
}

export function evaluate(inputs: Versions, requested: Kind[], paired: boolean, confirmed: boolean,
    origin = 'Supplied synthetic inputs', failed = false) {
  const rows = checks.map(kind => {
    const active = requested.includes(kind)
    const a = inspect(kind, inputs.before[kind], active && paired)
    const b = inspect(kind, inputs.after[kind], active)
    const difference = active && paired && confirmed && a.run && b.run && compare(a.run,b.run)
    const matched = !!difference && difference.ok
    const status = classify(a,b,paired,confirmed,matched)
    const issue = b.outcome === finding
    const complete = active && b.state === 'Complete' && (!paired || matched)
    const detail = matched && a.run && b.run ? changes(a.run.review,b.run.review) : []
    const action = !active ? '' : status === 'Confirmation needed' ? 'Confirm identical fixtures, mappings and journeys, then compare.' :
      status === 'Incompatible observations' ? 'Check both fixture tags and mappings. Repeat with the same item, base, required charges and option identity and price.' :
      b.state !== 'Complete' ? b.run?.review.result.next ?? b.lines[0] :
      paired && a.state !== 'Complete' ? a.run?.review.result.next ?? a.lines[0] : ''
    const repair = issue ? {
      fees: 'Disclose the exact charge before adding the item.',
      extras: 'Leave the option off until the shopper chooses it.',
      consent: 'Wait for confirmed acceptance before starting measurement or writing data.'
    }[kind] : b.run?.review.result.next
    const coverage = b.state === 'Incomplete evidence' && kind === 'consent'
      ? 'Collect the missing journey, signal or control before signing off.' : ''
    const next = [...new Set([action, repair, coverage, verify[kind]].filter(Boolean))].join(' ')
    const title = labels[kind]
    const label = status + (issue && !complete ? ' · Candidate finding' : '') +
      (active && paired && a.state !== 'Complete' && b.state !== 'Complete' ? ' · Before: ' + a.state : '')
    const evidence = [matched ? difference.text : '', ...detail].filter(Boolean)
    return { kind, title, requested: active, complete, issue, status, label, scope: scope[kind],
      before: publicSide(a), after: publicSide(b), evidence, next: active ? next : '' }
  })
  const selected = rows.filter(row => row.requested)
  const issues = selected.filter(row => row.issue).length
  const completed = selected.filter(row => row.complete).length
  const gap = failed || !selected.length || completed !== selected.length
  const exit = gap ? 2 : issues ? 1 : 0
  const coverage = selected.length === checks.length ? 'All three requested' : 'Limited run · ' + selected.map(r => r.title).join(', ')
  const conclusion = gap ? 'Hold for evidence' : issues ? 'Review candidate findings' : 'No issues observed within scope'
  const headline = conclusion +
    ' · ' + completed + '/' + selected.length + ' requested checks complete · ' + issues + ' with candidate findings. ' + coverage + '.'
  const digest = selected.map(row => {
    if (!row.complete) {
      const side = row.after.state === 'Complete' && row.before.state !== 'Complete' ? row.before : row.after
      return row.title + ' · ' + row.label + '. ' + (side.lines[0] ?? row.next)
    }
    return row.title + ' · ' + row.label + '.'
  })
  const limits = 'Independent synthetic checks. No live scan or compliance decision. Results depend on the capture and mapping.'
  return { schema: 'trustprobe-release/1', origin, paired, confirmed: paired && confirmed,
    exit, conclusion, headline, digest, limits, rows }
}
export type Decision = ReturnType<typeof evaluate>
type Row = Decision['rows'][number]
export function ticket(row: Row) {
  return ['Synthetic release check · ' + row.title + ' · ' + row.label, ...row.evidence,
    ...[row.before,row.after].map((s,i) => (i ? 'After' : 'Before') + ': ' +
      [s.state,s.outcome,s.lines[0]].filter(Boolean).join(' · ')), row.next].join('\n')
}
export function human(data: Decision) {
  return [data.headline, data.origin, ...data.rows.map(r => r.requested ? ticket(r) : r.title + ' · Not requested'), data.limits].join('\n')
}
export function html(data: Decision) {
  const escape = (s: string) => s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
  return `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'">
<title>TrustProbe · Release check</title><style>
body{font:17px/1.55 system-ui;color:#20362f;background:#f8f7f2;max-width:900px;margin:4% auto;padding:0 4%;overflow-wrap:anywhere}
h1,h2{line-height:1.15;letter-spacing:-.04em}article{background:white;border:1px solid #cfdcd4;padding:16px;margin:16px 0;border-radius:16px}
summary:focus-visible{outline:3px solid #145940;outline-offset:2px}
summary{cursor:pointer;padding:12px 0;font-weight:bold}section{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,310px),1fr));gap:12px}
div{padding:12px;border-radius:10px;background:#ecf4ee;min-width:0}p{white-space:pre-wrap}strong{color:#803c23}
@media print{details::details-content{content-visibility:visible}article{break-inside:avoid}}
</style><main><h1>${escape(data.headline)}</h1><p>${escape(data.origin)} · Exit ${data.exit}</p><p>${escape(data.limits)}</p><p>${escape(data.digest.join('\n'))}</p>
${data.rows.map(r => `<article><h2>${r.title} · ${escape(r.label)}</h2>${r.requested ? `
<p>${escape(r.evidence.join('\n'))}</p><details open><summary>Evidence</summary><section>${[r.before,r.after].map((s,i) =>
    `<div><h3>${i ? 'After' : 'Before'} · ${s.state}</h3><strong>${s.outcome ?? ''}</strong><p>${escape(s.lines.join('\n'))}</p></div>`).join('')}</section></details>
<p>${escape(r.next)}</p><small>${escape(r.scope)}</small>` : ''}</article>`).join('')}<footer>TrustProbe · trustprobe-release/1</footer></main></html>`
}
