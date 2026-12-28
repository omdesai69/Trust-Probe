import { test } from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { consumer } from './consumer.ts'
import { reportFees } from '../fee-report.ts'
import type { FeeInput } from '../fees.ts'
import sample from '../examples/fees/upfront.json' with { type: 'json' }

const output = '.trustprobe-fees'
function cli(cwd: string, source: string, ...options: string[]) {
  writeFileSync(join(cwd, 'input.json'), source)
  const run = spawnSync(process.execPath, [resolve('scripts/check-fees.ts'), 'input.json', ...options],
    { cwd, encoding: 'utf8' })
  assert.doesNotMatch(run.stdout + run.stderr, /SEED|input\.json|<script>|https:|@[a-z]/i)
  return run
}

function pair(cwd: string, message: string) {
  const directory = /^Open (\.trustprobe-fees\/run-[a-zA-Z0-9]+)\/report\.html$/.exec(message.trim())![1]
  const folder = join(cwd, directory)
  assert.deepEqual(readdirSync(folder).sort(), ['report.html', 'result.json'])
  const html = readFileSync(join(folder, 'report.html'), 'utf8')
  const json = readFileSync(join(folder, 'result.json'), 'utf8')
  assert(Buffer.byteLength(html) <= 16384 && Buffer.byteLength(json) <= 4096)
  assert.doesNotMatch(html + json, /SEED|JOURNAL|Linen|MUG|input\.json|https?:|cookie|<script|<link|<img|<iframe|url\(|@import|\b(?:src|href|onload)=/i)
  assert(html.includes("default-src 'none'"))
  const embedded = html.split('<pre>')[1].split('</pre>')[0]
  assert.equal(embedded.replaceAll('&quot;', '"').replaceAll('&#39;', "'")
    .replaceAll('&lt;', '<').replaceAll('&gt;', '>').replaceAll('&amp;', '&'), json)
  const record = JSON.parse(json)
  assert.equal(record.version, 1)
  assert.equal(record.rule, 'mandatory-handling/1')
  assert(html.includes(record.result.outcome))
  assert(html.includes(record.action))
  return { html, record, directory }
}

test('same CLI decision and codes, fresh offline pair, missing evidence and scope', t => {
  const cwd = mkdtempSync(join(tmpdir(), 'fees-check-'))
  t.after(() => rmSync(cwd, { recursive: true }))
  const paths = new Set()
  for (const [notice, code, text] of [
    [[], 1, 'First observed: Review'],
    [[1250], 0, 'First observed: Product'],
    [null, 2, 'Coverage incomplete']
  ] as const) {
    const input = structuredClone(sample) as FeeInput
    for (const row of Object.values(input.views)) row.item = 'SEED-PRIVATE'
    input.views.product.notices = notice === null ? null : notice.length ? [notice[0]] : []
    const data = JSON.stringify(input)
    const normal = cli(cwd, data)
    assert.equal(normal.status, code)
    assert.equal(normal.stderr, '')
    const run = cli(cwd, data, '--report')
    assert.equal(run.status, code)
    assert.equal(run.stdout, normal.stdout)
    const { html, record, directory } = pair(cwd, run.stderr)
    paths.add(directory)
    assert.deepEqual(record.result, JSON.parse(normal.stdout))
    assert.match(html, /₹337\.50/)
    assert.match(html, /₹12\.50/)
    assert(html.includes(text))
    if (notice === null) assert.match(record.action, /Product/)
  }
  assert.equal(paths.size, 3)
  const outside = cli(cwd, JSON.stringify({ ...sample, currency: 'USD' }), '--report')
  assert.equal(outside.status, 2)
  const { html, record } = pair(cwd, outside.stderr)
  assert.match(html, /unsupported/)
  assert.match(record.action, /INR/)
  assert.doesNotMatch(html, /₹|no match within scope/)

  const free = structuredClone(sample)
  free.views.product.notices = []
  const noFee = cli(cwd, JSON.stringify({ ...free, views: { ...free.views, review: free.views.cart } }), '--report')
  assert.equal(noFee.status, 0)
  assert.match(pair(cwd, noFee.stderr).html, /None observed/)
  free.views.review.total = 30000
  const mismatch = cli(cwd, JSON.stringify(free), '--report')
  assert.equal(mismatch.status, 2)
  const uncertain = pair(cwd, mismatch.stderr)
  assert.match(uncertain.html, /−₹25\.00/)
  assert.match(uncertain.record.action, /base/)

  const before = readdirSync(join(cwd, output))
  for (const source of [
    '{"SEED":', ' '.repeat(8193), JSON.stringify({ ...sample, extra: '</pre><script>SEED</script>' }),
    JSON.stringify(sample).replace('MUG', 'https://invalid/SEED'),
    JSON.stringify(sample).replace('"notices":', '"notices":null,"notices":'),
    JSON.stringify(sample).replace('"base":32500,', '')
  ]) {
    const bad = cli(cwd, source, '--report')
    assert.equal(bad.status, 2)
    assert.equal(JSON.parse(bad.stdout).outcome, 'invalid')
    assert.equal(bad.stderr, '')
    assert.deepEqual(readdirSync(join(cwd, output)), before)
  }
})

test('programmatic reporting rejects forged verdicts and changing notice data', () => {
  const data = structuredClone(sample)
  let reads = 0
  Object.defineProperty(data.views.product.notices, '0', {
    get() { return ++reads === 1 ? 1250 : '<script>SEED</script>' }
  })
  const stable = structuredClone(sample)
  Object.defineProperty(stable.views.product.notices, '0', {
    enumerable: true, get() { reads++; return 1250 }
  })
  for (const value of [stable, data, { ...sample, outcome: 'no match within scope' }]) {
    const report = reportFees(value)
    assert.equal(report.result.outcome, 'invalid')
    assert.equal(report.directory, null)
    assert.doesNotMatch(JSON.stringify(report), /SEED/)
    assert.equal(reads, 0)
  }
})

test('existing output file blocks generation without replacement or stale path', t => {
  const cwd = mkdtempSync(join(tmpdir(), 'fees-block-'))
  t.after(() => rmSync(cwd, { recursive: true }))
  writeFileSync(join(cwd, output), 'preserve')
  const run = cli(cwd, JSON.stringify(sample), '--report')
  assert.equal(run.status, 2)
  assert.equal(run.stderr, '')
  assert.equal(readFileSync(join(cwd, output), 'utf8'), 'preserve')
  assert.match(run.stdout, /Report unavailable/)
})

test('separate developer run writes only its own journal observations', async t => {
  const { root, cwd, replay } = await consumer()
  t.after(() => rmSync(root, { recursive: true }))
  const run = spawnSync(process.execPath, ['run.ts', '--report'], { cwd, encoding: 'utf8' })
  assert.equal(run.status, 0)
  const messages = run.stderr.trim().split(/\r?\n/)
  assert.equal(messages.length, 3)
  const notices = ['', 'Required binding ₹8.25', null]
  for (const [index, message] of messages.entries()) {
    const { html, record } = pair(cwd, message)
    assert.deepEqual(record.result, await replay(notices[index]))
    assert.equal(record.result.amount, 825)
    assert.match(html, /₹198\.00/)
    assert.doesNotMatch(html, /₹337\.50|₹12\.50/)
  }
})
