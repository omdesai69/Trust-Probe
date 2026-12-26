import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { score } from './score.ts'
import { reconcile } from '../src/ledger.ts'
import frozen from './checkout-labels.json' with { type: 'json' }
import { verify, html } from '../src/report.ts'
import { stores } from '../src/scenario.ts'
import labels from './labels.json' with { type: 'json' }

function inspect() {
  for (const id of stores) {
    const file = 'reports/' + id + '.json'
    const source = readFileSync(file, 'utf8')
    const value = JSON.parse(source)
    const { outcome, findings, controls, gaps, facts } = value.checks.consent
    const expected = labels[(id + '-v1') as keyof typeof labels]
    if (verify(value) + '\n' !== source || value.scope.id !== id || value.status !== 'completed' ||
        /SEED_PRIVATE|127\.0\.0\.1:\d+|<script|Set-Cookie/i.test(source) ||
        gaps.length || !controls.metrics || !controls.cookie || !controls.storage ||
        JSON.stringify([outcome, findings]) !== JSON.stringify(expected)) throw Error()
    const page = readFileSync(file.replace('.json', '.html'), 'utf8')
    const evidence = page.split('<pre id="evidence">')[1].split('</pre>')[0]
      .replaceAll('&lt;', '<').replaceAll('&gt;', '>').replaceAll('&amp;', '&')
    const ledger = reconcile(value.checkout)
    if (html(value) !== page || evidence + '\n' !== source ||
        /SEED_PRIVATE|<script|<img|href(?!="#replay")|src=|url\(|@import|Set-Cookie/i.test(page) ||
        JSON.stringify(score(ledger)) !== JSON.stringify(frozen[id])) throw Error()
    const altered = structuredClone(value)
    altered.checkout[0].views[0].notices = null
    assert.throws(() => verify(altered))
    assert.throws(() => html(altered))
    console.log('Validated checkout', id, JSON.stringify([ledger.pricing, ledger.basket]))
    console.log(file, outcome, JSON.stringify({ controls, findings, gaps, facts }))
    // Only the validated synthetic projection crosses CI. Match the original
    // file digest when replaying it on a host without a browser.
    const sha256 = createHash('sha256').update(source).digest('hex')
    console.log('Verified observations', JSON.stringify({ id, sha256, observations: value.observations, checkout: ledger.paths }))
  }
}

try {
  inspect()
} catch {
  console.error('Report integrity, privacy or consent regression')
  process.exitCode = 1
}
