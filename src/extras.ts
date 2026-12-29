import { types, isDeepStrictEqual } from 'node:util'
import { extraRule } from './extra-rule.ts'

export type { Receipt, Journey, ExtraInput } from './extra-rule.ts'
export const checkExtras = extraRule(types.isProxy, isDeepStrictEqual)
