import { capture } from './journal.ts'
import { evidence as checkoutInput } from './checkout.ts'
import { checkFees } from '../Trust-Probe/fees.ts'

const reporting = process.argv[2] === '--report'
if (process.argv.length !== (reporting ? 3 : 2)) {
  console.error('Use node run.ts or node run.ts --report')
  process.exit(2)
}

for (const notice of ['', 'Required binding ₹8.25', null]) {
  const input = checkoutInput(await capture(notice))
  const { result, directory } = reporting
    ? (await import('../Trust-Probe/fee-report.ts')).reportFees(input)
    : { result: checkFees(input), directory: null }
  if (directory) console.error('Open ' + directory + '/report.html')
  if (!('evidence' in result)) {
    console.log(result)
    process.exitCode = 2
    continue
  }
  const { outcome, firstObserved, firstCharged, amount, reason, next, evidence } = result
  console.log({ outcome, firstObserved, firstCharged, amount, total: evidence[2].total, reason, next })
}
