import { isDeepStrictEqual } from 'node:util'
import { reconcile } from './ledger.ts'
import type { Path } from './ledger.ts'
import { decide } from './consent.ts'
import { scenario, stores, journeys } from './scenario.ts'
import type { Store, Journey } from './scenario.ts'
import type { Trace } from './observe.ts'

function check(condition: unknown): asserts condition {
  if (!condition) throw Error('Invalid evidence')
}

function time(value: number) {
  check(Number.isFinite(value) && value >= 0 && value <= 120000)
  return value
}

function flag(value: boolean) {
  check(typeof value === 'boolean')
  return value
}

function normalize(t: Trace, journey: Journey) {
  check(t.journey === journey && t.samples.length > 0 && t.samples.length <= 64 &&
    t.starts.length <= 8 && Array.isArray(t.samples) && Array.isArray(t.starts))
  const click = t.click === null ? null : time(t.click)
  const ack = t.ack === null ? null : time(t.ack)
  check(click === null || (journey !== 'idle' && click >= t.ready))
  check(ack === null || (click !== null && ack >= click))
  const samples = t.samples.map(({ at, until, cookie, storage }, i) => {
    check(time(until) >= time(at) && (!i || at >= t.samples[i - 1].until))
    return { at, until, cookie: flag(cookie), storage: flag(storage) }
  })
  const starts = t.starts.map(({ signal, at, end }) => {
    check((signal === 'health' || signal === 'metrics') && time(end) >= time(at))
    return { signal, at, end }
  }).sort((a, b) => a.at - b.at || a.signal.localeCompare(b.signal))
  return { journey, ready: time(t.ready), click, ack, samples, starts, gap: flag(t.gap) }
}

export function report(id: Store, version: string, traces: Trace[], blocked = false, paths: Path[] = []) {
  check(stores.includes(id) && version === '159.0.8154.6')
  check(traces.length <= journeys.length && (blocked || traces.length === journeys.length))
  const observations = traces.map((trace, i) => normalize(trace, journeys[i]))
  const consent = decide(observations)
  const { paths: checkout, pricing, basket } = reconcile(paths)
  const covered = (outcome: string) => !['unsupported', 'inconclusive'].includes(outcome)
  const coverage = {
    consent: consent.gaps.length === 0,
    pricing: covered(pricing.outcome) && pricing.comparisons.length === 2 &&
      pricing.comparisons.every(c => !c.uncertain),
    basket: covered(basket.outcome)
  }
  const complete = Object.values(coverage).every(Boolean)
  const status = blocked ? 'stopped' : complete ? 'completed' : 'incomplete'
  return {
    schema: 'report/1', producer: 'TrustProbe/0.2', status,
    browser: { engine: 'Chromium', version, revision: '1255', profile: 'desktop-1280x800-UTC-1x' },
    scope: scenario(id), observationSchema: 'observations/2', observations, checkout,
    stop: blocked ? { step: journeys[traces.length] ?? 'checkout', reason: 'boundary-or-runtime' } : null,
    checks: { consent, pricing, basket },
    coverage,
    steps: ['Use fresh idle, accept and reject contexts. Check accept controls and look for eligible activity.',
      'Leave extras untouched. Read product disclosures, add one lamp and confirm the fixed shipping zone.',
      'Compare cart and final review totals. In a fresh cart remove any paid default and compare both totals again.',
      'Stop at review before ordering or payment.'],
    interpretation: 'Confirmed observations use document milliseconds. Only eligible starts and fresh transitions qualify.',
    limits: ['named synthetic signals only', 'transient and same-presence writes may be missed',
      'no proxy, worker, fingerprint or server-side coverage', 'top-level only', 'one synthetic template, fixed inputs, INR paise, one paid option at most',
      'no sign-in, orders or payments. Findings require review and do not establish intent.'],
    media: 'withheld-unreviewed-pixels',
    replay: ['npm ci', 'npx --no-install playwright install chromium --only-shell',
      'chmod +x experiments/tp-007b.py', 'npm run audit -- scenarios/' + id + '.json']
  }
}

export function verify(value: ReturnType<typeof report>) {
  const rebuilt = report(value.scope.id, value.browser.version, value.observations, value.status === 'stopped', value.checkout)
  check(isDeepStrictEqual(value, rebuilt))
  return JSON.stringify(rebuilt, null, 2)
}

function escape(text: string) {
  return text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
}

export function html(value: ReturnType<typeof report>) {
  const json = verify(value)
  const { scope, checks, checkout } = value
  const { consent, pricing, basket } = checks
  const rupees = (n: number) => (n < 0 ? '−₹' : '₹') + Math.floor(Math.abs(n) / 100) +
    '.' + String(Math.abs(n) % 100).padStart(2, '0')
  function list(items: string[]) {
    if (!items.length) return ''
    return '<ul>' + items.map(item => '<li>' + escape(item) + '</li>').join('') + '</ul>'
  }
  function display(row: { currency: string, amount: number }) {
    return row.currency === 'INR' ? rupees(row.amount) : row.currency + ' (amount withheld)'
  }
  const ledger = checkout.map(path => {
    const stages = path.views.map((view, index) => {
      const beforeRemoval = path.mode === 'remove' && index === 1
      const lines = view.lines.map(row => row.id + ' (' + row.type + ') ' + display(row))
      const notices = view.notices?.map(n => n.id + ' ' + n.type + ' ' + display(n) + ' ' + n.condition)
      return '<tr><th scope="row">' + view.stage + (beforeRemoval ? ' before removal' : '') + '</th><td>' + lines.join(', ') + '</td><td>' +
        (notices ? notices.join(', ') || 'Inspected, none' : 'Missing') + '</td><td>' +
        display(view) + '</td></tr>'
    })
    return '<h3>Path · ' + path.mode + '</h3><p>Initial extra toggle ' + path.initial + ' · ' +
      path.actions.join(' → ') + '</p><table><caption>Visible prices and disclosures</caption>' +
      '<thead><tr><th scope="col">Stage</th><th scope="col">Items</th><th scope="col">Disclosures</th><th scope="col">Total</th></tr></thead><tbody>' +
      stages.join('') + '</tbody></table>'
  }).join('')
  const changes = pricing.comparisons.map(c =>
    c.from + ' → ' + c.to + ' · ' + rupees(c.delta) + ' change, ' + rupees(c.optional) +
    ' optional, ' + rupees(c.explained) + ' explained, ' + rupees(c.residual) +
    ' remaining. ' + c.reasons.join('. ') + '. Earlier evidence in ' + c.regions.join(', '))
  if ('reason' in pricing && typeof pricing.reason === 'string') changes.push(pricing.reason)
  const controls = Object.entries(consent.controls).map(([key, pass]) => key + (pass ? ' passed' : ' missing'))
  const events = consent.facts.map(f => f.journey + ' · ' + f.phase + ' · ' + f.signal +
    ' at ' + f.from + '–' + f.to + ' ms')
  return `<!doctype html>
<html lang="en-IN"><head><meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${scope.id} | TrustProbe recorded results</title>
<style>
body{font:1.05rem/1.6 system-ui,sans-serif;color:#192f43;background:#fff;margin:auto;padding:1rem;max-width:62rem;overflow-wrap:anywhere}
h1,h2,summary{color:#104a47}h2{border-top:2px solid #85b1ab;padding-top:1rem}
table{border-collapse:collapse;width:100%;table-layout:fixed}
th,td{padding:.5rem;border:1px solid #607681;text-align:left;vertical-align:top}
thead,pre{background:#edf5f5}pre{padding:1rem;white-space:pre-wrap;overflow-wrap:anywhere}
summary{font-weight:bold;cursor:pointer;padding:.6rem}a:focus,summary:focus{outline:3px solid #853600}
</style></head><body><main>
<p>TrustProbe · Recorded results · ${value.status}</p><h1>${scope.id}</h1>
<p><a href="#replay">Local run instructions</a></p>
<p>Synthetic checkout · ${scope.inputs.sku}, quantity 1, standard shipping, no code. INR amounts use integer paise in the evidence.</p>
<h2>Consent · ${consent.outcome}</h2>
<p>${consent.findings.length ? 'Eligible activity: ' + consent.findings.join(', ') :
  consent.gaps.length ? 'Consent evidence is incomplete.' : 'No eligible activity observed.'} Accept controls: ${controls.join(', ')}.</p>
<p>${value.interpretation} Before choice ${scope.windowsMs.before} ms, acknowledgment budget ${scope.windowsMs.ackLimit} ms, after choice ${scope.windowsMs.after} ms.</p>
${list(consent.gaps)}<details><summary>Confirmed observations and timing</summary>${list(events)}</details>
<h2>Mandatory pricing · ${pricing.outcome}</h2>
${list(pricing.findings.map(f => f.stage + ' · ' + f.id + ' ' + rupees(f.amount)))}${list(changes)}
<h2>Paid extras · ${basket.outcome}</h2>
<p>${basket.reason}. ${basket.drops.length ? 'Cart and review differences respectively: ' + basket.drops.map(rupees).join(', ') + '. Each extra counts once.' : ''}</p>
${list(basket.findings.map(f => f.id + ' ' + rupees(f.amount)))}
<h2>Confirmed checkout observations</h2>${ledger}
<h2>Coverage limits</h2>${list(value.limits)}<p>Screenshots withheld because pixels have not been reviewed.</p>
<h2 id="replay" tabindex="-1">Reproduce on contained Linux x64</h2><pre>${escape(value.replay.join('\n'))}</pre>${list(value.steps)}
<details><summary>Complete versioned evidence in JSON</summary><pre id="evidence">${escape(json)}</pre></details>
</main></body></html>
`
}
