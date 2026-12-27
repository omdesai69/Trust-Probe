import { writeFileSync } from 'node:fs'
import { portable } from './fee-report.ts'
import { checkExtras } from './extras.ts'
import { failure } from './src/fees.ts'

const { output, format, escape, header, style, ink, source } = portable
const stages = { product: 'Product', cart: 'Cart', review: 'Review' }

export function reportExtras(input: unknown) {
  const result = checkExtras(input)
  if (result.outcome === 'invalid') return { result, directory: null }
  try {
    const scope = 'One optional line, one signed-out item, fixed INR inputs, two fresh journeys through review.'
    const limits = 'Item identity is relative to the first product. Developer mapping and action coverage determine reliability. Mandatory-fee timing and consent were not evaluated. No live audit or legal verdict.'
    const record = { version: 1, rule: 'basket/1', source, scope, limits, result, action: result.next,
      rerun: 'Capture both journeys again with the same mapping. Rerun your test or check:extras with fresh input and --report.' }
    const json = JSON.stringify(record, null, 2) + '\n'
    const titles = {
      'suspected issue': 'The paid extra appeared without a recorded opt-in',
      'no match within scope': 'No unchosen charge found within scope',
      inconclusive: 'The evidence is incomplete or inconsistent',
      unsupported: 'This checkout is outside the supported scope'
    }
    const rows: string[] = []
    if (result.evidence) {
      for (const [name, path] of [['Untouched', result.evidence.untouched], ['Replay', result.evidence.replay]] as const) {
        if (!path) {
          rows.push('<article><h3>' + name + '</h3>Missing journey</article>')
          continue
        }
        const receipts = path.receipts.flatMap(({ stage, observed }) => {
          if (!observed) return stage === 'removed' && !path.actions?.includes('remove') ? [] :
            ['<p>' + stage + ': Missing receipt</p>']
          const { sameItem, base, mandatory, total, extra } = observed
          const money = (n: number | null) => n === null ? 'Unknown' : format(n)
          return [`<h3>${stage === 'removed' ? 'Cart after removal' : stages[stage]}</h3>
            <dl><dt>Same item</dt><dd>${sameItem === null ? 'Unknown' : sameItem ? 'Yes' : 'No'}</dd>
            <dt>Base</dt><dd>${money(base)}</dd><dt>Required</dt><dd>${money(mandatory)}</dd>
            <dt>Extra</dt><dd>${extra === 'none' ? 'Absent' : money(extra)}</dd>
            <dt>Total</dt><dd>${money(total)}</dd></dl>`]
        })
        const initial = { on: 'Preselected', off: 'Off', absent: 'No control in inspected region' }
        rows.push(`<article><h2>${name}</h2><p>Fresh context: ${path.fresh === null ? 'Unknown' : path.fresh ? 'Yes' : 'No'}</p>
          <p>Initial: ${path.initial ? initial[path.initial] : 'Unknown'}</p>
          <p>Actions: ${escape(path.actions?.join(' → ') || 'Unknown')}</p>${receipts.join('')}</article>`)
      }
    }
    const charge = 'attributed' in result && result.attributed !== undefined ? 'Attributed once: ' + format(result.attributed) : 'Attribution unavailable'
    const delta = 'differences' in result && result.differences
      ? 'With minus without · Cart ' + format(result.differences.cart) + ' · Review ' + format(result.differences.review)
      : 'No paired price difference established.'
    const html = `${header}<title>TrustProbe · Paid extra</title>
${style(ink[result.outcome])}</head><body><main>
<header><p>TrustProbe · ${source}</p><strong>${escape(result.outcome)}</strong>
<h1>${titles[result.outcome]}</h1><p>${escape(result.reason)}.</p>
<p>${charge}</p><p>${delta}</p></header>
<section><h2>Observed receipts</h2><p>Use cart and review to verify a single charge. Keep required costs separate.</p>
<div>${rows.join('') || 'No supported receipts to compare.'}</div></section>
<section><h2>What to check next</h2><p>${escape(result.next)}</p><p>${record.rerun}</p></section>
<footer><p>${scope}</p><p>${limits}</p></footer>
<details><summary>View matching JSON · amounts in paise</summary><pre>${escape(json)}</pre></details>
</main></body></html>\n`
    if (Buffer.byteLength(json) > 8192 || Buffer.byteLength(html) > 24576) throw Error()
    const directory = output('extras')
    writeFileSync(directory + '/result.json', json, { flag: 'wx', mode: 0o600 })
    writeFileSync(directory + '/report.html', html, { flag: 'wx', mode: 0o600 })
    return { result, directory }
  } catch {
    return { result: failure('Report unavailable. Check the local output folder and write permissions.'), directory: null }
  }
}
