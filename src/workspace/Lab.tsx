import { useLayoutEffect, useRef, useState } from 'react'
import { analyze } from './analysis.ts'
import { money, compare } from './report.ts'
import { preset, scenarioText } from './scenarios.ts'
import { CheckoutTransfer } from './Release'
import { Results } from './Results'

const wrapPrice = 2500
const handlingPrice = 4900
const itemPrice = 50000
const stages = ['Product', 'Cart', 'Review']
const original = { upfront: false, optIn: false }
type Fixes = typeof original

function start(fixes: Fixes) {
  return { ...fixes, wrap: !fixes.optIn, actions: [] as string[], history: [] as ReturnType<typeof receipt>[] }
}
type Trip = ReturnType<typeof start>

function receipt(trip: { upfront: boolean, wrap: boolean }, step: number) {
  const handling = step === 2 ? handlingPrice : 0
  const wrap = step && trip.wrap ? wrapPrice : 0
  return { stage: stages[step], base: itemPrice, wrap, handling,
    notice: trip.upfront || handling ? handlingPrice : null, total: itemPrice + wrap + handling }
}

// One isolated fee receipt and a separate fresh pair. Read the mandatory
// line independently of the visitor’s optional line, never subtract it.
function control(trip: Trip, kind: 'fees' | 'extras') {
  const [product, cart, review] = bill(trip)
  const settings = { ...preset, selected: !trip.optIn,
    price: String(product.base / 100), wrap: String(wrapPrice / 100),
    charge: String(review.handling / 100), postage: String(review.handling / 100),
    disclosure: product.notice ? 'product' : cart.notice ? 'cart' : 'review' }
  const input = scenarioText(kind, settings)
  return { input, run: { source: 'Generated example' as const, review: analyze(kind, input) } }
}

function controls(trip: Trip) {
  return { fees: control(trip, 'fees'), extras: control(trip, 'extras') }
}
type Controls = ReturnType<typeof controls>

function Checks({ trip, current, original }: { trip: Trip, current: Controls, original?: Controls }) {
  return <>
    {(['fees','extras'] as const).map(kind => {
      const { input, run } = current[kind]
      const prior = original?.[kind].run
      const change = prior && compare(prior, run)
      return <details key={kind}>
        <summary>{kind === 'fees' ? 'Handling alone' : 'Gift wrap pair'} · {prior && prior.review.result.outcome + ' → '}{run.review.result.outcome}</summary>
        <p>{kind === 'fees' ? 'Separate checkout with wrap disabled. Only handling can change the total.' :
          'Two new carts with ₹49 required at review. Leave one untouched. In the other, ' +
          (!trip.optIn ? 'remove wrap in cart.' : 'choose wrap before adding.')}</p>
        {change && !change.ok && <p>{change.text}</p>}
        <Results run={run} before={change?.ok ? prior : undefined} editable={input} baseline={original?.[kind].input}/>
      </details>
    })}
  </>
}

function bill(trip: Trip) {
  return [...trip.history, receipt(trip, 2)]
}

function Explanation({ trip }: { trip: Trip }) {
  const [product, cart, review] = bill(trip)
  return <>
    <h2>Where the money went</h2>
    <p>Gift wrap first appeared on the product page at ₹25, initially {trip.optIn ? 'off' : 'selected'}.
      {' '}{trip.actions.join(' → ') || 'You left it untouched.'}</p>
    <p>Handling first appeared at {trip.upfront ? 'the product page' : 'review'}. It’s required at review.</p>
    {bill(trip).map(row => <details key={row.stage}>
      <summary>{row.stage} · {money(row.total)}</summary>
      <p>Teapot {money(row.base)} · Wrap {money(row.wrap)} · Handling {money(row.handling)}</p>
      <p>{row.notice ? 'Handling disclosed at ' + money(row.notice) : 'No handling notice'}</p>
    </details>)}
    <p className="sum">{money(product.total)} + {money(cart.wrap)} + {money(review.handling)} = {money(review.total)}</p>
    <p>{cart.wrap ? trip.actions.length ? 'You selected wrap. It adds ₹25 once in cart.' :
      'Wrap added ₹25 in cart without a click.' : 'Wrap adds nothing to this bill.'}</p>
  </>
}

export function Lab() {
  const [trip, setTrip] = useState(start(original))
  const [before, save] = useState<Trip>()
  const [fixes, change] = useState(original)
  const [end, finish] = useState(false)
  const step = trip.history.length
  const row = receipt(trip, step)
  const current = end && controls(trip)
  const originalChecks = end && before ? controls(before) : undefined
  const title = useRef<HTMLHeadingElement>(null)
  useLayoutEffect(() => {
    title.current?.focus({ preventScroll: true })
    window.scrollTo(0, 0)
  }, [step, end, before])
  function restart() {
    save(undefined)
    change(original)
    setTrip(start(original))
    finish(false)
    title.current?.focus()
  }
  function toggle() {
    const action = (trip.wrap ? 'Removed' : 'Selected') + ' at ' + row.stage
    setTrip({ ...trip, wrap: !trip.wrap, actions: [...trip.actions, action] })
  }
  return <div className="lab">
    <div className="screen">
      <div className="row"><p className="eyebrow">Checkout Lab · Fictional shop · {before ? 'Replay' : 'Simulation'}</p>
        <button onClick={restart}>Start over</button></div>
      <h1 ref={title} tabIndex={-1}>{end ? 'Simulation complete' : row.stage}</h1>
      {!end && <>
        {step === 0 && <p>Follow the ₹500 teapot to review. Watch for a paid extra and a required fee. You can change the shop’s defaults afterwards.</p>}
        <p>{stages.map((stage,i) => <span key={stage} aria-current={step === i ? 'step' : undefined}>{i > 0 && '  /  '}{stage}</span>)}</p>
        <div className="shelf">
          <div className="pot" aria-hidden="true">🫖</div>
          <section className="sheet">
            <p className="eyebrow">Clay & Leaf · 1 item</p>
            <div className="row"><h2>Jade teapot</h2><strong>{money(row.base)}</strong></div>
            <p className="muted">Glazed stoneware · 600 ml</p>
            {step < 2 ? <label className="toggle"><input type="checkbox" checked={trip.wrap} onChange={toggle}/>
              Gift wrap (+₹25)</label> : row.wrap > 0 && <div className="row">Gift wrap <b>{money(row.wrap)}</b></div>}
            {row.notice && <div className="row">{row.handling ? 'Handling' : 'Handling at review'} <b>{money(row.notice)}</b></div>}
            <div className="row sum">{step ? 'Total' : 'Item price'} <strong aria-live="polite">{money(row.total)}</strong></div>
            <button className="primary" onClick={() => {
              if (step === 2) finish(true)
              else setTrip({ ...trip, history: [...trip.history, row] })
            }}>{['Add to cart','Review bill','Why did the price change?'][step]}</button>
            {step > 0 && <button onClick={() => setTrip({ ...trip, history: trip.history.slice(0,-1) })}>Back</button>}
            <p className="meta">Simulation ends at review. No order or payment.</p>
          </section>
        </div>
      </>}
      {end && <>
        <Explanation trip={trip}/>
        {before && <section className="sheet">
          <h2>Original {money(receipt(before,2).total)} → <span>Replay {money(row.total)}</span></h2>
          <p>Handling still costs ₹49. {trip.upfront ? 'You saw it on the product page instead of at review.' : 'It still appears only at review.'}</p>
          <p>Gift wrap on the bill · {money(receipt(before,2).wrap)} → {money(row.wrap)}.</p>
          <p>Wrap starts selected → {trip.optIn ? 'off' : 'selected'}. You pay for it only if it stays in the cart.</p>
          {current && originalChecks && <CheckoutTransfer current={current} prior={originalChecks}/>}
          <details><summary>Original receipt and choices</summary><Explanation trip={before}/></details>
        </section>}
        <h2>Fix and replay</h2>
        <label className="toggle"><input type="checkbox" checked={fixes.upfront}
          onChange={() => change({ ...fixes, upfront: !fixes.upfront })}/>Show handling upfront</label>
        <label className="toggle"><input type="checkbox" checked={fixes.optIn}
          onChange={() => change({ ...fixes, optIn: !fixes.optIn })}/>Make gift wrap opt-in</label>
        <div className="actions">
          <button className="primary" onClick={() => {
            save(before ?? trip)
            setTrip(start(fixes))
            finish(false)
          }}>Replay checkout</button>
          <button onClick={() => finish(false)}>Back</button>
        </div>
        <h2>Evidence for each rule</h2>
        <p>These independent synthetic tests use the completed checkout settings. Your choices affect only your receipt. Consent is outside this demo.</p>
        {current && !before && <CheckoutTransfer current={current}/>}
        <p>Open either check for evidence and a single test. A suspected issue needs review. No match covers only this check. Inconclusive means evidence is insufficient. Unsupported means the setup falls outside the rule.</p>
      </>}
    </div>
    {current && <><Checks trip={trip} current={current} original={originalChecks}/>{before && originalChecks && <details><summary>Original checks</summary><Checks trip={before} current={originalChecks}/></details>}</>}
    <p className="screen"><a href="#guide">Check my test checkout →</a></p>
  </div>
}
