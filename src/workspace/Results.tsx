import type { Review } from './analysis.ts'
import { limits, money, project, report, type Run } from './report.ts'
import { windowsMs } from '../windows.ts'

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
          <p className="event" key={f.id}>{signals[f.signal]} · {f.from}{f.to !== f.from && '–' + f.to} ms · {phaseLabel[f.phase]}</p>) :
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

export function download(name: string, text: string) {
  const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }))
  const link = document.createElement('a')
  link.href = url
  link.download = name + '.json'
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export function Results({ run, before }: { run: Run, before?: Run }) {
  const data = report(run, before)
  const { verify, scope } = project(run)
  const json = JSON.stringify(data, null, 2)
  return <div className="results">
    <div className="printTitle">TrustProbe · {before ? 'Before and after' : 'Evidence report'} · v1</div>
    {'comparison' in data && <p className="change">{data.comparison}</p>}
    <div className={before ? 'pair' : ''}>
      {before && <Sheet run={before} heading="Before"/>}
      <Sheet run={run} heading={before ? 'After' : 'Result'}/>
    </div>
    <div className="notes"><h3>How to verify</h3><p>{verify}</p>
      <p>{scope} {limits}</p>
    </div>
    <div className="screen">
      <div className="actions">
        <button onClick={() => download(before ? 'trustprobe-comparison-v1' : 'trustprobe-result-v1', json)}>Download result JSON</button>
        <button onClick={() => window.print()}>Print / Save as PDF</button>
      </div>
      <details><summary>Structured result · JSON v1</summary><pre>{json}</pre></details>
    </div>
  </div>
}
