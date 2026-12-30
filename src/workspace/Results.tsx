import { Transfer } from './Release'
import type { Review } from './analysis.ts'
import { limits, money, project, report, type Run } from './report.ts'
import { windowsMs } from '../windows.ts'
import { scenarioText, type Settings } from './scenarios.ts'

const phaseLabel = {
  idle: 'without a choice', pre: 'before choice', post: 'after confirmation',
  decision: 'awaiting confirmation', delay: 'before dispatch, outside pre-choice',
  unknown: 'uncertain timing', excluded: 'outside window'
}
const signals = { metrics: 'Measurement request', cookie: 'New cookie', storage: 'New storage entry' }
const titles = { idle: 'No choice', reject: 'Reject', accept: 'Accept' }

function Evidence({ review }: { review: Review }) {
  if (review.result.outcome === 'unsupported') return null
  if (review.kind === 'fees') {
    const r = review.result
    if (!('evidence' in r)) return null
    return <>
      {r.evidence.map(v => <section className="stage" key={v.stage}>
        <h4>{v.stage} <span>{money(v.total)}</span></h4>
        <p>Product {money(v.base)} · Handling {v.handling === null ? 'absent' : money(v.handling)}</p>
        <p className="muted">Notice · {v.notice === null ? 'Not observed' : v.notice ? money(v.notice) : 'Inspected and empty'}</p>
      </section>)}
    </>
  }
  if (review.kind === 'extras') {
    const r = review.result
    if (!r.evidence) return null
    return <>
      {(['untouched','replay'] as const).map(name => {
        const path = r.evidence[name]
        return <section className="stage" key={name}>
          <h4>{name === 'untouched' ? 'Untouched' : 'Replay'}</h4>
          {!path ? <p>Missing journey</p> : <>
            <p className="muted">Initially {path.initial ?? 'unknown'} · {path.actions?.join(' → ') || 'Missing actions'}</p>
            {path.receipts.map(({ stage, observed: o }) =>
              stage === 'removed' && !o ? null : <div className="row" key={stage}>
                <div><strong>{stage === 'removed' ? 'After removal' : stage}</strong>
                  {o && <p>Base {money(o.base)} · Required {money(o.mandatory)} · Extra {o.extra === 'none' ? 'absent' : money(o.extra)}</p>}
                </div><b>{money(o?.total)}</b>
              </div>)}
          </>}
        </section>
      })}
      {'attributed' in r && r.attributed !== undefined && <p className="total">Unchosen charge · {money(r.attributed)}</p>}
    </>
  }
  const r = review.result
  return <>
    {r.evidence.map((t, i) => {
      const facts = r.facts.filter(f => f.journey === t.journey)
      const duplicate = r.evidence.some(other => other !== t && t.journey === other.journey)
      return <section className="stage" key={i}>
        <h4>{titles[t.journey]} <span>{t.gap || duplicate ? 'Coverage gap' : ''}</span></h4>
        {t.journey !== 'idle' && <p className="muted">{t.click === null ? 'No click' : 'Click ' + t.click + ' ms'} · {t.ack === null ? 'No confirmation' : 'Confirmed ' + t.ack + ' ms'}</p>}
        {duplicate ? <p>Duplicate journey, excluded from scoring.</p> : facts.length ? facts.map(f =>
          <p className="event" key={f.id}>{signals[f.signal]} · {f.from}{f.to !== f.from && '–' + f.to} ms on document clock · {phaseLabel[f.phase]}</p>) :
          <p>No mapped measurement event recorded.</p>}
      </section>
    })}
    <p className="total">Accept controls · {Object.values(r.controls).filter(Boolean).length} of 3 observed</p>
    <p className="muted">Document times in ms. Pre-choice ends at {windowsMs.before} ms. Confirmation must arrive before {windowsMs.before + windowsMs.ackLimit} ms. Observe {windowsMs.after} ms after confirmation and {windowsMs.before + windowsMs.ackLimit + windowsMs.after} ms with no choice.</p>
    {r.gaps.length > 0 && <p className="warning">Gaps · {r.gaps.join(', ')}</p>}
  </>
}

function Sheet({ run, heading }: { run: Run, heading: string }) {
  const data = project(run)
  const outcome = data.result.outcome
  return <article className="sheet">
    <p className="eyebrow">{heading} · {data.title}</p>
    <h2 className={outcome === 'suspected issue' ? 'flag' : outcome === 'no match within scope' ? 'clear' : 'gap'}>{outcome}</h2>
    <p className="summary">{data.summary}</p>
    <Evidence review={run.review}/>
    <h3>Next step</h3><p>{data.result.next}</p>
    <p className="meta">{data.rule} · {data.source}</p>
  </article>
}

export function download(name: string, text: string, extension = 'json') {
  const url = URL.createObjectURL(new Blob([text], { type: extension === 'html' ? 'text/html;charset=utf-8' : 'application/json' }))
  const link = document.createElement('a')
  link.href = url
  link.download = name + '.' + extension
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

function Replay({ run, settings, paired, input }: { run: Run, settings?: Settings, input?: string, paired: boolean }) {
  const { kind, result } = run.review
  const file = 'trustprobe-' + kind + '-input-v1'
  const exit = result.outcome === 'no match within scope' ? 0 : result.outcome === 'suspected issue' ? 1 : 2
  return <details className="test">
    <summary>Turn this into a test</summary>
    <p>Save the editable synthetic {paired ? 'After' : input ? 'checkout' : 'Playground'} input. The result report below is for reading and printing.</p>
    <button className="primary" onClick={() => {
      const raw = input ?? scenarioText(kind, settings!)
      download(file, JSON.stringify(JSON.parse(raw), null, 2))
    }}>Download editable input</button>
    <h3>Use this in my tests</h3>
    <p>Place <code>{file}.json</code> in the TrustProbe source root. Run with Node 24.22.3 and npm 11.19.1.</p>
    <pre><code>npm run --silent check:{kind} -- {file}.json</code></pre>
    <p>Expect <strong>{result.outcome}</strong> (exit {exit}). Only 0 passes. A finding returns 1. Check the JSON for missing evidence, invalid input or unsupported cases on 2.</p>
    <p>Replaying a file only checks the detector. To test an application, collect fresh observations from an authorized synthetic test each time.</p>
    <a href={'./instructions.html#' + kind + '.md'}>Map fresh evidence and check the fix →</a>
  </details>
}

export function Results({ run, before, settings, editable, candidate, baseline }: { candidate?: string, baseline?: string, run: Run, before?: Run, settings?: Settings, editable?: string }) {
  const data = report(run, before)
  const { verify, scope } = project(run)
  const json = JSON.stringify(data, null, 2)
  return <div className="results">
    <div className="printTitle">TrustProbe · {before ? 'Before and after' : 'Evidence report'} · v1</div>
    {'comparison' in data && <p className="change">
      {data.before.result.outcome} → {data.after.result.outcome}<br/>{data.comparison}
    </p>}
    <div className={before ? 'pair' : ''}>
      {before && <Sheet run={before} heading="Before"/>}
      <Sheet run={run} heading={before ? 'After' : 'Result'}/>
    </div>
    <div className="notes"><h3>How to verify</h3><p>{verify}</p>
      <p>{scope} {limits}</p>
    </div>
    <div className="screen">
      <Transfer kind={run.review.kind} candidate={candidate ?? editable ?? (settings && scenarioText(run.review.kind,settings))}
        baseline={before ? baseline : undefined} origin={run.source}/>
      {(editable || (run.source === 'Playground' && settings)) && <Replay input={editable} run={run} settings={settings} paired={!!before}/>}
      {!editable && run.source === 'Supplied evidence' && <p>Imported inputs stay private. Keep your original file or use Download example input for a separate synthetic template.</p>}
      <div className="actions">
        <button onClick={() => download(before ? 'trustprobe-comparison-v1' : 'trustprobe-result-v1', json)}>Download result JSON</button>
        <button onClick={() => window.print()}>Print / Save as PDF</button>
      </div>
      <details><summary>Structured result · JSON v1</summary><pre>{json}</pre></details>
    </div>
  </div>
}
