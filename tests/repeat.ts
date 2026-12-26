import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { isDeepStrictEqual } from 'node:util'
import { stores } from '../src/scenario.ts'
import { verify, html } from '../src/report.ts'
import { reconcile } from '../src/ledger.ts'
import { score } from './score.ts'
import orders from './checkout-labels.json' with { type: 'json' }
import labels from './labels.json' with { type: 'json' }

if (process.platform !== 'linux' || process.arch !== 'x64') {
  console.error('Live repeats require contained Linux x64')
  process.exit(1)
}

function scan(content:string) {
  if (/SEED_PRIVATE|TP010-SEED-DO-NOT-PUBLISH|Set-Cookie|127\.0\.0\.1:\d+/i.test(content))
    throw Error('Privacy gate failed')
}

let missed = false
for (const id of stores) {
  let baseline:unknown
  for (let attempt = 1; attempt <= 3; attempt++) {
    const start = performance.now()
    const run = spawnSync(process.execPath,['src/cli.ts','scenarios/'+id+'.json'],{ encoding:'utf8', timeout:90000 })
    const elapsed = performance.now() - start
    scan(run.stdout ?? '')
    scan(run.stderr ?? '')
    console.log(id,attempt,elapsed.toFixed(1),'ms')
    if (run.status !== 0 || run.stderr || !run.stdout.includes('completed')) throw Error('Audit failed')
    missed ||= elapsed > 60000
    const file = 'reports/'+id
    const json = readFileSync(file+'.json','utf8')
    const page = readFileSync(file+'.html','utf8')
    scan(json)
    scan(page)
    const result = JSON.parse(json)
    if (verify(result)+'\n' !== json || html(result) !== page || result.scope.id !== id ||
        result.status !== 'completed' || /<img|<script/i.test(page)) throw Error('Report integrity failure')
    const { consent } = result.checks
    assert.deepEqual([consent.outcome,consent.findings],labels[(id+'-v1') as keyof typeof labels])
    assert.deepEqual(consent.gaps,[])
    assert.deepEqual(Object.values(consent.controls),[true,true,true])
    assert.deepEqual(score(reconcile(result.checkout)),orders[id])
    // Keep all semantic phases, controls, findings, coverage and checkout evidence.
    // Raw sampling cadence and event timestamps vary with the scheduler.
    const { observations, checks, ...metadata } = result
    const facts = consent.facts.map(({ from, to, ...fact }: { from:number, to:number }) => fact)
    const traffic = observations.map((trace: { journey:string, starts:{ signal:string }[] }) =>
      ({ journey:trace.journey, signals:trace.starts.map(entry => entry.signal) }))
    const normalized = { ...metadata, traffic, checks:{ ...checks, consent:{ ...consent, facts } } }
    baseline ??= normalized
    if (!isDeepStrictEqual(normalized,baseline)) throw Error('Evidence drift')
  }
  console.log(id,'three matching reports, CLI and offline files passed seed checks')
}
assert(!missed,'Scenario runtime exceeded 60 seconds')
