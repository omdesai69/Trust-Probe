import { test } from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { stores, scenario, load, parse, origin } from '../src/scenario.ts'
import { capture, permitted } from '../src/runner.ts'
import { isolate, withBrowser } from '../src/host.ts'

// Re-enter before registering tests so the parent never exits from an active test.
if (process.platform === 'linux') isolate()

test('only exact approved contracts and local paths', () => {
  for (const id of stores) assert.deepEqual(load('scenarios/' + id + '.json'), scenario(id))
  const plan = scenario(stores[0])
  for (const override of [
    { schema: 'scenario/2' }, { id: 'listener' }, { binding: 'listener' },
    { originRef: origin }, { script: 'SEED_PRIVATE' }, { markers: [] },
    { windowsMs: { ...plan.windowsMs, before: -1 } }, { journeys: ['submit'] },
    { signals: [] }, { routes: ['../'] }
  ]) assert.throws(() => parse(JSON.stringify({ ...plan, ...override })))
  assert.throws(() => parse(JSON.stringify(plan).replace('{', '{"\\u0069d":"SEED_PRIVATE",')))
  for (const file of ['https://example.invalid', '../secret.json', '-', 'scenarios/a.js']) {
    assert.throws(() => load(file))
  }
  const result = spawnSync(process.execPath, ['src/cli.ts', 'SEED_PRIVATE'], { encoding: 'utf8' })
  assert.equal(result.status, 1)
  assert.match(result.stderr, /scenario/)
  assert.doesNotMatch(result.stdout + result.stderr, /SEED_PRIVATE|wrapper/)
})

test('method, exact origin, route and navigation generation', () => {
  assert.ok(permitted(origin + '/', 'GET', true, false))
  assert.ok(permitted(origin + '/metrics', 'GET', false, true))
  for (const path of ['/submit', '/metrics?', '/metrics#', '/metrics?q=SEED_PRIVATE', '/login', '/']) {
    assert.ok(!permitted(origin + path, 'GET', false, true))
  }
  for (const changed of ['localhost', 'user@127.0.0.1', '127.0.0.2']) {
    assert.ok(!permitted(origin.replace('127.0.0.1', changed) + '/', 'GET', true, false))
  }
  assert.ok(!permitted(origin + '/metrics', 'POST', false, true))
  assert.ok(!permitted(origin + '/metrics', 'GET', true, true))
  assert.ok(!permitted(origin + '/', 'GET', true, true))
})

test('contained stops and fresh reader', { skip: process.platform !== 'linux' }, async () => {
  await withBrowser(async browser => {
    for (const variant of ['redirect', 'submit', 'external'] as const) {
      await assert.rejects(capture(browser, variant, 'reject'), /Journey blocked/)
      assert.equal(browser.contexts().length, 0)
    }
    const timeout = await capture(browser, 'timeout', 'idle')
    assert.ok(timeout.gap)
    assert.equal(browser.contexts().length, 0)
    const writer = await capture(browser, stores[0], 'accept')
    assert.ok(writer.samples.at(-1)?.storage && writer.samples.at(-1)?.cookie)
    const reader = await capture(browser, stores[0], 'reject')
    assert.ok(reader.samples.every(s => !s.storage && !s.cookie))
    assert.equal(browser.contexts().length, 0)
  })
})
