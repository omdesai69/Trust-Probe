import { types } from 'node:util'
import { consentRule } from './src/consent-rule.ts'

export type { Trace, Sample, Start } from './src/observe.ts'
export { windowsMs } from './src/windows.ts'
export { consentFailure, type ConsentInput } from './src/consent-rule.ts'
export const checkConsent = consentRule(types.isProxy)
