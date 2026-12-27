import { writeFileSync } from 'node:fs'
import { portable } from './fee-report.ts'
import { checkConsent, windowsMs, consentFailure } from './consent.ts'

const { output, header, style, ink, escape, source } = portable

export function reportConsent(input: unknown) {
  const result = checkConsent(input)
  if (result.outcome === 'invalid') return { result, directory: null }
  try {
    const limits = 'Only mapped request starts and fresh cookie and local storage transitions count. Coverage and choice confirmation depend on the collector. Unmapped activity and server behavior are outside scope. No legal conclusion.'
    const rerun = 'Overwrite observations.json with fresh evidence and run npm run --silent check:consent -- observations.json --report'
    const record = { version: 1, rule: result.rule, source, windowsMs, limits, rerun, result }
    const json = JSON.stringify(record, null, 2) + '\n'
    const controls = Object.entries(result.controls).map(([key, ok]) => key + (ok ? ' observed' : ' missing'))
    const paths = result.evidence.map(t => {
      if (result.evidence.filter(other => other.journey === t.journey).length > 1) {
        return '<article><h3>' + t.journey + '</h3>Duplicate journey excluded</article>'
      }
      const observations = result.facts.filter(f => f.journey === t.journey).map(f =>
        '<li>' + f.signal + ' · ' + f.phase + ' · ' + f.from + '–' + f.to + ' ms</li>')
      return `<article><h3>${t.journey}</h3><p>Click ${t.click ?? '—'} · Confirmation ${t.ack ?? '—'} (ms)</p>
        ${observations.length ? '<ul>' + observations.join('') + '</ul>' : '<p>No scored measurement in this trace.</p>'}</article>`
    })
    const html = `${header}<title>Consent check</title>${style(ink[result.outcome])}</head><body><main>
<header><p>${source} · consent/1</p><h1>${result.outcome}</h1>
<p>Findings · ${escape(result.findings.join(', ') || 'None')}</p></header>
<section><h2>Observed activity</h2><p>Request times mark starts. Storage times bound writes. Post covers ${windowsMs.after} ms from confirmation. A start tied with a click or confirmation is uncertain.</p>
<div>${paths.join('')}</div><p>After acceptance · ${controls.join(', ')}</p>
<p>Evidence gaps · ${escape(result.gaps.join(', ') || 'None')}</p></section>
<section><h2>Next step</h2><p>${result.next}</p><p>${rerun}</p></section>
<footer>${limits}</footer><details><summary>Matching JSON</summary><pre>${escape(json)}</pre></details>
</main></body></html>\n`
    const directory = output('consent')
    writeFileSync(directory + '/result.json', json, { flag: 'wx', mode: 0o600 })
    writeFileSync(directory + '/report.html', html, { flag: 'wx', mode: 0o600 })
    return { result, directory }
  } catch {
    return { result: consentFailure('Report unavailable. Check local permissions.'), directory: null }
  }
}
