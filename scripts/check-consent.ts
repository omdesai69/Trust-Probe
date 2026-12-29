import { run, finish } from './local-check.ts'
import { checkConsent, consentFailure } from '../consent.ts'
import { reportConsent } from '../consent-report.ts'

const args = process.argv.slice(2)
function output(result: ReturnType<typeof checkConsent>) {
  finish(result.outcome === 'invalid' ? consentFailure(result.reason) : result)
}
if (args.at(-1) === '--report') {
  output(run('consent', args.slice(0, -1), input => {
    const { result, directory } = reportConsent(input)
    if (directory) console.error('Open ' + directory + '/report.html')
    return result
  }))
} else {
  output(run('consent', args, checkConsent))
}
