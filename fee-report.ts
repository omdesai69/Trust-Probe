import { lstatSync, mkdirSync, mkdtempSync, writeFileSync } from 'node:fs'
import { checkFees, failure, type FeeInput } from './src/fees.ts'

type Result = Exclude<ReturnType<typeof checkFees>, { outcome: 'invalid' }>
const stages = { product: 'Product', cart: 'Cart', review: 'Review' }
const source = 'Developer-supplied synthetic evidence'
const scope = 'One fixed mandatory handling fee · One signed-out item · Quantity one · Fixed inputs · INR'
const limits = 'No live audit or legal verdict. Consent and paid extras were not evaluated. Screenshots withheld for privacy. Coverage depends on your field mapping.'

function format(paise: number) {
  return (paise < 0 ? '−₹' : '₹') + Math.floor(Math.abs(paise) / 100) +
    '.' + String(Math.abs(paise) % 100).padStart(2, '0')
}

function escape(text: string) {
  return text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;').replaceAll("'", '&#39;')
}

function guidance(result: Result, input: FeeInput) {
  if (result.outcome === 'unsupported') {
    return [
      input.currency !== 'INR' && 'Use INR at every stage.',
      !input.signedOut && 'Capture a signed-out session.',
      input.quantity !== 1 && 'Use quantity one.',
      !input.fixedInputs && 'Hold destination, shipping and other inputs fixed.'
    ].filter(Boolean).join(' ')
  }
  if (result.outcome === 'inconclusive') {
    const gaps = result.evidence.filter(row => row.notice === null).map(row => stages[row.stage])
    const steps = []
    if (gaps.length) steps.push('Inspect the full notice region at ' + gaps.join(', ') +
      '. Record the exact amount or confirm the visible region is empty.')
    if (result.reason.startsWith('Item,')) steps.push('Verify the same item and base. Check that base plus fee equals the displayed total at this stage.')
    if (result.reason.startsWith('Unreconciled')) steps.push('Compare the disclosed amount with the actual handling line.')
    if (result.reason.startsWith('Fee changed')) steps.push('Verify that the same charge persists through review.')
    return steps.join(' ') || result.next
  }
  return result.next
}

const ink = {
  'suspected issue': '#963615', 'no match within scope': '#245846',
  inconclusive: '#765000', unsupported: '#504c68'
}
const header = `<!doctype html>
<html lang="en"><head><meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'">
<meta name="viewport" content="width=device-width, initial-scale=1">
`
function style(color: string) {
  return `<style>
*{box-sizing:border-box}body{margin:0 auto;padding:clamp(16px,4vw,48px);max-width:1040px;background:#f8f7f2;color:#202522;font:1rem/1.55 system-ui,sans-serif;overflow-wrap:anywhere}
header,section,footer{padding:1.1rem 0;border-bottom:1px solid #c9cdc5}
strong{color:${color};display:block;text-transform:uppercase;letter-spacing:.07em;font-size:.9rem;margin-bottom:.45rem}
h1,h2,h3,p{margin:0 0 .65rem}h1{font-size:clamp(1.8rem,5vw,3.1rem);letter-spacing:-.04em;line-height:1.12}
h2{font-size:1.3rem}div{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,16rem),1fr));gap:1rem}
article{background:white;border:1px solid #d4d8d1;border-radius:12px;padding:1rem}
dl{margin:0;display:grid;grid-template-columns:auto 1fr;gap:.45rem}dd{margin:0;text-align:right;font-variant-numeric:tabular-nums}
dt:last-of-type,dd:last-of-type{border-top:1px dashed #858d83;font-weight:700;padding-top:.6rem}
summary{cursor:pointer;padding:1rem 0;font-weight:600}summary:focus-visible{outline:3px solid #155daa}pre{white-space:pre-wrap;overflow-wrap:anywhere}
</style>`
}

// Shared by the two local writers. Only a checked result may supply report content.
function output(kind: 'fees' | 'extras') {
  const root = kind === 'fees' ? '.trustprobe-fees' : '.trustprobe-extras'
  mkdirSync(root, { recursive: true, mode: 0o700 })
  const info = lstatSync(root)
  if (!info.isDirectory() || info.isSymbolicLink()) throw Error()
  return mkdtempSync(root + '/run-')
}

export const portable = Object.freeze({ output, format, escape, header, style, ink: Object.freeze(ink), source })

function documentFor(input: FeeInput, result: Result) {
  const action = guidance(result, input)
  const record = { version: 1, rule: 'mandatory-handling/1', source, scope, limits, result, action,
    rerun: 'Repeat the same synthetic test through review. Recapture all three stages and rerun the same command with --report.' }
  const json = JSON.stringify(record, null, 2) + '\n'
  const titles = {
    'suspected issue': 'The charge appeared without earlier notice',
    'no match within scope': 'No undisclosed increase found within scope',
    inconclusive: 'The evidence is incomplete or inconsistent',
    unsupported: 'This checkout is outside the supported scope'
  }
  let summary = 'Disclosure and charges were not evaluated. No INR comparison is available.'
  let receipt = ''
  if ('evidence' in result) {
    const { evidence, firstObserved, firstCharged, amount, increase } = result
    const unknown = evidence.some(row => row.notice === null)
    const observed = firstObserved ? stages[firstObserved] : 'None observed'
    const charged = firstCharged ? stages[firstCharged] : 'None observed'
    summary = 'First observed: ' + observed + ' · First charged: ' + charged +
      (amount === null ? '' : ' · First amount: ' + format(amount))
    const rows = evidence.map(row => {
      const notice = row.notice === null ? 'Unknown' : row.notice === 0 ? 'Inspected, empty' : format(row.notice)
      const charge = row.handling === null ? 'No charge' : format(row.handling)
      return `<article><h3>${stages[row.stage]}</h3><dl>
        <dt>Item</dt><dd>${format(row.base)}</dd><dt>Fee notice</dt><dd>${notice}</dd>
        <dt>Fee charged</dt><dd>${charge}</dd><dt>Total</dt><dd>${format(row.total)}</dd></dl></article>`
    })
    receipt = `<section><h2>Product to review · ${format(increase)} change</h2>
      <p>${unknown ? 'Coverage incomplete. A notice may have been missed.' : 'All three notice regions inspected.'}
      A charge also counts as visible disclosure. Only charges enter the total.</p>
      <div>${rows.join('')}</div></section>`
  }
  const html = `${header}<title>${escape(result.outcome)} · TrustProbe fee check</title>
${style(ink[result.outcome])}</head><body><main>
<header><p>TrustProbe · ${source}</p><strong>${escape(result.outcome)}</strong>
<h1>${titles[result.outcome]}</h1><p>${escape(summary)}</p><p>${escape(result.reason)}.</p></header>
${receipt}
<section><h2>What to check next</h2><p>${escape(action)}</p><p>${record.rerun}</p></section>
<footer><p>One check only. ${scope}.</p><p>${limits}</p></footer>
<details><summary>View matching JSON · amounts in paise</summary><pre>${escape(json)}</pre></details>
</main></body></html>\n`
  return { html, json }
}

// Accept observations only. Never render a caller-supplied verdict or arbitrary text.
export function reportFees(input: unknown) {
  let result: ReturnType<typeof checkFees>
  try {
    result = checkFees(input)
    // A programmatic caller could supply a changing array accessor instead of JSON data.
    if ('evidence' in result && result.evidence.some(row =>
      row.notice !== null && (!Number.isSafeInteger(row.notice) || row.notice < 0 || row.notice >= 1e13))) {
      return { result: failure('Invalid notice amount'), directory: null }
    }
  } catch {
    return { result: failure('Unreadable checkout fields'), directory: null }
  }
  if (result.outcome === 'invalid') return { result, directory: null }
  try {
    const { html, json } = documentFor(input as FeeInput, result)
    if (Buffer.byteLength(json) > 4096 || Buffer.byteLength(html) > 16384) throw Error()
    const directory = output('fees')
    writeFileSync(directory + '/result.json', json, { flag: 'wx', mode: 0o600 })
    writeFileSync(directory + '/report.html', html, { flag: 'wx', mode: 0o600 })
    return { result, directory }
  } catch {
    return { result: failure('Report unavailable. Check the local output folder and write permissions.'), directory: null }
  }
}
