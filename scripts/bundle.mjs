import { copyFileSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import assert from 'node:assert/strict'

const read = path => readFileSync(path, 'utf8')
const { stores } = JSON.parse(read('src/data/recorded.json'))
const files = ['index.html', 'instructions.html']
for (const name of readdirSync('dist/assets')) {
  assert(/^index-[\w-]+\.(js|css)$/.test(name))
  files.push('assets/' + name)
}
for (const { id, provenance } of stores) {
  const digest = createHash('sha256').update(read('reports/' + id + '.json')).digest('hex')
  if (!(process.env.GITHUB_ACTIONS && process.argv.includes('--fixture-replay'))) assert.equal(digest, provenance.digest)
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
