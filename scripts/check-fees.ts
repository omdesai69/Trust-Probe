import { checkFees } from '../src/fees.ts'
import { reportFees } from '../fee-report.ts'
import { run, finish } from './local-check.ts'

const args = process.argv.slice(2)
const reporting = args.at(-1) === '--report'
const result = reporting ? run('checkout', args.slice(0, -1), input => {
  const { result, directory } = reportFees(input)
  if (directory) console.error('Open ' + directory + '/report.html')
  return result
}) : run('checkout', args, checkFees)
finish(result)
