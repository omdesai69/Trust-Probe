import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { readFileSync, readdirSync } from 'node:fs'
import { resolve, join } from 'node:path'
import { html, type Decision } from '../src/workspace/decision.ts'

// Independent labels. Run a new process per case and require a new HTML file.
export function verifyShop(cwd: string, browser: boolean) {
  const clean = 'no match within scope'
  const issue = 'suspected issue'
  const seen = new Set(readdirSync(cwd))
  for (const [name, exit, expected] of [
    ['regression',1,[issue,issue,issue]],
    ['current',0,[clean,clean,clean]],
    ['gap',2,[clean,clean,'inconclusive']]
  ] as const) {
    const command = browser ? resolve('scripts/shop-browser.ts') : 'gate.ts'
    const run = spawnSync(process.execPath,[command,name],{cwd,encoding:'utf8',timeout:140000})
    const lines = run.stdout.trim().split(/\r?\n/)
    const json = lines.filter(line => line.startsWith('{'))
    assert.equal(json.length,1,'Require one fresh decision for ' + name)
    if (!browser) assert.equal(lines.length,1)
    else {
      assert.equal(lines.filter(l => l.startsWith('pre-exec passed: local descriptors only,')).length,1)
      assert.equal(lines.filter(l => l === 'Playwright connected').length,1)
      const contexts = lines.filter(l => l.startsWith('Shop contexts'))
      assert.deepEqual(contexts,['Shop contexts created and closed: 6'])
      console.error(name, contexts[0])
      assert.equal(lines.filter(l => /^Chromium [0-9.]+ pipe control$/.test(l)).length,1)
    }
    const decision: Decision = JSON.parse(json[0])
    assert.equal(run.status,exit)
    assert.equal(decision.exit,exit)
    assert.equal(decision.origin,browser ? 'Contained browser · Separate shop · ' + name : 'In-memory simulation · Separate shop')
    assert.deepEqual(decision.rows.map(r => r.kind),['fees','extras','consent'])
    assert.deepEqual(decision.rows.map(r => r.after.outcome),expected)
    const [fees, extras, consent] = decision.rows.map(r => r.after.lines.join('\n'))
    assert(fees.includes('First visible: ' + (exit === 1 ? 'review' : 'product') + '. First charged: review.'))
    assert(fees.includes('₹337.50'))
    assert(extras.includes('Cart difference ₹20.00 · review difference ₹20.00.'))
    assert(extras.includes(exit === 1 ? 'initially on · add → remove → review' : 'initially off · select → add → review'))
    assert(extras.includes(exit === 1 ? 'Default charge: ₹20.00.' : 'Default charge: ₹0.00.'))
    assert(consent.includes('Accept controls: ' + (exit === 2 ? '2' : '3') + '/3.'))
    assert.deepEqual(consent.split('\n').filter(l => l.startsWith('Missing or')),exit === 2 ?
      ['Missing or uncertain: accept:missing:metrics'] : [])
    const paths = consent.split(/(?:idle|reject|accept) · document clock/)
    assert.deepEqual(consent.match(/(?:idle|reject|accept) · document clock/g),[
      'idle · document clock','reject · document clock','accept · document clock'
    ])
    assert.equal(paths.length,4)
    assert(!paths[1].includes('confirmation'))
    for (const [index, path] of paths.slice(1).entries()) {
      const starts = path.match(/measurement request started \(post\)/g) ?? []
      const measured = index === 1 ? exit === 1 : index === 2 && exit !== 2
      assert.equal(starts.length,Number(measured))
      assert.equal((path.match(/measurement request completed/g) ?? []).length,Number(measured))
      if (index !== 2) assert.doesNotMatch(path,/new (cookie|storage) presence/)
      if (index) assert.match(path,/ms · choice\n[\d.]+ ms · confirmation/)
    }
    assert.match(paths[3],/new cookie presence/)
    assert.match(paths[3],/new storage presence/)
    const opened = [...run.stderr.matchAll(/^Open (\.trustprobe-release-[\w-]+)\/report.html\r?$/gm)]
    assert.equal(opened.length,1)
    const folder = opened[0][1]
    assert(!seen.has(folder))
    seen.add(folder)
    const report = readFileSync(join(cwd,folder,'report.html'),'utf8')
    assert.equal(report,html(decision))
    assert.doesNotMatch(report + run.stdout + run.stderr,/SEED_PRIVATE|tp_measure|localStorage|127\.0\.0\.1|Set-Cookie:|"samples"|"traces"|STUDIO_V1|<script/i)
    if (browser) console.log('Observed studio',name,exit,expected.join(' / '))
  }
}
