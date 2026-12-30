import { isolate, withBrowser } from '../src/host.ts'
import { cases, type Case } from '../examples/shop/shop.ts'
import { collectShop } from '../src/shop-browser.ts'
import { publish } from './check-release.ts'

const args = process.argv.slice(2)
if (args.at(-1) === '--isolated') args.pop()
const revision = (args[0] ?? 'current') as Case
if (!cases.includes(revision) || args.length > 1) {
  console.error('Use node scripts/shop-browser.ts [regression|current|gap] from the approved Linux source root.')
  process.exitCode = 2
} else if (process.platform !== 'linux' || process.arch !== 'x64') {
  console.error('Browser capture unavailable. Use the approved Linux x64 D4 profile. No new report.')
  process.exitCode = 2
} else {
  try {
    isolate()
    const result = await withBrowser(browser => collectShop(browser, revision))
    process.exitCode = publish(result, true)
  } catch {
    console.error('Browser capture stopped. Check D4, the pinned shell and visible shop controls. No new report.')
    process.exitCode = 2
  }
}
