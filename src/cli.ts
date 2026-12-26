import { mkdirSync, writeFileSync, renameSync } from 'node:fs'
import { isolate, withBrowser } from './host.ts'
import { journeys, load } from './scenario.ts'
import { capture } from './runner.ts'
import { report, verify } from './report.ts'
import type { Trace } from './observe.ts'

async function main() {
  const args = process.argv.slice(2)
  if (args.at(-1) === '--isolated') args.pop()
  const plan = load(args.length === 1 ? args[0] : '')
  if (process.platform !== 'linux') {
    console.error('Unsupported host. Use contained Linux x64.')
    process.exitCode = 1
    return
  }
  isolate()
  const result = await withBrowser(async browser => {
    const observations: Trace[] = []
    for (const journey of journeys) {
      try {
        observations.push(await capture(browser, plan.id, journey))
      } catch {
        return report(plan.id, browser.version(), observations, true)
      }
    }
    return report(plan.id, browser.version(), observations)
  })
  const json = verify(result)
  const incomplete = result.status !== 'completed'
  const file = 'reports/' + plan.id + (incomplete ? '.partial' : '') + '.json'
  mkdirSync('reports', { recursive: true })
  const temp = file + '.' + process.pid
  writeFileSync(temp, json + '\n', { mode: 0o600, flag: 'wx' })
  renameSync(temp, file)
  console.log(file, result.status, result.checks.consent.outcome)
  if (incomplete) process.exitCode = 1
}

main().catch(() => {
  console.error('Check the bundled scenario path and content, Linux containment, pins and report directory.')
  process.exitCode = 1
})
