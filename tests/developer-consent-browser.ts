import { verifyObserved } from './observed-release.ts'
import assert from 'node:assert/strict'
import { isolate, withBrowser } from '../src/host.ts'
import { journeys, stores } from '../src/scenario.ts'
import { capture } from '../src/runner.ts'
import { checkConsent, type Trace } from '../consent.ts'
import labels from './labels.json' with { type: 'json' }

if (process.platform !== 'linux') throw Error('Requires approved contained Linux')
isolate(150000)
assert.deepEqual(stores, ['FairKart', 'ShadyKart'])
assert.deepEqual(journeys, ['idle', 'accept', 'reject'])
await withBrowser(async browser => {
  for (const store of stores) {
    const traces: Trace[] = []
    for (const journey of journeys) {
      const trace = await capture(browser, store, journey)
      assert.equal(browser.contexts().length, 0)
      assert.equal(trace.journey, journey)
      traces.push(trace)
    }
    const result = checkConsent({ version: 1, support: 'top', traces })
    verifyObserved('consent', { version: 1, support: 'top', traces }, result.outcome)
    assert('findings' in result)
    assert.deepEqual([result.outcome, result.findings], labels[(store + '-v1') as keyof typeof labels])
    assert.deepEqual(result.controls, { metrics: true, cookie: true, storage: true })
    assert.deepEqual(result.gaps, [])
    console.log(store, traces.map(t => t.journey).join(','), result.outcome,
      result.findings.join(',') || 'none', 'metrics+cookie+storage', 'gaps=0')
  }
})
