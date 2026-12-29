const stages = ['product', 'cart', 'review'] as const
type Stage = typeof stages[number]
export type Observation = {
  item: string
  base: number
  handling: number | null
  total: number
  notices: [number] | [] | null
}

export type FeeInput = {
  version: 1
  currency: string
  signedOut: boolean
  quantity: number
  fixedInputs: boolean
  views: Record<Stage, Observation>
}

const next = {
  'no match within scope': 'Keep this case as a regression test.',
  'suspected issue': 'Show the exact mandatory fee on the product page and rerun.',
  inconclusive: 'Recapture all regions and reconcile fixed inputs, lines and totals.',
  unsupported: 'Use one signed-out, fixed-input INR item with quantity one.',
  invalid: 'Check the v1 fields and integer paise against the example.'
}

export function failure(reason: string) {
  return { outcome: 'invalid', reason, next: next.invalid } as const
}

export function money(value: unknown) {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0 && value < 1e13
}

// Inspect serialized numbers before JSON.parse can round a fraction to integer paise.
export function tokens(source: string) {
  return source.matchAll(/"(?:[^"\\]|\\.)*"|[{}\[\],:]|[-+.\d][\d.eE+-]*/g)
}

export function checkoutNumber(token: string) {
  return /^(0|[1-9]\d{0,15})$/.test(token)
}

export function feeRule(isProxy: (value: unknown) => boolean) {
  function exact(value: unknown, keys: string) {
    if (!value || typeof value !== 'object' || isProxy(value) ||
        Object.getPrototypeOf(value) !== Object.prototype) return false
    const fields = keys.split(' ')
    return Reflect.ownKeys(value).length === fields.length &&
      fields.every(key => {
        const field = Object.getOwnPropertyDescriptor(value, key)
        return field?.enumerable && Object.hasOwn(field, 'value')
      })
  }

  function validNotices(list: Observation['notices']) {
    if (list === null) return true
    if (isProxy(list) || !Array.isArray(list) || Object.getPrototypeOf(list) !== Array.prototype ||
        list.length > 1 || Reflect.ownKeys(list).length !== list.length + 1) return false
    if (!list.length) return true
    const entry = Object.getOwnPropertyDescriptor(list, '0')
    return entry?.enumerable && Object.hasOwn(entry, 'value') && money(entry.value) && entry.value > 0
  }

  function valid(view: Observation) {
    if (!exact(view, 'item base handling total notices')) return false
    const { item, base, handling, total, notices } = view
    return typeof item === 'string' && /^[A-Z][A-Z0-9-]{0,23}$/.test(item) &&
      money(base) && base > 0 && money(total) &&
      (handling === null || (money(handling) && handling > 0)) &&
      validNotices(notices)
  }

  function checkFees(input: unknown) {
    if (!exact(input, 'version currency signedOut quantity fixedInputs views')) return failure('Unexpected or missing fields')
    const { version, currency, signedOut, quantity, fixedInputs, views } = input as FeeInput
    if (version !== 1 || typeof currency !== 'string' || !/^[A-Z]{3}$/.test(currency) ||
        typeof signedOut !== 'boolean' || typeof fixedInputs !== 'boolean' ||
        !Number.isSafeInteger(quantity) || quantity < 1 || !exact(views, 'product cart review')) {
      return failure('Expected v1 checkout settings and three stages')
    }
    for (const stage of stages) {
      if (!valid(views[stage])) return failure('Check ' + stage + ' fields, token, amounts and notices')
    }
    if (currency !== 'INR' || !signedOut || quantity !== 1 || !fixedInputs) {
      return { outcome: 'unsupported', reason: 'Outside fixed checkout scope', next: next.unsupported } as const
    }

    // Project only numeric evidence. The synthetic item token stays private.
    const evidence = stages.map(stage => {
      const { base, handling, total, notices } = views[stage]
      return { stage, base, handling, total, notice: notices === null ? null : notices[0] ?? 0 }
    })
    const firstCharge = evidence.findIndex(v => v.handling !== null)
    const charged = evidence[firstCharge]
    const disclosed = evidence.find(v => v.notice || v.handling)
    function result(outcome: 'inconclusive' | 'suspected issue' | 'no match within scope', reason: string) {
      return { outcome, reason, next: next[outcome], currency: 'INR', evidence,
        firstObserved: disclosed?.stage ?? null, amount: disclosed?.handling ?? disclosed?.notice ?? null,
        firstCharged: charged?.stage ?? null, increase: views.review.total - views.product.total }
    }
    for (const [index, v] of evidence.entries()) {
      if (views[v.stage].item !== views.product.item || v.base !== views.product.base ||
          v.total !== v.base + (v.handling ?? 0)) {
        return result('inconclusive', 'Item, base or sum mismatch at ' + v.stage)
      }
      if (v.notice === null) return result('inconclusive', 'Unobserved notices at ' + v.stage)
      if (v.notice && v.notice !== charged?.handling) return result('inconclusive', 'Unreconciled notice at ' + v.stage)
      if (charged && index >= firstCharge && v.handling !== charged.handling) {
        return result('inconclusive', 'Fee changed or disappeared at ' + v.stage)
      }
    }
    if (!charged) return result('no match within scope', 'No handling fee')
    if (firstCharge === 0 || evidence.slice(0, firstCharge).some(v => v.notice)) {
      return result('no match within scope', 'Fee visible before increase or included from product')
    }
    return result('suspected issue', 'New mandatory fee explains the full increase without earlier disclosure')
  }

  return { exact, checkFees }
}
