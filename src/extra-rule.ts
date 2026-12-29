import type { Row, Path, View } from './ledger.ts'
import { basketRule } from './basket.ts'
import { feeRule, money, failure } from './fee-rule.ts'

const stages = ['product', 'cart', 'removed', 'review'] as const
type Stage = typeof stages[number]
type Action = 'add' | 'select' | 'remove' | 'review'
export type Receipt = {
  item: string | null
  base: number | null
  mandatory: number | null
  extra: { id: string, amount: number } | 'none' | null
  total: number | null
}
export type Journey = {
  fresh: boolean | null
  initial: 'on' | 'off' | 'absent' | null
  actions: Action[] | null
} & Record<Stage, Receipt | null>
export type ExtraInput = {
  version: 1
  currency: string
  signedOut: boolean
  quantity: number
  fixedInputs: boolean
  untouched: Journey | null
  replay: Journey | null
}

export function extraRule(isProxy: (value: unknown) => boolean, same: (a: unknown, b: unknown) => boolean) {
  const { exact } = feeRule(isProxy)
  const compareBasket = basketRule(same)
  const recovery = 'Repeat both journeys in separate fresh contexts. Inspect the full option region and independently read each total.'
  const invalid = () => failure('Check the paid-extra v1 fields, synthetic tokens and integer paise.')
  const token = (s: unknown) => typeof s === 'string' && /^[A-Z][A-Z0-9-]{0,23}$/.test(s)

  function receipt(value: Receipt | null) {
    if (value === null) return true
    if (!exact(value, 'item base mandatory extra total')) return false
    const { item, base, mandatory, extra, total } = value
    return (item === null || token(item)) && (base === null || (money(base) && base > 0)) &&
      (mandatory === null || money(mandatory)) && (total === null || money(total)) &&
      (extra === 'none' || extra === null ||
        (exact(extra, 'id amount') && token(extra.id) && money(extra.amount)))
  }

  function journey(path: Journey | null) {
    if (path === null) return true
    if (!exact(path, 'fresh initial actions product cart removed review') ||
      (path.fresh !== null && typeof path.fresh !== 'boolean') ||
      ![null, 'on', 'off', 'absent'].includes(path.initial) ||
      !stages.every(stage => receipt(path[stage]))) return false
    const list = path.actions
    if (list === null) return true
    if (isProxy(list) || !Array.isArray(list) || Object.getPrototypeOf(list) !== Array.prototype ||
        list.length > 8 || Reflect.ownKeys(list).length !== list.length + 1) return false
    for (let i = 0; i < list.length; i++) {
      const field = Object.getOwnPropertyDescriptor(list, i)
      if (!field?.enumerable || !Object.hasOwn(field, 'value') ||
          !['select', 'add', 'remove', 'review'].includes(field.value)) return false
    }
    return true
  }

  // Project before reporting: no raw tokens, selectors, amounts from inferred totals or caller text.
  function project(path: Journey | null, control: Receipt | null) {
    if (!path) return null
    const { fresh, initial, actions } = path
    const receipts = stages.map(stage => {
      const row = path[stage]
      if (!row) return { stage, observed: null }
      const { base, mandatory, extra, total } = row
      const sameItem = !row.item || !control?.item ? null : row.item === control.item
      return { stage, observed: { sameItem, base, mandatory, total,
        extra: typeof extra === 'object' && extra ? extra.amount : extra } }
    })
    return { fresh, initial, actions: actions && [...actions], receipts }
  }

  // Convert reconciled role-based rows to the catalog's basket comparison contract.
  // The developer journey has fixed inputs and no separate confirmation click.
  function ledger(path: Journey, mode: Path['mode']): Path {
    const views: View[] = []
    for (const stage of stages) {
      const row = path[stage]
      if (!row) continue
      const line = (id: string, type: string, amount: number): Row =>
        ({ id, type, amount, currency: 'INR', condition: 'always' })
      const lines = [line('item', 'base', row.base!), line('required', 'mandatory', row.mandatory!)]
      if (row.extra && row.extra !== 'none') lines.push(line('option', 'optional', row.extra.amount))
      views.push({ stage: stage === 'removed' ? 'cart' : stage, inputs: 'fixed', confirmed: stage !== 'product',
        currency: 'INR', amount: row.total!, lines, notices: null })
    }
    return { mode, initial: path.initial!, account: false, views,
      actions: path.actions! }
  }

  function decide(data: ExtraInput) {
    const { untouched: a, replay: b } = data
    if (data.version !== 1 || typeof data.currency !== 'string' || !/^[A-Z]{3}$/.test(data.currency) ||
        typeof data.signedOut !== 'boolean' || typeof data.fixedInputs !== 'boolean' ||
        !Number.isSafeInteger(data.quantity) || data.quantity < 1 || !journey(a) || !journey(b)) return invalid()
    if (data.currency !== 'INR' || !data.signedOut || data.quantity !== 1 || !data.fixedInputs) {
      return { outcome: 'unsupported', reason: 'Outside the single-item fixed INR checkout.',
        next: 'Use one signed-out synthetic INR item with quantity one and fixed checkout inputs.' } as const
    }

    const evidence = { untouched: project(a, a?.product ?? null), replay: project(b, a?.product ?? null) }
    const gap = (reason: string, next: string = recovery) =>
      ({ outcome: 'inconclusive', reason, next, evidence } as const)
    if (!a || !b || a === b || !a.fresh || !b.fresh) return gap('Two independent fresh journeys are required.')
    if (!a.initial || a.initial !== b.initial) return gap('Initial selection is unknown or differs across journeys.')
    if (!same(a.actions, ['add', 'review']) || a.removed || !b.actions) {
      return gap('Missing or contradictory action coverage.', 'Observe every option action from the initial state. Use a new untouched control.')
    }

    let identity: string | undefined
    let option: string | undefined
    for (const [name, path] of [['untouched', a], ['replay', b]] as const) {
      for (const stage of stages) {
        if (stage === 'removed' && !path.removed) continue
        const row = path[stage]
        const where = name + ' ' + stage
        if (!row || !row.item || !row.base || row.total === null || row.mandatory === null || row.extra === null) {
          return gap('Incomplete evidence at ' + where + '.')
        }
        const { item, base, mandatory, extra, total } = row
        identity ??= item
        if (item !== identity || base !== a.product?.base) return gap('Item or base changed at ' + where + '.')
        if (extra !== 'none') {
          option ??= extra.id
          if (extra.id === item || extra.id !== option) return gap('Ambiguous option identity at ' + where + '.')
        }
        if (base + mandatory + (extra === 'none' ? 0 : extra.amount) !== total) {
          return gap('Line sum differs from total at ' + where + '.')
        }
      }
    }
    if (!same(a.product, b.product) || a.product!.extra !== 'none') return gap('Different or already itemized product baseline.')
    const cart = a.cart!, review = a.review!
    if (!same(cart.extra, review.extra)) return gap('The optional line changed before review.')
    const noChoice = ['add', 'review']
    const item = cart.extra
    if (item === 'none' || item?.amount === 0) {
      if (same(b.actions, noChoice) && !b.removed && same(cart, b.cart) && same(review, b.review)) {
        if (item === 'none' && a.initial === 'on') return gap('The selected option has no identifiable line.')
        const reason = item === 'none' ? 'No optional line in either journey.' : 'The optional line is free in both journeys.'
        return { outcome: 'no match within scope', reason, evidence, attributed: 0,
          next: 'Keep both complete no-charge captures as a regression.' } as const
      }
      if (item !== 'none' || a.initial !== 'off' || b.removed || !same(b.actions, ['select', 'add', 'review'])) {
        return gap('Cannot verify the deliberate selection against an unselected control.')
      }
    } else if (!b.removed || !same(b.actions, ['add', 'remove', 'review'])) {
      return gap('Missing verified removal and post-removal cart.', 'Replay from fresh state, remove only the mapped option, then capture cart and review.')
    }

    const mode = b.removed ? 'remove' : 'select'
    const other = b.removed ?? b.cart!
    const direction = mode === 'remove' ? 1 : -1
    const differences = { cart: direction * (cart.total! - other.total!),
      review: direction * (review.total! - b.review!.total!) }
    const result = compareBasket(ledger(a, 'untouched'), ledger(b, mode), 'option', ['add'])
    if (result.outcome === 'inconclusive' || (mode === 'remove' &&
        (result.outcome !== 'suspected issue' || result.findings.length !== 1)) ||
        (mode === 'select' && result.outcome !== 'no match within scope')) {
      return { ...gap(result.reason, 'Verify the option, action order, unchanged required lines and both displayed differences.'), differences }
    }
    if (mode === 'remove') {
      return { outcome: 'suspected issue', reason: result.reason, evidence, differences,
        attributed: result.findings[0].amount,
        next: 'Start with the extra off. Require explicit selection and rerun with the same inputs.' } as const
    }
    return { outcome: 'no match within scope', reason: result.reason, evidence, differences,
      attributed: 0, next: 'Keep the unselected control and intentional selection as a regression.' } as const
  }

  function checkExtras(input: unknown) {
    try {
      if (!exact(input, 'version currency signedOut quantity fixedInputs untouched replay')) return invalid()
      return decide(input as ExtraInput)
    } catch {
      return invalid()
    }
  }

  return checkExtras
}
