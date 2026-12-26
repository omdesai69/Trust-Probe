import { copyFileSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { html } from '../src/report.ts'
import assert from 'node:assert/strict'

const read = path => readFileSync(path, 'utf8')
const { stores } = JSON.parse(read('src/data/recorded.json'))
const files = ['index.html', 'instructions.html']
for (const name of readdirSync('dist/assets')) {
  assert(/^index-[\w-]+\.(js|css)$/.test(name))
  files.push('assets/' + name)
}
for (const store of stores) {
  const { id, provenance } = store
  const source = read('reports/' + id + '.json')
  const report = JSON.parse(source)
  const digest = createHash('sha256').update(source).digest('hex')
  const replay = process.env.GITHUB_ACTIONS === 'true' && process.argv.includes('--fixture-replay')
  if (!replay) assert.equal(digest, provenance.digest)
  assert.equal(report.scope.id, id)
  assert.equal(html(report), read('reports/' + id + '.html'))

  // Fresh fixture observations have different clock readings. Compare every
  // projected field, retaining journey, phase, signal, ordering and multiplicity.
  const { provenance: _source, id: _id, ...projection } = structuredClone(store)
  const facts = projection.checks.consent.facts
  const observed = report.checks.consent.facts
  assert.equal(observed.length, facts.length)
  if (replay) {
    for (const fact of facts) {
      delete fact.from
      delete fact.to
    }
  }
  const comparable = structuredClone(report)
  comparable.checks.pricing.reason ??= null
  assert.partialDeepStrictEqual(comparable, projection, id + ' differs from recorded evidence')
  for (const path of report.checkout) {
    for (const view of path.views) {
      assert.equal(view.lines.reduce((total, line) => total + line.amount, 0), view.amount)
    }
  }
  files.push(id + '.html')
}

const notices = ['react', 'react-dom', 'scheduler', 'tailwindcss'].map(name =>
  name + '\n' + read('node_modules/' + name + '/LICENSE'))
mkdirSync('release/Trust-Probe/assets', { recursive: true })
for (const file of files) {
  const source = file.includes('Kart.html') ? 'reports/' : 'dist/'
  copyFileSync(source + file, 'release/Trust-Probe/' + file)
}
writeFileSync('release/NOTICES.txt', [read('LICENSE'), ...notices].join('\n\n'))
copyFileSync('scripts/demo.mjs', 'release/demo.mjs')
writeFileSync('release/files.json', JSON.stringify(files))
