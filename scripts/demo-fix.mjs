import { readFileSync, writeFileSync } from 'node:fs'
import { loadPairs, project, verifyPairs } from './fix-pairs.mjs'

const file = new URL('../src/data/fixes.json', import.meta.url)
const money = n => '₹' + (n / 100).toFixed(2)
try {
  const pairs = loadPairs()
  if (process.argv[2] === '--write') {
    writeFileSync(file, JSON.stringify(project(pairs), null, 2) + '\n')
  }
  const results = verifyPairs(pairs, JSON.parse(readFileSync(file, 'utf8')))
  const [late, early] = results.fees
  const [wrap, choice] = results.extras
  const [before, after] = results.consent
  const change = (a, b) => a.outcome + ' → ' + b.outcome
  console.log('Mug · ' + change(late, early) + '. Show ' + money(early.fee) + ' on the product page instead of at review. Both totals ' + money(early.total) + '.')
  console.log('Print · ' + change(wrap, choice) + '. Require selection. Removal saves ' + money(wrap.wrap) + ' once across cart and review. Postage stays ' + money(choice.postage) + '.')
  console.log('Consent · ' + change(before, after) + '. Metrics ' + before.rejectDelay + ' ms after Reject → none observed after Reject. All ' + after.controls + ' Accept controls passed.')
  console.log('Next: npm run check:fees -- examples/fees/upfront.json')
} catch {
  console.error('Example verification failed. Check the six observations and projection with node --test tests/fix-pairs.ts.')
  process.exitCode = 1
}
