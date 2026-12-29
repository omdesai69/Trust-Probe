import { useState } from 'react'
import fixes from '../data/fixes.json'
import { outcomeLabel, outcomeTone } from './presentation'

const choices = { fees: 'Handling fee', extras: 'Gift wrap', consent: 'Consent' }
type Choice = keyof typeof choices
const names = Object.keys(choices) as Choice[]

export function Example({ choice, after, money }: {
  choice: Choice, after: boolean, money: (amount: number) => string
}) {
  const index = after ? 1 : 0
  const result = fixes[choice][index]
  function observation() {
    if (choice === 'fees') {
      const mug = fixes.fees[index]
      return <>
        <h3>{mug.first === 'product' ? 'The mug lists the fee upfront.' : 'The fee first appears at review.'}</h3>
        <p>The shopper pays {money(mug.total)} either way. {after
          ? `The product page now shows the required ${money(mug.fee)} charge before the shopper adds the mug.`
          : `The product page and cart omit the ${money(mug.fee)} charge. It explains the entire increase at review.`}</p>
        <p className="limit">This check covers one fixed fee. A missing notice region leaves the timing uncertain.</p>
      </>
    }
    if (choice === 'extras') {
      const print = fixes.extras[index]
      return <>
        <h3>{after ? 'Wrap starts unchecked.' : 'Wrap is already selected.'}</h3>
        <p>{after ? 'Choosing wrap adds' : 'Removing wrap saves'} {money(print.wrap)} once.
          Postage stays at {money(print.postage)} in both reviews.</p>
        <p className="pair">Cart {money(print.cart)} → {money(print.pairedCart)}<br/>
          Review {money(print.review)} → {money(print.pairedReview)}</p>
        <p className="limit">Two fresh journeys isolate the wrap charge. A single receipt cannot prove a default.</p>
      </>
    }
    const consent = fixes.consent[index]
    return <>
      <h3>{consent.rejectDelay === null ? 'No metrics request in the Reject window.' :
        `Measurement starts ${consent.rejectDelay} ms after Reject.`}</h3>
      <p>{after ? 'The example waits for consent. No metrics request started in the observed window after confirmed rejection.' :
        'The shop confirmed rejection, then started a metrics request.'} After confirmed acceptance, the request starts
        {' '}{consent.acceptDelay} ms later. All {consent.controls} controls passed (request, cookie and local storage).</p>
      <p className="limit">Missing readings or failed controls leave a gap. Silence alone cannot confirm a fix.</p>
    </>
  }
  return <div className="exampleResult" aria-live="polite" aria-atomic="true">
    <p className={outcomeTone(result.outcome)}>{choices[choice]} · {after ? 'After' : 'Before'} · {outcomeLabel(result.outcome)}</p>
    {observation()}
  </div>
}

export default function TryFix({ money }: { money: (amount: number) => string }) {
  const [choice, setChoice] = useState<Choice>('fees')
  const [after, setAfter] = useState(false)
  function select(key: Choice) {
    setChoice(key)
    setAfter(false)
  }
  return <section id="fix" tabIndex={-1} aria-labelledby="fix-title">
    <h2 id="fix-title">Try a fix</h2>
    <p>Choose an example to compare saved results. These synthetic examples are separate from the two shops.</p>
    <div className="fixLayout">
      <div>
        <div className="steps" role="group" aria-label="Example">
          {names.map(key => <button key={key} aria-pressed={choice === key}
            onClick={() => select(key)}>{choices[key]}</button>)}
        </div>
        <div className="fixActions" role="group" aria-label="Compare example results">
          <button aria-pressed={!after} onClick={() => setAfter(false)}>Before</button>
          <button aria-pressed={after} onClick={() => setAfter(true)}>Show the fix</button>
          <button onClick={() => select('fees')}>Reset</button>
        </div>
        <a href={'#local-' + choice}>Reproduce this pair locally ↓</a>
      </div>
      <Example choice={choice} after={after} money={money}/>
    </div>
    <a href="./workspace.html">Build your own comparison in the Playground →</a>
  </section>
}
