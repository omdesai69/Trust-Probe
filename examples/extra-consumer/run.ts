import { checkExtras } from '../Trust-Probe/extras.ts'
import { reportExtras } from '../Trust-Probe/extra-report.ts'
import { collect } from './checkout.ts'
import { openOffline } from './shops.ts'

const args = process.argv.slice(2)
const save = args.at(-1) === '--report'
if (save) args.pop()
const [shop, start] = args
if ((shop !== 'print' && shop !== 'trail') || !['on', 'off'].includes(start) || args.length !== 2) {
  console.error('Use node run.ts print|trail on|off [--report]')
  process.exit(2)
}
const input = await collect(openOffline(shop, start === 'on'), shop, true)
const { result, directory } = save ? reportExtras(input) : { result: checkExtras(input), directory: null }
if (directory) console.error('Open ' + directory + '/report.html')
console.log(JSON.stringify(result, null, 2))
process.exitCode = result.outcome === 'no match within scope' ? 0 : result.outcome === 'suspected issue' ? 1 : 2
