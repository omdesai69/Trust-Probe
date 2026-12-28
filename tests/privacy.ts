import assert from 'node:assert/strict'
import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { verify } from '../src/report.ts'

const seed = 'TP010-SEED-DO-NOT-PUBLISH-7c91e6'
const input = JSON.parse(readFileSync('reports/ShadyKart.json', 'utf8'))
input.seededSecret = seed
assert.throws(() => verify(input))
const snapshot = readFileSync('src/data/recorded.json', 'utf8')
assert.equal(snapshot.includes(seed), false)
assert.equal(snapshot.includes('127.0.0.1:'), false)
assert.equal(snapshot.includes('Set-Cookie'), false)
assert.equal(snapshot.includes('SEED_PRIVATE'), false)
assert.deepEqual(Object.keys(JSON.parse(snapshot)), ['label', 'stores'])

function files(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap(entry => {
    const path = join(dir, entry.name)
    return entry.isDirectory() ? files(path) : [path]
  })
}
assert.equal(existsSync('dist/index.html'), true)
assert.equal(existsSync('dist/instructions.html'), true)
const built = files('dist')
assert(built.some(path => path.endsWith('.js')))
assert(built.some(path => path.endsWith('.css')))
for (const path of built) {
  const contents = readFileSync(path, 'utf8')
  assert.equal(contents.includes(seed) || contents.includes('SEED_PRIVATE'), false, `seeded value leaked in ${path}`)
  assert.equal(/sourceMappingURL|<img\b|@import\s+url\(/i.test(contents), false, `unreviewed asset reference in ${path}`)
  if (path.endsWith('.html')) {
    assert.equal(/(?:src|href)=["']https?:\/\//i.test(contents), false, `external asset reference found in ${path}`)
  }
  if (path.endsWith('.js')) {
    assert.doesNotMatch(contents, /node:(?:fs|assert|util|path)|checkFees\(|checkConsent\(|checkExtras\(|SEED_PRIVATE|\bMUG\b|\bPRINT\b|\bWRAP\b|reject:post:metrics:3|[A-Z]:\\Users\\/, 'private demo inputs or checker code')
    assert.equal(/\bXMLHttpRequest\b|\bWebSocket\b|\bsendBeacon\s*\(/i.test(contents), false,
      `runtime network client found in ${path}`)
    const fetchCalls = contents.match(/\bfetch\s*\(/g) ?? []
    assert(fetchCalls.length <= 1, `unexpected runtime fetch calls found in ${path}`)
    if (fetchCalls.length) {
      assert(contents.includes('same-origin'), `framework asset preloading is not same-origin in ${path}`)
    }
  }
}
console.log(`Privacy and static asset checks passed for ${built.length} built files`)
