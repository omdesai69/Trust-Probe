import TryFix from './TryFix'
import { useState } from 'react'
import snapshotsFile from '../data/recorded.json'
import { formatInterval, outcomeLabel, outcomeTone, summarizeOutcomes } from './presentation'

type Finding = { id: string; amount: number; stage?: string; currency?: string; type?: string }
type Comparison = { from: string; to: string; delta: number; optional: number; explained: number; residual: number; reasons: string[]; regions: string[] }
type Store = {
  id: string
  scope: { locale: string; currency: string; inputs: { sku: string; quantity: number; zone: string; shipping: string }; windowsMs: Record<string, number> }
  checks: {
    consent: { outcome: string; findings: string[]; gaps: string[]; facts: { journey: string; phase: string; signal: string; from: number; to: number }[]; controls: Record<string, boolean> }
    pricing: { outcome: string; findings: Finding[]; comparisons: Comparison[]; reason: string | null }
    basket: { outcome: string; reason: string; drops: number[]; findings: Finding[] }
  }
  checkout: { mode: string; initial: string; actions: string[]; views: { stage: string; amount: number; currency: string; lines: { id: string; type: string; amount: number; currency: string }[]; notices: { id: string; amount: number }[] | null }[] }[]
  interpretation: string
  steps: string[]
  limits: string[]
  provenance: { run: string; sha: string; digest: string }
}
const snapshots = snapshotsFile as { label: string; stores: Store[] }
type CheckName = 'consent' | 'pricing' | 'basket'
type Check = { outcome: string; findings: Finding[] | string[]; gaps?: string[]; facts?: { journey: string; phase: string; signal: string; from: number; to: number }[]; controls?: Record<string, boolean>; comparisons?: Comparison[]; reason?: string | null; drops?: number[] }
const checkNames: CheckName[] = ['pricing', 'basket', 'consent']
const questions = {
  pricing: 'Did a fee appear late?',
  basket: 'Was an extra selected for me?',
  consent: 'Did measurement start after Reject?',
}
const checkLabels: Record<CheckName, string> = {
  consent: 'Consent signals', pricing: 'Mandatory pricing', basket: 'Paid extras',
}
const inr = new Intl.NumberFormat('en-IN', {
  style: 'currency', currency: 'INR', minimumFractionDigits: 2,
})
const money = (paise: number) => inr.format(paise / 100)

type View = Store['checkout'][number]['views'][number]
const stages = ['product', 'cart', 'review'] as const
type Stage = typeof stages[number]
const stageNames: Record<string, string> = { product: 'Product', cart: 'Cart', review: 'Review' }
const lineNames: Record<string, string> = {
  lamp: 'Desk lamp', delivery: 'Delivery', handling: 'Handling fee', protection: 'Protection',
}

function original(store: Store) {
  return store.checkout.find(path => path.mode === 'untouched')?.views ?? []
}

export function recordedView(store: Store, stage: Stage, removed: boolean) {
  const replay = removed && stage !== 'product' && protectionDelta(store)
  const views = replay ? store.checkout.find(path => path.mode === 'remove')?.views : original(store)
  return views?.filter(view => view.stage === stage).at(-1)
}

function line(view: View | undefined, id: string) {
  return view?.lines.find(row => row.id === id)?.amount
}

export function protectionDelta(store: Store) {
  const removal = store.checkout.find(path => path.mode === 'remove')
  const [beforeCart, afterCart] = removal?.views.filter(view => view.stage === 'cart') ?? []
  const beforeReview = original(store).find(view => view.stage === 'review')
  const afterReview = removal?.views.find(view => view.stage === 'review')
  const originalCart = original(store).find(view => view.stage === 'cart')
  const protection = line(beforeCart, 'protection')
  const retained = line(afterReview, 'handling')
  if (!beforeCart || !afterCart || !beforeReview || !afterReview || !protection || !retained ||
      originalCart?.amount !== beforeCart.amount || line(originalCart, 'protection') !== protection ||
      !removal?.actions.includes('remove') ||
      beforeCart.amount - afterCart.amount !== protection || beforeReview.amount - afterReview.amount !== protection ||
      line(beforeReview, 'handling') !== retained || line(beforeReview, 'protection') !== protection ||
      line(afterCart, 'protection') !== undefined || line(afterReview, 'protection') !== undefined ||
      !store.checks.basket.findings.some(f => f.id === 'protection' && f.amount === protection)) return null
  return { protection, retained, beforeCart: beforeCart.amount, afterCart: afterCart.amount,
    beforeReview: beforeReview.amount, afterReview: afterReview.amount }
}

export function disclosure(store: Store) {
  const views = original(store)
  const charge = line(views.find(v => v.stage === 'review'), 'handling')
  if (!charge) return null
  for (const stage of stages) {
    const view = views.find(v => v.stage === stage)
    if (!view || !view.notices) return null
    const amount = view.notices.find(n => n.id === 'handling')?.amount ?? line(view, 'handling')
    if (amount !== undefined) return amount === charge ? { amount, stage } : null
  }
  return null
}

function explanation(store: Store, name: CheckName) {
  const check = store.checks[name]
  if (name === 'consent' && store.checks.consent.gaps.length) {
    return 'Observation gaps limit this result. Repeat the missing windows with the accept controls enabled.'
  }
  if (check.outcome !== 'suspected issue' && check.outcome !== 'no match within scope') {
    return 'This recording cannot settle the check. Review the limits and collect the missing evidence.'
  }
  if (name === 'pricing') {
    const first = disclosure(store)
    if (!first) return 'The first disclosure could not be established. Check the earlier notice regions.'
    if (first.stage === 'product') return `${store.id}'s product notice lists the ${money(first.amount)} handling charge. It explains the increase at review. Keep the amount visible before shoppers add the item.`
    return `${store.id}'s report flags the same ${money(first.amount)} handling line at ${first.stage} because its earlier inspected product and cart notices do not list that line. Show the amount on the product page.`
  }
  if (name === 'basket') {
    const delta = protectionDelta(store)
    if (delta) return `The cart added ${money(delta.protection)} protection without a selection. It stayed through review. Leave protection off until the shopper chooses it.`
    return check.outcome === 'no match within scope' ? 'The recorded cart added no paid default. Keep paid extras opt-in.' : 'Check the recorded selection and removal evidence before drawing a conclusion.'
  }
  const consent = store.checks.consent
  const start = consent.facts.find(f => f.journey === 'reject' && f.phase === 'post' && f.signal === 'metrics')
  if (start && consent.findings.includes('reject:post:metrics')) {
    return `The store acknowledged rejection. A metrics request then started at ${formatInterval(start.from, start.to)} on the document clock. The acknowledgment time is absent from this snapshot, so the elapsed delay is unknown. Check that rejection blocks new metrics requests.`
  }
  return check.outcome === 'no match within scope'
    ? 'No covered signal appeared before a choice or after rejection in the recorded windows. Keep the accept path as a control when retesting.'
    : 'Review the recorded signals and verify the choice before allowing measurement.'
}

function Disclosure({ id, title, children }: { id: string; title: string; children: import('react').ReactNode }) {
  return <details id={id}>
    <summary id={id + "-summary"}>{title}</summary>
    <div className="proof">{children}</div>
  </details>
}

function CheckDetail({ store, name }: { store: Store; name: CheckName }) {
  const check = store.checks[name] as Check
  const status = outcomeLabel(check.outcome)
  const delta = name === 'basket' ? protectionDelta(store) : null
  return <Disclosure id={store.id + "-" + name} title={`${store.id} · ${checkLabels[name]} · ${status}`}>
    <p className="explain">{explanation(store, name)}</p>
    {name === 'consent' && <>
      <p>{check.findings.length ? `Eligible activity: ${check.findings.join(', ')}.` : 'No qualifying finding in this recording.'}</p>
      <p>{store.interpretation} Before choice {store.scope.windowsMs.before} ms, after acknowledgment {store.scope.windowsMs.after} ms, acknowledgment limit {store.scope.windowsMs.ackLimit} ms.</p>
      <p className="font-semibold">Signal observations in document time</p>
      <ul className="list-disc space-y-1 pl-5">{(check.facts ?? []).map((fact, index) =>
        <li key={`${fact.journey}-${fact.signal}-${index}`}>{fact.journey}, {fact.phase}: {fact.signal}, {formatInterval(fact.from, fact.to)}.</li>)}</ul>
      <p>Accept controls: {Object.entries(check.controls ?? {}).map(([key, pass]) => `${key} ${pass ? 'passed' : 'missing'}`).join(' · ')}.</p>
      <p>Reasoning: only eligible request starts and fresh storage transitions count. A retained value alone is not a new signal.</p>
    </>}
    {name === 'pricing' && <>
      <ul className="space-y-2">{(check.comparisons ?? []).map((comparison, index) =>
        <li key={index}><strong>{comparison.from} → {comparison.to}:</strong> change {money(comparison.delta)}; optional {money(comparison.optional)}; explained {money(comparison.explained)}; remaining {money(comparison.residual)}. {comparison.reasons.join('; ')}. Earlier inspected regions: {comparison.regions.join(', ')}.</li>)}</ul>
      {check.findings.length > 0 && <p>Finding: {(check.findings as Finding[]).map(f => `${f.id} ${money(f.amount)} at ${f.stage}`).join('; ')}.</p>}
      {check.reason && <p>{check.reason}</p>}
      <p>Reasoning: the rule compares equivalent inputs and flags only a persistent, newly appearing mandatory amount left after optional and explained charges.</p>
    </>}
    {name === 'basket' && <>
      <p>Observation: {check.reason}. Cart and review reductions: {(check.drops ?? []).map(money).join(' and ') || 'none'}.</p>
      {check.findings.length > 0 && <p>Finding: {(check.findings as Finding[]).map(f => `${f.id}, ${money(f.amount)}`).join('; ')}. The same extra is counted once.</p>}
      {delta && <div className="math">
        <p className="font-semibold">After removing protection</p>
        <p>Cart: {money(delta.beforeCart)} − {money(delta.protection)} = {money(delta.afterCart)}.</p>
        <p>Review: {money(delta.beforeReview)} − {money(delta.protection)} = {money(delta.afterReview)}.</p>
        <p>Both totals fell by {money(delta.protection)}. The separate {money(delta.retained)} handling fee remains in the review total.</p>
      </div>}
      {check.outcome === "no match within scope" && <p>The paid-extras check found no default protection to remove in this recorded path.</p>}
    </>}
    {check.gaps?.map(gap => <p key={gap}>{gap}</p>)}
    <p><strong>Recorded scope:</strong> {store.scope.locale}, {store.scope.currency}, {store.scope.inputs.quantity} × {store.scope.inputs.sku}, {store.scope.inputs.shipping} shipping, zone {store.scope.inputs.zone}. Run on contained Linux with <code>npm run audit -- scenarios/{store.id}.json</code>.</p>
    <p><strong>Limits:</strong> {store.limits.join('; ')}.</p>
    <div><strong>Reproduction steps</strong><ol className="mt-1 list-decimal space-y-1 pl-5">{store.steps.map(step => <li key={step}>{step}</li>)}</ol></div>
  </Disclosure>
}


function Mark({ tone }: { tone: string }) {
  const path = tone === 'clean' ? 'M6 10l3 3 5-6' : tone === 'issue' ? 'M10 5v6m0 3v.2' : 'M7 8a3 3 0 1 1 4 3l-1 1m0 2v.2'
  return <svg aria-hidden="true" width="19" height="19" viewBox="0 0 20 20" fill="none"
    stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
    <circle cx="10" cy="10" r="8.5"/><path d={path}/>
  </svg>
}

function Masthead() {
  return <header><nav aria-label="Main">
    <a className="brand" href="#compare">
      <svg aria-hidden="true" width="32" height="34" viewBox="0 0 32 34" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
        <path d="M3 28V4l4 2 4-2 4 2 4-2 4 2v7M8 12h8M8 17h4m-9 11 4-2 4 2 2-1"/>
        <circle cx="20" cy="21" r="6.5"/><path d="m25 26 5 5"/>
      </svg>TrustProbe
    </a>
    <a href="#compare">Compare stores</a><a href="#evidence">Evidence</a><a href="#developers">For developers</a>
    <a className="try" href="./workspace.html#shop">Try a checkout</a>
    <a className="own" href="./workspace.html">Try it yourself</a>
    <a className="own" href="./workspace.html#evidence">Check your own evidence</a>
  </nav></header>
}

function Shop({ issue }: { issue: boolean }) {
  const shade = issue ? '#dc8754' : '#699b80'
  return <svg className="shop" aria-hidden="true" width="68" height="60" viewBox="0 0 74 64"
    stroke="#29312d" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round" fill="#fffdf6">
    <path d="M4 57h66M12 23h50v34H12z"/>
    <path fill={shade} d="M13 8h48v7H13z"/>
    <path fill={issue ? '#fce1cc' : '#dceedf'} d="M17 33h20v16H17zM43 33h13v24H43z"/>
    <path d="M21 42l5-5m0 6 5-5M46 45v2M15 52h24"/>
    {[0,1,2,3,4,5].map(i => <path key={i} fill={i % 2 ? '#fffaf0' : shade}
      d={`M${13+i*8} 15h8l${(i-2)*2} 10a5 5 0 0 1-10 0Z`}/>)}
    <path fill={shade} d="M3 48h9l-1.5 9h-6z"/>
    <path fill="#9fbfa2" d="M7 48Q0 46 2 40q5 0 5 8 0-11 6-11 1 7-6 11z"/>
  </svg>
}

function noticeAt(store: Store, view: View) {
  const notice = view.notices?.find(n => n.id === 'handling')
  const first = disclosure(store)
  if (notice) return `Fee notice: ${money(notice.amount)} extra`
  if (!view.notices) return 'Notice area unobserved'
  if (!first) return 'Earlier evidence incomplete'
  if (first.stage === 'product') {
    return view.stage === 'cart' ? `Product notice: ${money(first.amount)}` : 'Fee disclosed on product page'
  }
  const current = stages.findIndex(s => s === view.stage)
  return stages.indexOf(first.stage) <= current ? 'Fee first shown at ' + first.stage : 'No fee in notices yet'
}

function Receipt({ store, stage, removed }: { store: Store; stage: Stage; removed: boolean }) {
  const view = recordedView(store, stage, removed)
  const tone = view?.notices && disclosure(store) ? outcomeTone(store.checks.pricing.outcome) : 'unknown'
  const notice = view && noticeAt(store, view)
  const summary = summarizeOutcomes(store.checks)
  const summaryTone = summary.flagged ? 'issue' :
    Object.values(store.checks).every(check => outcomeTone(check.outcome) === 'clean') ? 'clean' : 'unknown'
  const delta = protectionDelta(store)
  const replay = delta && removed && stage !== 'product'
  return <article className="receipt" aria-label={store.id}>
    <div className="shopTitle">
      <Shop issue={tone === 'issue'}/>
      <div><h2>{store.id}</h2>
        <p className={summaryTone}><Mark tone={summaryTone}/>{summary.label}</p>
      </div>
    </div>
    {view ? <>
      <p className={'notice ' + tone}>
        <Mark tone={tone}/>{notice}
      </p>
      <dl>
        {['lamp', 'delivery', 'protection', 'handling'].map(id => {
          const price = line(view, id)
          return <div key={id} className={id}>
            <dt>{lineNames[id]}</dt>
            <dd>{price === undefined ? <span aria-label="Not charged">—</span> : money(price)}</dd>
          </div>
        })}
        <div className="total"><dt>Total</dt><dd>{money(view.amount)}</dd></div>
      </dl>
      {replay && <p className="replay">Recorded removal · {money(delta.protection)} less</p>}
    </> : <p>Missing stage evidence</p>}
  </article>
}

function Compare() {
  const [stage, setStage] = useState<Stage>('review')
  const [removed, setRemoved] = useState(false)
  const [fair, shady] = snapshots.stores
  const early = disclosure(fair)
  const late = disclosure(shady)
  const delta = protectionDelta(shady)
  const matched = early && late && early.amount === late.amount && early.stage !== late.stage
  const fairReview = recordedView(fair, 'review', false)
  const originalGap = delta && fairReview && delta.beforeReview - fairReview.amount
  const replay = removed && stage !== 'product'
  function selectStage(step: Stage) {
    setStage(step)
    if (step === 'product') setRemoved(false)
  }
  const summaries = snapshots.stores.map(store => {
    const view = recordedView(store, stage, replay)
    return store.id + ' ' + (view ? money(view.amount) + '. ' + noticeAt(store, view) : 'missing evidence')
  })
  return <section tabIndex={-1} id="compare" aria-labelledby="question">
    <div className="intro">
      <p className="recorded">Recorded results · Two fictional stores · No live scan · Run synthetic checks locally in the Playground</p>
      <h1 id="question">{replay ? 'Same lamp. Same total.' : 'Same lamp. Why does one cost more?'}</h1>
      <p>{matched && delta && originalGap === delta.protection
        ? <>Same {money(early.amount)} fee. {replay
          ? `Removing protection reduces ${shady.id}’s total by ${money(originalGap)}.`
          : `${shady.id} adds ${money(originalGap)} for protection you didn’t pick.`}</>
        : 'Compare fee notices, paid extras and what happens after Reject.'}</p>
      <a className="story" href="#evidence">Show me what happened ↓</a>
    </div>
    <div className="steps" role="group" aria-label="Checkout stage">
      {stages.map((step, i) => <button key={step} aria-pressed={stage === step} onClick={() => selectStage(step)}>
        <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
          <path d={['M4 7l8-4 8 4v10l-8 4-8-4zM4 7l8 4 8-4m-8 4v10M8 5l8 4',
            'M2 4h3l3 12h11l3-9H6M10 20a1 1 0 1 1-2 0 1 1 0 1 1 2 0m10 0a1 1 0 1 1-2 0 1 1 0 1 1 2 0',
            'M5 3h14v18l-3-2-4 2-4-2-3 2zM9 8h6m-6 4h6m-6 4h3'][i]}/>
        </svg>{stageNames[step]}
      </button>)}
    </div>
    <div className="papers">
      {snapshots.stores.map(store => <Receipt key={store.id} store={store} stage={stage} removed={replay}/>)}
    </div>
    <div className="replayBar">
      <p>{stage === 'product' ? 'The fee notice is separate from the total. Neither store includes the fee in its price yet.' :
        replay && delta ? `Protection is gone. Both stores still charge ${money(delta.retained)} at review. The recorded findings stay the same.` :
        delta ? `${shady.id} added ${money(delta.protection)} protection by default. Remove it to compare totals.` :
        'No matched removal is available.'}</p>
      {delta && stage !== 'product' && <button onClick={() => setRemoved(!removed)}>
        <svg aria-hidden="true" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
          <path d={removed ? 'M3 9a7 7 0 1 1 2 6M3 3v6h6' : 'M10 2 3 5v5q0 5 7 8 7-3 7-8V5zM7 10h6'}/>
        </svg>{removed ? 'Restore original' : 'Remove protection'}
      </button>}
    </div>
    <p role="status" className="sr-only">{stageNames[stage]}. {replay ? 'Recorded removal.' : 'Original recording.'} {summaries.join('. ')}</p>
  </section>
}

function Evidence() {
  const stores = snapshots.stores
  const [fair, shady] = stores
  const extra = protectionDelta(shady)
  const answers: Partial<Record<CheckName, string>> = {}
  if (disclosure(fair)?.stage === 'product' && disclosure(shady)?.stage === 'review') {
    answers.pricing = `${fair.id} disclosed handling on the product page. ${shady.id} first showed it at review.`
  }
  if (extra) answers.basket = `${shady.id} added ${money(extra.protection)} protection by default.`
  if (shady.checks.consent.findings.includes('reject:post:metrics')) {
    answers.consent = `${shady.id} started a metrics request after confirming rejection.`
  }
  return <section tabIndex={-1} id="evidence">
    <h2>What happened in each shop?</h2>
    <p>Open a result for the evidence. “No match within scope” applies only to this recording. It gives no safety or legal guarantee.</p>
    <table>
      <caption className="sr-only">Recorded outcomes by check and store</caption>
      <thead><tr><th scope="col">Check</th>{stores.map(store => <th scope="col" key={store.id}>{store.id}
        <small>{summarizeOutcomes(store.checks).label}</small></th>)}</tr></thead>
      <tbody>{checkNames.map(name => <tr key={name}>
        <th scope="row"><span className="sr-only">{checkLabels[name]} </span>
          <strong>{questions[name]}</strong>{answers[name] && <small>{answers[name]}</small>}
        </th>
        {stores.map(store => {
          const outcome = store.checks[name].outcome
          const id = store.id + '-' + name
          return <td key={id}><a href={'#' + id + '-summary'} className={outcomeTone(outcome)}
            aria-label={store.id + ' ' + checkLabels[name] + ' ' + outcomeLabel(outcome)}
            onClick={() => {
              const detail = document.getElementById(id) as HTMLDetailsElement
              detail.open = true
              detail.querySelector('summary')?.focus({ preventScroll: true })
            }}><Mark tone={outcomeTone(outcome)}/>{outcomeLabel(outcome)}</a></td>
        })}
      </tr>)}</tbody>
    </table>
    <a className="exampleLink" href="#fix">Try a fix with example data ↓</a>
    {stores.map(store => <div key={store.id} className="group">
      <h3>{store.id}</h3>
      {checkNames.map(name => <CheckDetail key={name} store={store} name={name}/>)}
    </div>)}
    <section aria-label="Recorded checkout totals">
      <h3>Recorded checkout totals</h3>
      <div className="sources">{stores.map(store => <article key={store.id}>
        <h4>{store.id}</h4>
        <ol>{original(store).map(view => <li key={view.stage}>{stageNames[view.stage]} {money(view.amount)}</li>)}</ol>
        <p>Source run {store.provenance.run} · Commit {store.provenance.sha}</p>
        <p>JSON SHA-256 {store.provenance.digest}</p>
      </article>)}</div>
    </section>
  </section>
}

export default function App() {
  return <>
    <Masthead/>
    <main>
      <Compare/>
      <Evidence/>
      <TryFix money={money}/>
      <section tabIndex={-1} id="developers">
        <h2>For developers</h2>
        <p>From the separate shop folder, run <code>node gate.ts</code> for each change. Only 0 passes. Findings return 1 and gaps or errors return 2.</p>
        <p>Use the source repository with Node 24.22.3 and npm 11.19.1. From the source root, compare all three pairs with the command below. The two stores and Try a fix show saved results. The separate workspace runs the checks in your browser. To check your own authorized synthetic fixture, replace the path in an individual command with a sanitized local file.</p>
        <pre><code>npm run demo:fix</code></pre>
        <p>The demo exits 0 when all six decisions match, including three expected findings. Individual checks use 0 for no match within scope, 1 for a suspected issue and 2 for gaps or errors. Open only the new report.html path printed by each run and its sibling result.json.</p>
        <a href="./instructions.html">Local run instructions ↗</a>
        <a className="releaseLink" href="./workspace.html#release">Check a release →</a>
        <a href="./workspace.html#evidence">Analyze a local JSON file without installing anything →</a>
        <h3 tabIndex={-1} id="local-fees">Mandatory fees</h3>
        <p>Compare <code>late.json</code> with <code>upfront.json</code>. When was the handling fee first disclosed? Supply product, cart and review notices, line items and totals in paise. The mug discloses the fee upfront.</p>
        <pre><code>npm run --silent check:fees -- examples/fees/upfront.json --report</code></pre>
        <a href="./instructions.html#fees.md">Fee mapping guide ↗</a>
        <h3 tabIndex={-1} id="local-extras">Preselected paid extras</h3>
        <p>Compare <code>default.json</code> with <code>choice.json</code>. Was an option charged without a choice? Supply two fresh journeys with fixed inputs, recorded actions and paired totals at cart and review. The default example flags one charge.</p>
        <pre><code>npm run --silent check:extras -- examples/extras/default.json --report</code></pre>
        <a href="./instructions.html#extras.md">Paid extras mapping guide ↗</a>
        <h3 tabIndex={-1} id="local-consent">Consent</h3>
        <p>Compare <code>before.json</code> with <code>after.json</code>. Did measurement continue after rejection? Supply idle, accept and reject observations with choice confirmations, request starts and storage samples. The corrected example shows measurement only after acceptance.</p>
        <pre><code>npm run --silent check:consent -- examples/consent/after.json --report</code></pre>
        <a href="./instructions.html#consent.md">Consent mapping guide ↗</a>
      </section>
    </main>
    <footer>{snapshots.label} · Synthetic observations only · Screenshots withheld pending pixel review</footer>
  </>
}
