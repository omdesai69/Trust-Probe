import { basketRule, line, paid } from './basket.ts'
import { isDeepStrictEqual as equal } from 'node:util'

export type Row = {
  id: string, type: string, amount: number, currency: string, condition: string
}
export type View = {
  stage: 'product' | 'cart' | 'review', inputs: 'fixed', confirmed: boolean,
  amount: number, currency: string, lines: Row[], notices: Row[] | null
}
export type Path = {
  mode: 'untouched' | 'remove' | 'select', initial: 'absent' | 'on' | 'off',
  actions: ('add' | 'select' | 'confirm' | 'remove' | 'review')[], views: View[], account: boolean
}

const clean = 'no match within scope'
const issue = 'suspected issue'
const gap = 'inconclusive'
const kinds: Record<string, string> = {
  lamp: 'base', handling: 'mandatory', service: 'mandatory', delivery: 'mandatory',
  tax: 'mandatory', protection: 'optional', warranty: 'optional', gift: 'optional',
  bundle: 'included', discount: 'discount'
}

function requireFact(ok: unknown): asserts ok {
  if (!ok) throw Error('Invalid checkout evidence')
}

function amount(n: number) {
  requireFact(Number.isSafeInteger(n) && Math.abs(n) < 1e13)
  return n
}

// Rebuild from catalog fields before persistence and again on import.
function project(path: Path): Path {
  const { mode, initial, account } = path
  requireFact(['untouched', 'remove', 'select'].includes(mode) &&
    ['absent', 'on', 'off'].includes(initial) && typeof account === 'boolean')
  requireFact(path.actions.length <= 4 && path.views.length <= 4)
  const actions = path.actions.map(action => {
    requireFact(['add', 'confirm', 'review', 'remove', 'select'].includes(action))
    return action
  })
  const currency = (code: string) => {
    requireFact(code === 'INR' || code === 'USD')
    return code
  }
  function rows(list: Row[], notice: boolean) {
    requireFact(list.length <= 10)
    return list.map(row => {
      const { id, type, condition } = row
      requireFact(typeof id === 'string' && Object.hasOwn(kinds, id) && (notice ?
        ['fixed', 'quote', 'included'].includes(type) : type === kinds[id]))
      requireFact(condition === (type === 'quote' ? 'confirm' : 'always'))
      return { id, type, condition, amount: amount(row.amount), currency: currency(row.currency) }
    })
  }
  const views = path.views.map(view => {
    const { stage, inputs, confirmed } = view
    requireFact(['product', 'cart', 'review'].includes(stage) && inputs === 'fixed' &&
      typeof confirmed === 'boolean')
    return { stage, inputs, confirmed, amount: amount(view.amount), currency: currency(view.currency),
      lines: rows(view.lines, false), notices: view.notices === null ? null : rows(view.notices, true) }
  })
  return { mode, initial, actions, views, account }
}

function valid(view: View) {
  const unique = (rows: Row[]) => new Set(rows.map(row => row.id)).size === rows.length
  return unique(view.lines) && unique(view.notices ?? []) && line(view, 'lamp')?.amount === 100000 &&
    view.confirmed === (view.stage !== 'product') &&
    view.lines.every(row => row.type === 'discount' ? row.amount <= 0 : row.amount >= 0) &&
    view.lines.reduce((sum, row) => sum + row.amount, 0) === view.amount
}

function price(views: View[]) {
  const comparisons = []
  const findings: { id: string, amount: number, stage: string }[] = []
  for (let i = 1; i < views.length; i++) {
    const earlier = views.slice(0, i)
    const from = views[i - 1]
    const to = views[i]
    const regions = earlier.map(v => 'untouched/' + v.stage + '/notices')
    const delta = to.amount - from.amount
    const optional = paid(to).reduce((n, row) => n + row.amount, 0) -
      paid(from).reduce((n, row) => n + row.amount, 0)
    let explained = 0
    const candidates: Row[] = []
    const reasons: string[] = []
    let coverageGap = false
    let conflictingDisclosure = false
    for (const row of to.lines) {
      const prior = line(from, row.id)
      if (row.type !== 'mandatory') continue
      const notices = earlier.flatMap(v => v.notices ?? []).filter(n => n.id === row.id)
      const quote = row.id === 'delivery' || row.id === 'tax'
      const consistent = notices.every(n => n.amount === row.amount && n.type === (quote ? 'quote' : 'fixed'))
      if (prior?.amount === row.amount) {
        if (!consistent) {
          conflictingDisclosure = true
          reasons.push('conflicting amount or condition')
        }
        continue
      }
      if (!row.amount) continue
      if (earlier.some(v => v.notices === null)) {
        coverageGap = true
        reasons.push('missing earlier disclosure region')
      } else if (notices.length && consistent &&
          (quote ? !from.confirmed && to.confirmed : !prior)) {
        explained += row.amount - (prior?.amount ?? 0)
        reasons.push(row.id + (quote ? ' quote reconciled after confirmation' : ' disclosed upfront'))
      } else if (notices.length || prior || quote) {
        coverageGap = true
        reasons.push('conflicting amount or condition')
      } else candidates.push(row)
    }
    const residual = delta - optional - explained
    const stable = from.lines.every(row => line(to, row.id) &&
      (row.type !== 'discount' || equal(row, line(to, row.id)))) &&
      to.lines.every(row => row.type !== 'discount' || equal(row, line(from, row.id)))
    const proven = stable && !coverageGap &&
      candidates.length === 1 && candidates[0].amount === residual &&
      residual > 0 && views.slice(i).every(view => equal(line(view, candidates[0].id), candidates[0]))
    if (proven) {
      findings.push({ id: candidates[0].id, stage: to.stage, amount: residual })
      reasons.push('new mandatory line accounts for the unexplained increase')
    }
    const uncertain = conflictingDisclosure || coverageGap || !stable || (!proven && (residual !== 0 || candidates.length > 0))
    if (!reasons.length) reasons.push(uncertain ? 'unreconciled change' : 'no new mandatory increase')
    comparisons.push({ from: from.stage, to: to.stage, regions, delta, optional, explained,
      residual, reasons, uncertain })
  }
  return { rule: 'pricing/1', outcome: findings.length ? issue :
    comparisons.some(c => c.uncertain) ? gap : clean, comparisons, findings }
}

function basket(base: Path, pair?: Path) {
  return compareBasket(base, pair, base.initial === 'absent' ? 'protection' : 'warranty', ['add', 'confirm'])
}

export const compareBasket = basketRule(equal)

export function reconcile(input: Path[]) {
  requireFact(input.length <= 2)
  const paths = input.map(project)
  const [base, pair] = paths
  function unavailable(outcome: string, reason: string) {
    return { paths, pricing: { rule: 'pricing/1', outcome, reason, findings: [], comparisons: [] },
      basket: { rule: 'basket/1', outcome, reason, findings: [], drops: [] } }
  }
  if (!base) return unavailable(gap, 'checkout unavailable')
  if (paths.some(p => p.account)) return unavailable('unsupported', 'account required')
  const views = paths.flatMap(p => p.views)
  if (views.some(v => [v, ...v.lines, ...v.notices ?? []].some(r => r.currency !== 'INR'))) {
    return unavailable('unsupported', 'requires another currency')
  }
  if (!equal(base.actions, ['add', 'confirm', 'review'])) return unavailable(gap, 'unverified action history')
  const validPath = (p: Path) => p.views.map(v => v.stage).join() ===
    (p.mode === 'remove' ? 'product,cart,cart,review' : 'product,cart,review') && p.views.every(valid)
  const invalid = 'missing stage, duplicate line or invalid sum'
  if (base.mode !== 'untouched' || !validPath(base)) return unavailable(gap, invalid)
  const pricing = price(base.views)
  // Pricing uses the untouched receipts. An incomplete replay cannot prove removal.
  if (pair && (pair.mode === 'untouched' || !validPath(pair))) {
    return { ...unavailable(gap, invalid), pricing }
  }
  // A different promotion in the counterfactual breaks the fixed-discount contract.
  if (pair && base.views.slice(1).some((view, i) =>
      !equal(line(view, 'discount'), line(pair.views.slice(-2)[i], 'discount')))) {
    return { paths, pricing: { ...pricing, outcome: gap, findings: [],
      reason: 'promotion changed across paths' }, basket: basket(base, pair) }
  }
  return { paths, pricing, basket: basket(base, pair) }
}
