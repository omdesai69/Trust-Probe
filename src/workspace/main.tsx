import { useState, useRef, useLayoutEffect } from 'react'
import { flushSync } from 'react-dom'
import { createRoot } from 'react-dom/client'
import { analyze, InputError, labels, type Kind } from './analysis.ts'
import { corrected, preset, scenarioText, type Settings } from './scenarios.ts'
import { comparable, compare, summary, type Run } from './report.ts'
import { Controls, Importer } from './Controls'
import { Results } from './Results'
import { Lab } from './Lab'
import { Guide } from './Guide'
import { Release } from './Release'
import './styles.css'

type Saved = Run & { settings?: Settings, input?: string }
function play(kind: Kind, settings: Settings): Saved {
  return { review: analyze(kind, scenarioText(kind, settings)), source: 'Playground', settings }
}

function Experiment({ kind, developer }: { kind: Kind, developer: boolean }) {
  const [settings, set] = useState(preset)
  const [run, show] = useState<Saved | undefined>(() => developer ? undefined : play(kind, preset))
  const [before, save] = useState<Saved>()
  const [paired, pair] = useState(false)
  const [verified, confirm] = useState(false)
  const [error, fail] = useState('')
  const [importId, resetImport] = useState(0)
  const output = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    if (paired) {
      output.current?.focus({ preventScroll: true })
      output.current?.scrollIntoView({ block: 'start' })
    }
  }, [paired])
  function invalidate() {
    show(undefined)
    pair(false)
    fail('')
    confirm(false)
  }
  function attempt(evaluate: () => Saved) {
    // Commit the result before moving focus. A later frame can steal the next Tab.
    flushSync(() => {
      invalidate()
      try { show(evaluate()) }
      catch (e) { fail(e instanceof InputError ? e.message : 'Check the selected rule and input fields.') }
    })
    if (matchMedia('(max-width: 800px)').matches) output.current?.focus()
  }
  function clear() {
    invalidate()
    save(undefined)
  }
  const change = before && run && before !== run ? compare(before, run) : undefined
  const supplied = run?.source === 'Supplied evidence'
  // Never manufacture missing observations or compare a correction to an older saved case.
  const fix = run && !developer && (!before || before === run) &&
    run.review.result.outcome === 'suspected issue' && comparable(run)
  return <div className={'experiment' + (paired ? ' comparing' : '')}>
    {fix && <div className="starter screen">
      <p>{summary(run.review)}</p>
      <button className="primary" onClick={() => {
        const next = corrected(kind, settings)
        const after = play(kind, next)
        save(run)
        set(next)
        show(after)
        pair(compare(run, after).ok)
      }}>Try a corrected version</button>
    </div>}
    <section className="editor screen">
      <div hidden={paired}>
        {developer ? <Importer key={importId} kind={kind} invalidate={invalidate} clear={clear}
          run={(text, example) => attempt(() => ({ review: analyze(kind, text), input: text, source: example ? 'Generated example' : 'Supplied evidence' }))}/> :
          <form onSubmit={e => { e.preventDefault(); attempt(() => play(kind, settings)) }}>
            <Controls kind={kind} s={settings} edit={s => { invalidate(); set(s) }}/>
            <div className="actions">
              <button className="primary">Run check</button>
              <button type="button" onClick={() => { clear(); set(preset); show(play(kind, preset)) }}>Reset</button>
              <button type="button" className="link" onClick={clear}>Clear results</button>
            </div>
          </form>}
      </div>
      {before && <div className="memory">
        <strong role="status">Before saved · {before.review.result.outcome}</strong>
        {!paired && <p>{developer ? 'Load a second input and run analysis.' : 'Change a setting and run again.'}</p>}
        <div className="actions">
          <button onClick={() => {
            invalidate()
            resetImport(n => n + 1)
            if (before.settings) set(before.settings)
            show(before)
            save(undefined)
          }}>Restore Before</button>
          <button onClick={() => { save(undefined); pair(false) }}>Clear Before</button>
          {paired && <button onClick={() => { resetImport(n => n + 1); set(preset); clear() }}>Clear all</button>}
        </div>
      </div>}
    </section>
    <div ref={output} className="output" tabIndex={-1} aria-label="Analysis">
      {error && <p role="alert">{error} {developer && 'Check the selected rule and use the example input as a template.'}</p>}
      {!run && !error && <p role="status" className="pending">{developer ?
        'Choose an input or load an example to see the finding here.' : 'No current result. Run the check for these settings.'}</p>}
      {run && <>
        <div className="screen">
          <p className="sr-only" role="status">{run.source} · {run.review.result.outcome}{paired && ' · Comparing Before and After'}</p>
          {change && !change.ok && <p className="warning" role="status">{change.text}</p>}
          {change?.ok && supplied && !paired && <label className="toggle">
            <input type="checkbox" checked={verified} onChange={e => { confirm(e.target.checked); pair(false) }}/>
            Both captures use the same test, fixed inputs and mappings.
          </label>}
          <div className="actions tools">
            {!before && comparable(run) && <button onClick={() => save(run)}>Save as Before</button>}
            {change?.ok && <button className="primary" disabled={supplied && !verified}
              onClick={() => pair(!paired)}>{paired ? 'Show After only' : 'Compare'}</button>}
          </div>
        </div>
        <Results run={run} before={paired ? before : undefined} settings={run.settings} candidate={run.input} baseline={before?.input ?? (before?.settings && scenarioText(kind,before.settings))}/>
      </>}
    </div>
  </div>
}

function Workspace() {
  const developer = location.hash === '#evidence'
  const [kind, select] = useState<Kind>('fees')
  const shop = location.hash === '#shop'
  const release = location.hash === '#release'
  const guide = location.hash === '#guide'
  return <>
    <header className="screen"><nav>
      <a className="brand" href="./">TrustProbe</a>
      <a href="./">Recorded checkouts</a>
      <a href={developer ? './workspace.html' : './workspace.html#evidence'}>{developer ? 'Playground' : 'Check your own evidence'}</a>
    </nav></header>
    <main>
      {release ? <Release/> : shop ? <Lab/> : guide ? <Guide/> : <>
      <div className="lead screen">
        <p className="eyebrow">Local only · No upload or live scan</p>
        <h1>{developer ? 'Check your own evidence' : 'Playground'}</h1>
        <p>{developer ? 'Analyze a v1 detector input in this tab. Switching checks clears your data.' :
          'Start with a sample problem. Try the correction or change the details and run your own check.'}</p>
        <a className="releaseLink" href="#release">Check a release</a>{developer && <span> · </span>}
        {developer && <a href="#guide">Check my test checkout without JSON</a>}
        <div className="tabs" role="group" aria-label="Choose a check">
          {(Object.keys(labels) as Kind[]).map(k => <button key={k} aria-pressed={kind === k}
            onClick={() => select(k)}>{labels[k]}</button>)}
        </div>
      </div>
      <Experiment key={kind} kind={kind} developer={developer}/>
      </>}
    </main>
  </>
}

const root = createRoot(document.getElementById('root')!)
function render() { root.render(<Workspace key={location.hash}/>) }
render()
window.addEventListener('hashchange', render)
window.addEventListener('pagehide', () => flushSync(() => root.render(null)))
window.addEventListener('pageshow', e => { if (e.persisted) render() })
window.addEventListener('dragover', e => e.preventDefault())
window.addEventListener('drop', e => e.preventDefault())
