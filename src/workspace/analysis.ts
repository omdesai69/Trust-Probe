import { checkoutNumber, feeRule, tokens, type FeeInput } from '../fee-rule.ts'
import { extraRule, type ExtraInput } from '../extra-rule.ts'
import { consentRule } from '../consent-rule.ts'

export const labels = { fees: 'Mandatory fee', extras: 'Paid extra', consent: 'Consent' }
export type Kind = keyof typeof labels
export class InputError extends Error {}
export const limit = 8192

// Only called on parsed JSON and internally projected data. Arrays are ordered,
// object properties are not. No runtime objects cross the public text boundary.
function same(a: unknown, b: unknown): boolean {
  if (Object.is(a, b)) return true
  if (!a || !b || typeof a !== 'object' || typeof b !== 'object' ||
      Array.isArray(a) !== Array.isArray(b)) return false
  return Object.keys(a).length === Object.keys(b).length &&
    Object.entries(a).every(([k, v]) => Object.hasOwn(b, k) && same(v, Reflect.get(b, k)))
}
const parsedData = () => false // JSON.parse without a reviver cannot create proxies.
const fees = feeRule(parsedData).checkFees
const extras = extraRule(parsedData, same)
const consent = consentRule(parsedData)

function parse(source: string, kind: Kind): unknown {
  if (typeof source !== 'string' || source.length > limit || new TextEncoder().encode(source).length > limit)
    throw new InputError('Use a UTF-8 input file of at most 8,192 bytes.')
  // Scan container boundaries outside strings before building the object graph.
  const counts: number[] = []
  let members = 0
  for (const [token] of tokens(source)) {
    if (token === '[' || token === '{') {
      if (counts.push(1) > 8) throw new InputError('Use the flat v1 example. Nesting exceeds eight levels.')
    } else if (token === ']' || token === '}') counts.pop()
    else if (token === ',') {
      if (++counts[counts.length - 1] > 128) throw new InputError('Use at most 128 entries per list.')
    } else if (token === ':') members++
    else if (token.startsWith('"')) {
      if (token.length > 146) throw new InputError('Use short synthetic tokens and the exact example fields.')
    } else if (kind !== 'consent' && !checkoutNumber(token)) {
      throw new InputError('Use nonnegative whole paise without signs, fractions or exponents.')
    }
  }
  let data: unknown
  try { data = JSON.parse(source) } catch { throw new InputError('Use valid JSON with double quotes and no trailing commas.') }
  if (members !== (JSON.stringify(data).match(/"(?:[^"\\]|\\.)*"\s*:/g)?.length ?? 0))
    throw new InputError('Remove duplicate fields. Each key must occur once per object.')
  return data
}

export function analyze(kind: Kind, source: string) {
  return score(kind, parse(source, kind))
}

// Release-only synthetic mapping revision. Keep the token out of detector inputs and reports.
export function analyzeRelease(kind: Kind, source: string) {
  const input = parse(source, kind)
  if (!input || typeof input !== 'object' || !Object.hasOwn(input, 'fixture')) return score(kind, input)
  const { fixture, ...fields } = input as Record<string, unknown>
  if (typeof fixture !== 'string' || !/^[A-Z][A-Z0-9_-]{0,31}$/.test(fixture)) throw new InputError('Invalid fixture')
  const review = score(kind, fields)
  if (review.key) review.key = 'fixture:' + fixture + ':' + review.key
  return review
}

function score(kind: Kind, input: unknown) {
  if (kind === 'fees') {
    const result = fees(input)
    if (result.outcome === 'invalid') throw new InputError(result.reason + '. ' + result.next)
    const { product, review } = (input as FeeInput).views
    return { kind, key: JSON.stringify([product.item, product.base, review.handling]), result }
  }
  if (kind === 'extras') {
    const result = extras(input)
    if (result.outcome === 'invalid') throw new InputError(result.reason)
    const { untouched: a, replay: b } = input as ExtraInput
    const option = [a?.cart?.extra, b?.cart?.extra].find(x => x && x !== 'none')
    const key = option && option !== 'none' ? JSON.stringify([a?.product?.item, a?.product?.base,
      a?.product?.mandatory, a?.cart?.mandatory, a?.review?.mandatory, option.id, option.amount]) : null
    return { kind, key, result }
  }
  const result = consent(input)
  if (result.outcome === 'invalid') throw new InputError(result.next)
  return { kind, key: result.support, result }
}

export type Review = ReturnType<typeof analyze>
