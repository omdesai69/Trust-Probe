import { useEffect, useRef, useState } from 'react'
import { InputError, limit, type Kind } from './analysis.ts'
import { preset, scenarioText, corrected, type Settings } from './scenarios.ts'
import { download } from './Results'

export function Controls({ kind, s, edit }: { kind: Kind, s: Settings, edit: (s: Settings) => void }) {
  function price(name: 'price' | 'charge' | 'wrap' | 'postage', label: string) {
    return <label>{label} (₹)
      <input type="text" inputMode="decimal" spellCheck={false} autoComplete="off" value={s[name]}
        onChange={e => edit({ ...s, [name]: e.target.value })}/>
    </label>
  }
  function toggle(name: 'coverage' | 'selected' | 'actions' | 'idle' | 'confirmed' | 'complete' | 'control', label: string) {
    return <label className="toggle"><input type="checkbox" checked={s[name]}
      onChange={e => edit({ ...s, [name]: e.target.checked })}/>{label}</label>
  }
  const stages = ['product', 'cart', 'review']
  const options = stages.map(stage => <option key={stage} value={stage}>{stage[0].toUpperCase() + stage.slice(1)}</option>)
  if (kind === 'consent') return <>
    <h2>When does measurement start?</h2>
    <p>Each time is measured from the start of its document. No trackers run.</p>
    {toggle('idle', 'No choice · Start measurement while waiting')}
    <label>Reject · Measurement request
      <select value={s.reject} onChange={e => edit({ ...s, reject: e.target.value })}>
        <option value="before">Before the click · 500 ms</option>
        <option value="after">After the click · 1,370 ms</option>
        <option value="never">No request</option>
      </select>
    </label>
    {toggle('confirmed', 'Rejection confirmed at 1,250 ms')}
    {toggle('complete', 'Full observation coverage on Reject')}
    {toggle('control', 'Accept · Request, cookie and storage observed after confirmation')}
  </>
  return <>
    <h2>{kind === 'fees' ? 'When do you see the fee?' : 'Who chose the gift wrap?'}</h2>
    <p>One ceramic teapot · {kind === 'fees' ? 'Follow the price through checkout.' : 'Compare two fresh checkouts.'}</p>
    <div className="fields">{price('price', 'Product price')}
      {kind === 'fees' ? price('charge', 'Handling') : price('wrap', 'Gift wrap')}</div>
    {kind === 'fees' ? <>
      <label>First disclosed
        <select value={s.disclosure} onChange={e => edit({ ...s, disclosure: e.target.value })}>
          {options.slice(0, stages.indexOf(s.applied) + 1)}
        </select>
      </label>
      <label>Added to total
        <select value={s.applied} onChange={e => {
          const applied = e.target.value
          edit({ ...s, applied, disclosure: stages.indexOf(s.disclosure) > stages.indexOf(applied) ? applied : s.disclosure })
        }}>{options}</select>
      </label>
      <p className="hint">A charge is visible by the time it enters the total.</p>
      {toggle('coverage', 'Product notice region observed')}
    </> : <>
      {price('postage', 'Required postage at review')}
      {toggle('selected', 'Gift wrap selected by default')}
      <p>The first shopper leaves the option untouched. The second {s.selected ? 'removes it in the cart' : 'selects it before adding the teapot'}.</p>
      {toggle('actions', 'Second shopper’s actions recorded')}
    </>}
  </>
}

const instructions = {
  fees: 'Map one item across product, cart and review. Record base, handling, totals and notices in paise. Use [] for an inspected empty notice and null for unknown coverage.',
  extras: 'Keep the same item and option IDs. Capture two fresh checkouts, initial state, action order, required charges and totals. Record the cart again after removal.',
  consent: 'Map idle, Accept and Reject to separate clocks. Record health and measurement starts, clicks, confirmed responses and timed presence booleans. Never include values.'
}

type ImportProps = {
  kind: Kind
  invalidate: () => void
  run: (text: string, example: boolean) => void
  clear: () => void
}

export function Importer({ kind, invalidate, run, clear }: ImportProps) {
  const picker = useRef<HTMLInputElement>(null)
  const pending = useRef<string | null>(null)
  const revision = useRef(0)
  const [message, status] = useState('')
  const [error, fail] = useState('')
  const [example, generated] = useState(false)
  useEffect(() => () => { revision.current++; pending.current = null }, [])
  function reset() {
    revision.current++
    pending.current = null
    generated(false)
    invalidate()
    fail('')
    status('')
  }
  function stage(text: string, sample = false) {
    reset()
    if (!text || text.length > limit || new TextEncoder().encode(text).length > limit) {
      fail('Supply one nonempty JSON input of at most 8,192 bytes.')
      return
    }
    pending.current = text
    generated(sample)
    status((sample ? 'Generated example' : 'Local input') + ' ready. Run analysis to validate it.')
  }
  async function select(files: FileList) {
    reset()
    const file = files[0]
    if (files.length !== 1 || !file || !/\.json$/i.test(file.name) || file.size > limit) {
      fail('Choose one .json input of at most 8,192 bytes.')
      return
    }
    const ticket = revision.current
    status('Reading locally…')
    try {
      const buffer = await file.arrayBuffer()
      if (ticket !== revision.current) return
      if (buffer.byteLength !== file.size) throw new InputError()
      stage(new TextDecoder('utf-8', { fatal: true }).decode(buffer))
    } catch {
      if (ticket === revision.current) { status(''); fail('Choose a readable UTF-8 JSON file.') }
    }
  }
  return <>
    <h2>Bring a test capture</h2>
    <p>Use sanitized, authorized synthetic evidence only. No secrets, URLs, browser dumps or result files.</p>
    <div className="drop" onDragOver={e => e.preventDefault()} onDrop={e => {
      e.preventDefault()
      void select(e.dataTransfer.files)
    }}>
      <input hidden ref={picker} aria-label="Local JSON file" type="file" accept=".json" onChange={e => {
        if (e.target.files?.length) void select(e.target.files)
        e.target.value = ''
      }}/>
      <button onClick={() => picker.current?.click()}>Choose local file</button>
      <p>or drop one .json file here · 8 KiB max</p>
      <textarea rows={2} aria-label="Paste input JSON" autoComplete="off" spellCheck={false}
        placeholder="Paste input JSON here. Raw text stays hidden." value="" onChange={() => {}}
        onBeforeInput={e => e.preventDefault()} onPaste={e => {
          e.preventDefault()
          stage(e.clipboardData.getData('text/plain'))
        }}/>
    </div>
    <div className="actions">
      <button onClick={() => stage(scenarioText(kind, preset), true)}>Load example</button>
      <button onClick={() => stage(scenarioText(kind, corrected(kind, preset)), true)}>Load corrected example</button>
      <button className="link" onClick={() => download(kind + '-example-input-v1', JSON.stringify(JSON.parse(scenarioText(kind, preset)), null, 2))}>Download example input</button>
    </div>
    <p role="status">{message}</p>{error && <p role="alert">{error}</p>}
    <div className="actions">
      <button className="primary" disabled={!pending.current} onClick={() => {
        if (pending.current) run(pending.current, example)
        pending.current = null
        status('')
      }}>Run analysis</button>
      <button onClick={() => { reset(); clear() }}>Clear all</button>
    </div>
    <h3>What to collect</h3><p>{instructions[kind]}</p>
    <a href={'./instructions.html#' + kind + '.md'}>Mapping guide ↗</a>
  </>
}
