import snapshotsFile from '../data/recorded.json'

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
  checkout: { mode: string; initial: string; actions: string[]; views: { stage: string; amount: number; currency: string; lines: { id: string; type: string; amount: number; currency: string }[]; notices: unknown[] | null }[] }[]
  steps: string[]
  limits: string[]
  provenance: { run: string; sha: string; digest: string }
}
const snapshots = snapshotsFile as { label: string; stores: Store[] }
type CheckName = 'consent' | 'pricing' | 'basket'
type Check = { outcome: string; findings: Finding[] | string[]; gaps?: string[]; facts?: { journey: string; phase: string; signal: string; from: number; to: number }[]; controls?: Record<string, boolean>; comparisons?: Comparison[]; reason?: string | null; drops?: number[] }
const checkLabels: Record<CheckName, string> = {
  consent: 'Consent signals', pricing: 'Mandatory pricing', basket: 'Paid extras',
}
const dollars = new Intl.NumberFormat('en-IN', {
  style: 'currency', currency: 'INR', minimumFractionDigits: 2,
})
const money = (paise: number) => dollars.format(paise / 100)
const milliseconds = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 1 })
const stateText = (outcome: string) => ({
  'no match within scope': 'No match within scope',
  'suspected issue': 'Suspected issue',
  inconclusive: 'Inconclusive', unsupported: 'Unsupported',
}[outcome] ?? outcome)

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

function CheckCard({ store, name }: { store: Store; name: CheckName }) {
  const check = store.checks[name] as Check
  const status = stateText(check.outcome)
  return <Disclosure title={`${checkLabels[name]} · ${status}`}>
    {name === 'consent' && <>
      <p>{check.findings.length ? `Eligible activity: ${check.findings.join(', ')}.` : 'No eligible activity was observed in the recorded windows.'}</p>
      <p className="font-semibold">Confirmed control observations</p>
      <ul className="list-disc space-y-1 pl-5">{(check.facts ?? []).map((fact, index) =>
        <li key={`${fact.journey}-${fact.signal}-${index}`}>{fact.journey}, {fact.phase}: {fact.signal}, {milliseconds.format(fact.from)}–{milliseconds.format(fact.to)} ms.</li>)}</ul>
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
      <p>Reasoning: removal is checked against the paired untouched path at both cart and review.</p>
    </>}
    <p><strong>Limits:</strong> {store.limits.join('; ')}.</p>
    <div><strong>Reproduction steps</strong><ol className="mt-1 list-decimal space-y-1 pl-5">{store.steps.map(step => <li key={step}>{step}</li>)}</ol></div>
  </Disclosure>
}

function StoreCard({ store }: { store: Store }) {
  const stages = journey(store)
  const delta = protectionDelta(store)
  return <article className="min-w-0 rounded-2xl border border-slate-300 bg-white p-5 shadow-sm sm:p-6">
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div><p className="text-sm font-semibold uppercase tracking-wide text-muted">Synthetic store</p><h2 className="mt-1 text-2xl font-bold">{store.id}</h2></div>
      <span className="rounded-full border border-slate-400 px-3 py-1 text-sm font-semibold">Recorded · completed</span>
    </div>
    <p className="mt-4 text-sm text-muted">{store.scope.inputs.sku} · quantity {store.scope.inputs.quantity} · standard shipping · {store.scope.currency}</p>
    <h3 className="mt-5 text-base font-bold">Checkout journey</h3>
    <ol className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-3">
      {stages.map((stage, i) => <li key={stage.stage} className="rounded-xl bg-mist p-3">
        <span className="block text-xs font-semibold uppercase tracking-wide text-muted">{i + 1}. {stage.stage}</span>
        <span className="mt-1 block text-lg font-bold">{money(stage.amount)}</span>
      </li>)}
    </ol>
    {delta && <div className="mt-4 rounded-xl border-l-4 border-teal-800 bg-teal-50 p-4 text-sm leading-6">
      <p className="font-bold">After removing protection</p>
      <p>Cart: {money(delta.beforeCart)} − {money(delta.protection)} = {money(delta.afterCart)}.</p>
      <p>Review: {money(delta.beforeReview)} − {money(delta.protection)} = {money(delta.afterReview)}.</p>
      <p className="mt-1">Both totals fell by {money(delta.protection)}. The separate {money(delta.retained)} handling fee remains in the review total.</p>
    </div>}
    <div className="mt-5 space-y-2">
      {(Object.keys(checkLabels) as CheckName[]).map(name => <CheckCard key={name} store={store} name={name} />)}
    </div>
    <p className="mt-4 break-all text-xs text-muted">Verified source run {store.provenance.run} · JSON SHA-256 {store.provenance.digest}</p>
  </article>
}

export default function App() {
  return <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
    <header className="mb-7 max-w-3xl">
      <p className="text-sm font-bold uppercase tracking-widest text-teal-900">TrustProbe · {snapshots.label}</p>
      <h1 className="mt-2 text-3xl font-bold tracking-tight sm:text-4xl">Recorded results</h1>
      <p className="mt-3 text-base leading-7 text-slate-800">A side-by-side view of verified synthetic-store reports. These results describe the named fixture and its recorded scope; they do not establish intent.</p>
      <p className="mt-2 text-sm text-slate-700">Scope: one synthetic lamp, fixed INR checkout, pre-order review only. No live scan is available.</p>
      <a className="mt-4 inline-flex font-semibold text-teal-950 underline decoration-2 underline-offset-4" href="/instructions.html">Open bundled local run instructions</a>
    </header>
    <section aria-label="Recorded store comparison" className="grid grid-cols-1 items-start gap-5 lg:grid-cols-2">
      {snapshots.stores.map(store => <StoreCard key={store.id} store={store} />)}
    </section>
    <footer className="mt-7 border-t border-slate-300 pt-4 text-sm text-slate-700">
      Amounts are derived from verified JSON evidence in integer paise. Source run: {snapshots.stores[0].provenance.run}; dashboard snapshot provenance is bundled with the build.
    </footer>
  </main>
}
