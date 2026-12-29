import { types } from 'node:util'
import { feeRule } from './fee-rule.ts'

export { money, failure, type FeeInput, type Observation } from './fee-rule.ts'
export const { exact, checkFees } = feeRule(types.isProxy)
