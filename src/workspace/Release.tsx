import { useLayoutEffect, useRef, useState } from 'react'
import { labels, limit, type Kind } from './analysis.ts'
import { checks, evaluate, example, examples, html, invalid, ticket, type Decision, type Example, type Versions } from './decision.ts'
import { download } from './Results'

type Draft = { inputs: Versions, selected: Kind[], paired: boolean, origin: string }
function blank(): Draft {
  return { inputs: { before: {}, after: {} }, selected: checks, paired: true, origin: 'Local synthetic observations' }
}

// The hash contains only a route. Consume the transfer exactly once.
let transfer: Draft | undefined
const checkoutOrigin = 'Checkout Lab · Generated controls'
type Controls = Record<'fees' | 'extras', { input: string }>
function checkoutInputs(controls: Controls) {
  return { fees: controls.fees.input, extras: controls.extras.input }
}

export function CheckoutTransfer({ current, prior }: { current: Controls, prior?: Controls }) {
  return <button className="primary" onClick={() => {
    transfer = { selected: ['fees', 'extras'], paired: !!prior, origin: checkoutOrigin,
      inputs: { before: prior ? checkoutInputs(prior) : {}, after: checkoutInputs(current) } }
    location.hash = 'release'
  }}>{prior ? 'Compare both checks' : 'Check both defaults'}</button>
}

function ReplayControls({ inputs, paired }: Pick<Draft, 'inputs' | 'paired'>) {
  const sides = paired ? ['before', 'after'] as const : ['after'] as const
  const files = sides.flatMap(side => (['fees', 'extras'] as const).map(kind => ({
    name: side + '-' + kind,
    flag: '--' + (side === 'before' ? 'before-' : '') + kind,
    raw: inputs[side][kind]!
  })))
  const args = files.map(file => file.flag + ' ' + file.name + '.json').join(' ')
  return <details className="test">
    <summary>Reproduce both checks locally</summary>
    <p>Save each generated input in Trust-Probe in the extracted kit or in the source root. Keep these names. Run this command there with Node 24.22.3. No install needed.</p>
    <div className="actions">{files.map(file =>
      <button key={file.name} onClick={() => download(file.name,file.raw)}>{file.name}.json</button>)}</div>
    <pre><code>node scripts/check-release.ts --only fees,extras {args}{paired && ' --confirm'} --report</code></pre>
    <p>Only 0 passes these checks. 1 means findings and 2 means a gap or error. Open the newly printed HTML path. Reports are outputs.</p>
    <p>Replay scores saved inputs. To test your own update, replace each file with fresh authorized synthetic observations.
      Verify each pair before using --confirm. See the <a href="./instructions.html#fees.md">fee</a> and <a href="./instructions.html#extras.md">extra</a> mapping guides.</p>
  </details>
}

export function Transfer({ kind, candidate, baseline, origin }: {
  kind: Kind, candidate?: string, baseline?: string, origin: string
}) {
  if (!candidate) return null
  return <button onClick={() => {
    transfer = { selected: [kind], paired: baseline !== undefined, origin: origin + ' · workspace handoff',
      inputs: { before: baseline ? { [kind]: baseline } : {}, after: { [kind]: candidate } } }
    location.hash = 'release'
  }}>Check in release</button>
}

function Slot({ kind, side, input, stage }: {
  kind: Kind, side: 'before' | 'after', input?: string, stage: (source?: string) => void
}) {
  const revision = useRef(0)
  const [loading, wait] = useState(false)
  useLayoutEffect(() => () => { revision.current++ }, [])
  const name = (side === 'before' ? 'Before' : 'After') + ' · ' + labels[kind]
  async function load(file?: File) {
    const token = ++revision.current
    stage(undefined)
    wait(!!file)
    if (!file) return
    let source = ''
    try {
      if (file.size <= limit && /\.json$/i.test(file.name)) {
        const bytes = await file.arrayBuffer()
        if (bytes.byteLength === file.size)
          source = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(bytes)
      }
    } catch { /* fixed message below */ }
    if (token !== revision.current) return
    wait(false)
    stage(source)
  }
  return <div className="slot">
    <label>{name}
      <input type="file" accept=".json" onChange={e => {
        const file = e.target.files?.[0]
        e.target.value = ''
        void load(file)
      }}/>
    </label>
    <div className="row"><span role="status">{loading ? 'Reading…' : input === undefined ? 'Missing' :
      input ? 'Input staged' : invalid}</span>
      {(loading || input !== undefined) && <button aria-label={'Clear ' + name} onClick={() => void load()}>Clear</button>}
    </div>
  </div>
}

function Note({ text }: { text: string }) {
  const [notice, set] = useState('')
  const box = useRef<HTMLTextAreaElement>(null)
  return <div className="screen">
    <label>Bug summary<textarea ref={box} readOnly rows={5} value={text}/></label>
    <button onClick={async () => {
      try { await navigator.clipboard.writeText(text); set('Copied.') }
      catch { box.current?.select(); set('Text selected. Use your device’s Copy action.') }
    }}>Copy summary</button> <span role="status">{notice}</span>
  </div>
}

function DecisionView({ data }: { data: Decision }) {
  const heading = useRef<HTMLHeadingElement>(null)
  useLayoutEffect(() => {
    heading.current?.focus({ preventScroll: true })
    heading.current?.scrollIntoView({ block: 'start' })
  }, [data])
  return <section className="decision">
    <h2 aria-live="polite" ref={heading} tabIndex={-1}>{data.conclusion}</h2>
    <p><b>{data.headline.slice(data.conclusion.length + 3)}</b></p>
    <p>{data.origin} · {data.paired ? 'Before → After' : 'Candidate only'} · Exit {data.exit}</p>
    <ul className="digest">{data.digest.map(text => <li key={text}>{text}</li>)}</ul>
    <p>{data.limits}</p>
    <div className="actions screen">
      <button onClick={() => download('release-check',html(data),'html')}>Download HTML report</button>
      <button onClick={() => download('release-check',JSON.stringify(data,null,2))}>Download comparison JSON</button>
    </div>
    {data.rows.map(row => <article key={row.kind} className={!row.requested ? 'omit' : !row.complete ? 'hold' : row.issue ? 'issue' : 'ok'}>
      <div className="verdict"><h3>{row.title}</h3><strong>{row.label}</strong></div>
      {row.requested && <>
        {row.before.outcome && !row.complete && <p>Before · {row.before.state} · {row.before.outcome}</p>}
        <p>After · {row.after.lines[0]}</p>
        {row.evidence.map(line => <p key={line}>{line}</p>)}
        <details>
          <summary aria-label={row.title + ' · ' + (data.paired ? 'Before / After evidence' : 'Candidate evidence')}>{data.paired ? 'Before / After evidence' : 'Candidate evidence'}</summary>
          <div className="versions">
            {[row.before,row.after].map((side,i) => side.state === 'Not requested' ? null :
              <section className="receiptSide" key={i}>
                <h4>{i ? 'After' : 'Before'} · {side.state}</h4>
                <strong>{side.outcome}</strong>
                {side.lines.map((line,n) => <p key={n}>{line}</p>)}
              </section>)}
          </div>
          <p>{row.scope}</p>
          <Note text={ticket(row)}/>
        </details>
        <p><b>Next step</b> · {row.next}</p>
      </>}
    </article>)}

  </section>
}

export function Release() {
  const [draft, update] = useState<Draft | undefined>(transfer)
  const [sample, select] = useState<Example>()
  const [confirmed, confirm] = useState(false)
  const [generation, reset] = useState(0)
  const [report, display] = useState<Decision>()
  const title = useRef<HTMLHeadingElement>(null)
  useLayoutEffect(() => {
    transfer = undefined
    title.current?.focus({preventScroll:true})
    window.scrollTo(0,0)
  }, [])
  function replace(next?: Draft, demo?: Example) {
    reset(g => g+1)
    update(next)
    select(demo)
    confirm(false)
    display(undefined)
  }
  function simulate(name: Example) {
    const next = { ...blank(), inputs: example(name), origin: 'Generated update ' + name }
    replace(next,name)
    display(evaluate(next.inputs,checks,true,true,next.origin))
  }
  function edit(next: Draft) {
    display(undefined)
    confirm(false)
    update(next)
  }
  const { inputs, selected, paired } = draft ?? blank()
  const checkout = draft?.origin === checkoutOrigin
  const shortcuts = <>
    <div className="actions">
      <button className={checkout ? undefined : 'primary'} onClick={() => simulate('A')}>Try an example update</button>
      <button onClick={() => replace(blank())}>Compare my test results</button>
      {draft && <button className="link" onClick={() => { replace(); title.current?.focus() }}>Reset</button>}
    </div>
    <details>
      <summary>Run from a developer project</summary>
      <p>From the separate shop folder with Node 24.22.3, run <code>node gate.ts</code> on each update.
        Only 0 passes. 1 means findings and 2 means a gap or error. Edit shop.ts to change the simulation.</p>
      <p>In the source tree, <code>node examples/release.ts</code> demonstrates a corrected update (0).
        <code> node scripts/check-release.ts --example A</code> generates a different update with findings (1).</p>
      <p>Choose Compare my test results for fresh authorized synthetic JSON. Check matching fixture tags,
        mappings and independent sessions yourself. The files cannot prove origin or freshness.</p>
    </details>
  </>
  return <div className="release">
    <div className="screen">
      <div className="introRelease">
        <p className="eyebrow">Developer tools · Local only</p>
        <h1 tabIndex={-1} ref={title}>Check a release</h1>
        {checkout ? <p>Use these generated tests to check the shop settings. Starting another comparison clears them.</p> : <p>Compare a proposed update with an earlier version. Each rule checks a separate synthetic test.</p>}
        {!checkout && shortcuts}
      </div>
      {sample && <div className="examples" role="group" aria-label="Synthetic updates">
        {(Object.keys(examples) as Example[]).map(name =>
          <button key={name} aria-pressed={sample === name} onClick={() => simulate(name)}>{examples[name]}</button>)}
      </div>}
      {draft && !sample && <div key={generation} className="intake">
        {checkout ? <>
          <h2>{paired ? 'Original → Replay' : 'Original only · Candidate'}</h2>
          <p>Handling uses a checkout without wrap. Gift wrap uses two fresh carts. Your own selections are excluded. Consent was not checked.</p>
          <ReplayControls inputs={inputs} paired={paired}/>
        </> : <>
          <h2>Choose checks</h2>
          <p>Use authorized synthetic v1 checker inputs only. Result reports cannot be scored. One local JSON per slot, up to 8 KiB. No uploads. Edits clear the decision.</p>
          <div className="actions">{checks.map(k => <label key={k}>
            <input type="checkbox" checked={selected.includes(k)} onChange={() => {
              const next = selected.includes(k) ? selected.filter(x => x !== k) : [...selected,k]
              const keep = (side: 'before' | 'after') => Object.fromEntries(next.map(key => [key,inputs[side][key]]))
              edit({ ...draft, origin: 'Local synthetic observations', selected: next, inputs: { before: keep('before'), after: keep('after') } })
            }}/>{labels[k]}</label>)}</div>
          <label><input type="checkbox" checked={paired} onChange={() =>
            edit({ ...draft, origin: 'Local synthetic observations', paired: !paired, inputs: { before: {}, after: inputs.after } })}/>Compare against a baseline</label>
          <div className="versions">
            {checks.filter(k => selected.includes(k)).map(k =>
              (['before','after'] as const).map(side => side === 'before' && !paired ? null :
                <Slot key={k + side} kind={k} side={side} input={inputs[side][k]}
                  stage={source => {
                    display(undefined)
                    confirm(false)
                    update(current => current && ({ ...current, origin: 'Local synthetic observations',
                      inputs: { ...current.inputs, [side]: { ...current.inputs[side], [k]: source } } }))
                  }}/>))}
          </div>
        </>}
        {paired && <label><input type="checkbox" checked={confirmed} onChange={() => { display(undefined); confirm(!confirmed) }}/>
          {checkout ? 'I checked that each pair uses the same teapot and amounts. Only the fee notice and wrap default can change.' : <>I verified each pair uses the same synthetic fixture, journeys, fixed inputs, item and option mappings, consent signals and timing rules. The checker can’t verify their origin.</>}</label>}
        <div className="actions">
          <button className="primary" disabled={!selected.length} onClick={() =>
            display(evaluate(inputs,selected,paired,confirmed,draft.origin))}>Check candidate</button>
          {paired && !checkout && <button onClick={() => replace({ ...draft, inputs: { before: inputs.after, after: inputs.before } })}>Swap versions</button>}
          {!selected.length && <span role="status">Select at least one check.</span>}
        </div>
      </div>}
    </div>
    {report && <DecisionView data={report}/>}
    {checkout && <div className="screen">{shortcuts}</div>}
    <p className="screen"><a href="./workspace.html">Playground</a> · <a href="#guide">Guided observations</a> · <a href="#evidence">Input examples</a></p>
  </div>
}
