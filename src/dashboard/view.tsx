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
const checkNames: CheckName[] = ['consent', 'pricing', 'basket']
const checkLabels: Record<CheckName, string> = {
  consent: 'Consent signals', pricing: 'Mandatory pricing', basket: 'Paid extras',
}
const dollars = new Intl.NumberFormat('en-IN', {
  style: 'currency', currency: 'INR', minimumFractionDigits: 2,
})
const money = (paise: number) => dollars.format(paise / 100)

function journey(store: Store) {
  const path = store.checkout.find(item => item.mode === 'untouched')!
  return path.views.map(view => ({ stage: view.stage, amount: view.amount }))
}

function protectionDelta(store: Store) {
  const removal = store.checkout.find(item => item.mode === 'remove')
  if (!removal) return null
  const untouched = store.checkout.find(item => item.mode === 'untouched')!
  const beforeCart = removal.views.find(view => view.stage === 'cart')!
  const afterCart = removal.views.filter(view => view.stage === 'cart').at(-1)!
  const beforeReview = untouched.views.find(view => view.stage === 'review')!
  const afterReview = removal.views.at(-1)!
  return {
    protection: beforeCart.lines.find(line => line.id === 'protection')?.amount ?? 0,
    beforeCart: beforeCart.amount,
    afterCart: afterCart.amount,
    beforeReview: beforeReview.amount,
    afterReview: afterReview.amount,
    retained: afterReview.lines.find(line => line.id === 'handling')?.amount ?? 0,
  }
}

function Disclosure({ title, children }: { title: string; children: import('react').ReactNode }) {
  return <details className="rounded-xl border border-slate-300 bg-white">
    <summary className="cursor-pointer px-4 py-3 font-semibold text-ink">{title}</summary>
    <div className="space-y-3 border-t border-slate-200 px-4 py-4 text-sm leading-6">{children}</div>
  </details>
}

function CheckDetail({ store, name }: { store: Store; name: CheckName }) {
  const check = store.checks[name] as Check
  const status = outcomeLabel(check.outcome)
  const delta = name === 'basket' ? protectionDelta(store) : null
  return <Disclosure title={`${store.id} · ${checkLabels[name]} · ${status}`}>
    {name === 'consent' && <>
      <p>{check.findings.length ? `Eligible activity: ${check.findings.join(', ')}.` : 'No eligible activity was observed in the recorded windows.'}</p>
      <p>{store.interpretation} Before choice {store.scope.windowsMs.before} ms, after choice {store.scope.windowsMs.after} ms, acknowledgment limit {store.scope.windowsMs.ackLimit} ms.</p>
      <p className="font-semibold">Confirmed control observations</p>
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
      {delta && <div className="rounded-lg bg-teal-50 p-3">
        <p className="font-semibold">After removing protection</p>
        <p>Cart: {money(delta.beforeCart)} − {money(delta.protection)} = {money(delta.afterCart)}.</p>
        <p>Review: {money(delta.beforeReview)} − {money(delta.protection)} = {money(delta.afterReview)}.</p>
        <p>Both totals fell by {money(delta.protection)}. The separate {money(delta.retained)} handling fee remains in the review total.</p>
      </div>}
      {check.outcome === "no match within scope" && <p>The paid-extras check found no default protection to remove in this recorded path.</p>}
    </>}
    <p><strong>Recorded scope:</strong> {store.scope.inputs.sku}, zone {store.scope.inputs.zone}. Run on contained Linux with <code>npm run audit -- scenarios/{store.id}.json</code>.</p>
    <p><strong>Limits:</strong> {store.limits.join('; ')}.</p>
    <div><strong>Reproduction steps</strong><ol className="mt-1 list-decimal space-y-1 pl-5">{store.steps.map(step => <li key={step}>{step}</li>)}</ol></div>
  </Disclosure>
}

function VerdictTable({ stores }: { stores: Store[] }) {
  return <section aria-labelledby="verdict-heading" className="mb-7">
    <h2 id="verdict-heading" className="sr-only">All three recorded check verdicts</h2>
    <div className="overflow-hidden rounded-2xl border border-slate-300 bg-white shadow-sm">
      <table className="w-full table-fixed border-collapse text-left">
        <caption className="sr-only">Consent, mandatory pricing and paid extras outcomes for FairKart and ShadyKart</caption>
        <colgroup><col className="w-[36%]" /><col className="w-[32%]" /><col className="w-[32%]" /></colgroup>
        <thead className="bg-mist">
          <tr>
            <th scope="col" className="px-3 py-3 text-xs font-bold uppercase tracking-wide text-slate-700 sm:px-5">Check</th>
            {stores.map(store => <th scope="col" key={store.id} className="px-2 py-3 align-top sm:px-4">
              <span className="block text-sm font-bold sm:text-base">{store.id}</span>
              <span className="mt-1 block text-xs font-medium leading-5 text-slate-700">{summarizeOutcomes(store.checks).label}</span>
            </th>)}
          </tr>
        </thead>
        <tbody>
          {checkNames.map(name => <tr key={name} className="border-t border-slate-300">
            <th scope="row" className="px-3 py-3 text-sm font-semibold sm:px-5">{checkLabels[name]}</th>
            {stores.map(store => {
              const outcome = store.checks[name].outcome
              return <td key={store.id} className="px-2 py-3 sm:px-4">
                <span className={`status-pill status-${outcomeTone(outcome)}`}>{outcomeLabel(outcome)}</span>
              </td>
            })}
          </tr>)}
        </tbody>
      </table>
    </div>
  </section>
}

function StoreTotals({ store }: { store: Store }) {
  const stages = journey(store)
  return <article className="min-w-0 rounded-2xl border border-slate-300 bg-white p-5 shadow-sm sm:p-6">
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div><p className="text-sm font-semibold uppercase tracking-wide text-muted">Synthetic store</p><h2 className="mt-1 text-2xl font-bold">{store.id}</h2></div>
      <span className="rounded-full border border-slate-400 px-3 py-1 text-sm font-semibold">Recorded checkout</span>
    </div>
    <p className="mt-4 text-sm text-muted">{store.scope.inputs.sku} · quantity {store.scope.inputs.quantity} · standard shipping · {store.scope.currency}</p>
    <h3 className="mt-5 text-base font-bold">Checkout journey</h3>
    <ol className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-3">
      {stages.map((stage, i) => <li key={stage.stage} className="rounded-xl bg-mist p-3">
        <span className="block text-xs font-semibold uppercase tracking-wide text-muted">{i + 1}. {stage.stage}</span>
        <span className="mt-1 block text-lg font-bold">{money(stage.amount)}</span>
      </li>)}
    </ol>
    <p className="mt-4 break-all text-xs text-muted">Verified source run {store.provenance.run} · JSON SHA-256 {store.provenance.digest}</p>
  </article>
}

function StoreDetails({ store }: { store: Store }) {
  return <article className="min-w-0 rounded-2xl border border-slate-300 bg-white p-5 sm:p-6">
    <h2 className="mb-4 text-xl font-bold">{store.id} · check details</h2>
    <div className="space-y-2">{checkNames.map(name => <CheckDetail key={name} store={store} name={name} />)}</div>
  </article>
}

function feeDisclosure(fair: Store, shady: Store) {
  const fairProduct = fair.checkout.find(path => path.mode === 'untouched')?.views.find(view => view.stage === 'product')
  const disclosed = fairProduct?.notices?.find(item => item.id === 'handling')
  const finding = shady.checks.pricing.findings.find(item => item.id === 'handling')
  if (!disclosed || !finding) return null
  const shadyPath = shady.checkout.find(path => path.mode === 'untouched')
  const earlierViews = shadyPath?.views.filter(view => view.stage !== finding.stage) ?? []
  const earlierNotice = earlierViews.some(view => view.notices?.some(item => item.id === finding.id))
  return <section aria-labelledby="fee-heading" className="mb-7 rounded-2xl border border-slate-300 bg-white p-5 sm:p-6">
    <h2 id="fee-heading" className="text-lg font-bold">Handling charge disclosure</h2>
    <p className="mt-2 leading-6">FairKart's product notice lists the {money(disclosed.amount)} handling charge. ShadyKart's report flags the same {money(finding.amount)} handling line at {finding.stage}; its earlier inspected product and cart notices {earlierNotice ? 'include that line' : 'do not list that line'}.</p>
  </section>
}

export default function App() {
  const [fair, shady] = snapshots.stores
  return <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
    <header className="mb-7 max-w-3xl">
      <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">{snapshots.label}</h1>
      <p className="mt-3 text-base font-semibold">Recorded synthetic results · Screenshots withheld pending pixel review</p>
      <p className="mt-3 text-base leading-7 text-slate-800">Verified synthetic-store outcomes, followed by the recorded checkout totals.</p>
    </header>
    <VerdictTable stores={snapshots.stores} />
    <section aria-label="Recorded checkout totals" className="mb-7 grid grid-cols-1 items-start gap-5 lg:grid-cols-2">
      {snapshots.stores.map(store => <StoreTotals key={store.id} store={store} />)}
    </section>
    {feeDisclosure(fair, shady)}
    <section aria-label="Detailed check evidence" className="grid grid-cols-1 items-start gap-5 lg:grid-cols-2">
      {snapshots.stores.map(store => <StoreDetails key={store.id} store={store} />)}
    </section>
    <footer className="mt-7 border-t border-slate-300 pt-4 text-sm text-slate-700">
      <p>Amounts come from verified JSON evidence in integer paise. No live scan is available; each result applies only within its recorded scope.</p>
      <a className="mt-2 inline-flex font-semibold text-teal-950 underline decoration-2 underline-offset-4" href="./instructions.html">Local run instructions</a>
    </footer>
  </main>
}
