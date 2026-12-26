import { mkdirSync, writeFileSync, renameSync } from 'node:fs'
import { isolate, withBrowser } from './host.ts'
import { journeys, load } from './scenario.ts'
import { checkout } from './checkout.ts'
import { capture } from './runner.ts'
import { report, verify, html } from './report.ts'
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
    try {
      const evidence = await checkout(browser, plan.id)
      return report(plan.id, browser.version(), observations, false, evidence.paths)
    } catch {
      return report(plan.id, browser.version(), observations, true)
    }
  })
  const json = verify(result)
  const incomplete = result.status !== 'completed'
  const file = 'reports/' + plan.id + (incomplete ? '.partial' : '')
  const page = html(result)
  mkdirSync('reports', { recursive: true })
  const temp = file + '.' + process.pid
  writeFileSync(temp + '.json', json + '\n', { mode: 0o600, flag: 'wx' })
  writeFileSync(temp + '.html', page, { mode: 0o600, flag: 'wx' })
  renameSync(temp + '.json', file + '.json')
  renameSync(temp + '.html', file + '.html')
  console.log(file, result.status, Object.values(result.checks).map(check => check.outcome))
  if (incomplete) process.exitCode = 1
}

main().catch(() => {
  console.error('Check the bundled scenario path and content, Linux containment, pins and report directory.')
  process.exitCode = 1
})
