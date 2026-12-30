import { useLayoutEffect, useRef, useState } from 'react'
import { analyze, InputError, labels } from './analysis.ts'
import { checkout, paise, preset, scenarioText } from './scenarios.ts'
import { Results } from './Results'
import type { Run } from './report.ts'

type Rule = 'fees' | 'extras'
const stages = ['Product', 'Cart', 'Review']
const absent = 'Checked · absent'
const seen = 'Saw this amount'
const unknown = 'Couldn’t check'

function read(kind: Rule, form: FormData) {
  function answer(key: string) {
    const value = form.get(key)
    if (!value) throw new InputError('Recheck ' + key + '. Choose a state or enter the displayed amount.')
    return String(value)
  }
  function amount(key: string, zero = true) {
    return paise(answer(key), key, zero)
  }
  if (answer('Scope') !== 'Confirmed')
    throw new InputError('Unsupported checkout. Recheck currency, quantity, account, line types and fixed inputs before using this form.')
  function receipt(stage: string) {
    const base = amount(stage + ' item', false)
    const total = amount(stage + ' total')
    return { item: 'ITEM', base, total }
  }
  if (kind === 'fees') {
    function view(stage: string) {
      const row = receipt(stage)
      const notice = answer(stage + ' notice')
      const handling = answer(stage + ' handling') === seen ? amount(stage + ' handling amount', false) : null
      const notices = notice === unknown ? null : notice === seen ? [amount(stage + ' notice amount', false)] : []
      return { ...row, handling, notices }
    }
    return { ...checkout, views: { product: view('Product'), cart: view('Cart'), review: view('Review') } }
  }
  function journey(name: string) {
    const fresh = answer(name + ' fresh')
    const initial = answer(name + ' initial')
    const path = answer(name + ' actions')
    const actions = path === unknown ? null : path.split(' → ')
    function row(stage: string) {
      const key = name + ' ' + stage
      const line = answer(key + ' extra')
      const mandatory = amount(key + ' required')
      const extra = line === unknown ? null : line === seen ?
        { id: 'OPTION', amount: amount(key + ' extra amount') } : 'none'
      return { ...receipt(key), mandatory, extra }
    }
    return { fresh: fresh === unknown ? null : fresh === 'Yes', initial: initial === unknown ? null : initial,
      actions, product: row('Product'), cart: row('Cart'),
      removed: actions?.includes('remove') ? row('After removal') : null, review: row('Review') }
  }
  return { ...checkout, untouched: journey('Untouched'), replay: journey('Replay') }
}

function Pick({ name, choices, update }: { name: string, choices: string[], update?: (value: string) => void }) {
  return <label>{name}<select name={name} defaultValue="" onChange={e => update?.(e.target.value)}>
    <option value="">Choose…</option>
    {choices.map(choice => <option key={choice}>{choice}</option>)}
  </select></label>
}
function Amount({ name }: { name: string }) {
  return <label>{name} (₹)<input name={name} inputMode="decimal" maxLength={12}/></label>
}
function Line({ name, notice = false, required = false }: { name: string, notice?: boolean, required?: boolean }) {
  const [mode, set] = useState('')
  return <>
    <Pick name={name} choices={[notice ? 'Checked · no notice' : absent, seen, ...(required ? [] : [unknown])]} update={set}/>
    {mode === seen && <Amount name={name + ' amount'}/>}
  </>
}
function Stage({ name, fees }: { name: string, fees: boolean }) {
  return <fieldset><legend>{name}</legend>
    <Amount name={name + ' item'}/>
    {fees ? <>
      <Line name={name + ' handling'} required/>
      <Line name={name + ' notice'} notice/>
    </> : <>
      <Amount name={name + ' required'}/>
      <Line name={name + ' extra'}/>
    </>}
    <Amount name={name + ' total'}/>
  </fieldset>
}
function Path({ name }: { name: string }) {
  const [path, set] = useState('')
  return <section>
    <h2>{name}</h2>
    <p>{name === 'Untouched' ? 'Start fresh. Add and review without touching the option.' :
      'Start again in a separate fresh session. If on, add then remove only the extra. Record cart both before and after removal. If off, select before adding. Record the actual sequence.'}</p>
    <p>Fresh means a clean session. Record the initial option state before any interaction. Use “{unknown}” for unverified steps. “Add” means add to cart. “Review” means open the final bill.</p>
    <Pick name={name + ' fresh'} choices={['Yes','No',unknown]}/>
    <Pick name={name + ' initial'} choices={['on','off','absent',unknown]}/>
    <Pick name={name + ' actions'} choices={['add → review','add → remove → review','select → add → review',unknown]} update={set}/>
    {['Product','Cart', ...(path.includes('remove') ? ['After removal'] : []), 'Review'].map(stage =>
      <Stage key={stage} name={name + ' ' + stage} fees={false}/>)}
  </section>
}

export function Guide() {
  const [kind, choose] = useState<Rule>('fees')
  const [generation, reset] = useState(0)
  const [manual, edit] = useState(false)
  const [output, show] = useState<{ run: Run, raw: string, input?: string }>()
  const [error, warn] = useState('')
  const result = useRef<HTMLParagraphElement>(null)
  useLayoutEffect(() => {
    if (output || error) result.current?.focus()
  }, [output, error])
  function clear() {
    show(undefined)
    warn('')
  }
  function run(form?: FormData) {
    clear()
    try {
      const input = form ? JSON.stringify(read(kind, form)) : scenarioText(kind, preset)
      const review = analyze(kind, input)
      show({ raw: input, run: { review, source: form ? 'Supplied evidence' : 'Generated example' },
        input: ['no match within scope','suspected issue'].includes(review.result.outcome) ? input : undefined })
    } catch (e) {
      warn(e instanceof InputError ? e.message : 'Recheck receipt fields.')
    }
  }
  return <div className="lab">
    <div className="screen">
      <h1>Check my test checkout</h1>
      <p>Authorized synthetic observations only. No customer data, uploads or site visits. For consent, use <a href="#evidence">trace import</a>.</p>
      <div className="actions">{(['fees','extras'] as const).map(k => <button key={k} aria-pressed={kind === k}
        onClick={() => { clear(); edit(false); choose(k) }}>{labels[k]}</button>)}</div>
      <div className="actions">
        <button onClick={() => { edit(false); run() }}>Use an example</button>
        <button className="primary" onClick={() => { clear(); reset(generation + 1); edit(true) }}>Enter my observations</button>
      </div>
      {manual && <form key={generation} autoComplete="off" onChange={clear} onSubmit={e => {
        e.preventDefault()
        run(new FormData(e.currentTarget))
      }}>
        <p>Item means the base price. Choose “{seen}” to enter an observed amount. Copy each displayed total independently in rupees. Use the same item throughout. Stop before ordering.</p>
        <p>Confirm you stayed signed out with one INR item, quantity one and the same settings throughout. {kind === 'fees' ?
          'Only handling may be added. Check the notice area separately from the charged line.' :
          'Track the same single option in both runs. Required means all mandatory charges excluding the item. Enter 0 if verified absent.'}</p>
        <Pick name="Scope" choices={['Confirmed','Outside scope']}/>
        {kind === 'fees' ? stages.map(name => <Stage key={name} name={name} fees/>) :
          <><Path name="Untouched"/><Path name="Replay"/></>}
        <button className="primary">Check observations</button>
        <p>Editing clears the result. Missing a receipt? Revisit that step. Leave unknown totals blank to block scoring.</p>
      </form>}
      <p ref={result} tabIndex={-1} role="status">{error || (output && (manual ? 'Your observations' : 'Synthetic example') + ' · ' + output.run.review.result.outcome)}</p>
      <p>Suspected issues need investigation. No match covers only this rule. Inconclusive means evidence is insufficient. Unsupported setups need a different test.</p>
    </div>
    {output && <Results run={output.run} candidate={output.raw} editable={output.input}/>}
  </div>
}
