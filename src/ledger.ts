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
      requireFact(Object.hasOwn(kinds, id) && (notice ?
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

function line(view: View, id: string) {
  return view.lines.find(row => row.id === id)
}

function paid(view: View) {
  return view.lines.filter(row => row.type === 'optional' && row.amount > 0)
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

// Validated IDs are unique. Preserve the original display and action order.
function sameRows(left: Row[], right: Row[]) {
  return left.length === right.length && left.every(row => equal(row, right.find(r => r.id === row.id)))
}

function sameView(left: View, right: View) {
  const { lines, notices, ...fields } = left
  const { lines: otherLines, notices: otherNotices, ...otherFields } = right
  if (!equal(fields, otherFields) || !sameRows(lines, otherLines)) return false
  if (notices === null || otherNotices === null) return notices === otherNotices
  return sameRows(notices, otherNotices)
}

// Both callers validate their own receipt schema and scope before comparing paths.
export function compareBasket(base: Path, pair: Path | undefined,
  optionId: string, cartSteps: ['add', 'confirm'] | ['add']) {
  const [product, cart, review] = base.views
  const extras = paid(cart)
  const result = (outcome: string, reason: string, drops: number[] = [], findings: Row[] = []) =>
    ({ rule: 'basket/1', outcome, reason, drops, findings })
  if (!equal(extras, paid(review)) || extras.length > 1 || paid(product).length ||
      !equal(line(cart, 'discount'), line(review, 'discount'))) return result(gap, 'ambiguous history')
  if (!pair) return extras.length || base.initial !== 'absent'
    ? result(gap, 'missing matched path') : result(clean, 'no separate paid extra')
  if (pair.initial !== base.initial || !sameView(pair.views[0], product)) return result(gap, 'different baseline')
  const removal = pair.mode === 'remove'
  const expected = removal ? [...cartSteps, 'remove', 'review'] : ['select', ...cartSteps, 'review']
  const [otherCart, otherReview] = pair.views.slice(-2)
  if (!equal(pair.actions, expected) || (removal ? !sameView(pair.views[1], cart) || base.initial === 'off' :
      base.initial !== 'off' || extras.length)) return result(gap, 'unverified choice')
  const item = removal ? extras[0] : paid(otherCart)[0]
  if (!item || item.id !== optionId) {
    return result(gap, 'unverified option')
  }
  const drops = []
  for (const [left, right] of [[cart, otherCart], [review, otherReview]]) {
    const [withItem, without] = removal ? [left, right] : [right, left]
    const drop = withItem.amount - without.amount
    drops.push(drop)
    if (!equal(paid(withItem), [item]) || drop !== item.amount ||
        !sameRows(withItem.lines.filter(r => r.id !== item.id), without.lines)) {
      return result(gap, 'other lines or totals changed', drops)
    }
  }
  return removal ? result(issue, 'paid default persisted and removal reconciled twice', drops, [item]) :
    result(clean, 'only charged after selection', drops)
}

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
  if (base.mode !== 'untouched' || pair?.mode === 'untouched' || views.some(v => !valid(v)) ||
      paths.some(p => p.views.map(v => v.stage).join() !==
        (p.mode === 'remove' ? 'product,cart,cart,review' : 'product,cart,review'))) {
    return unavailable(gap, 'missing stage, duplicate line or invalid sum')
  }
  const pricing = price(base.views)
  // A different promotion in the counterfactual breaks the fixed-discount contract.
  if (pair && base.views.slice(1).some((view, i) =>
      !equal(line(view, 'discount'), line(pair.views.slice(-2)[i], 'discount')))) {
    return { paths, pricing: { ...pricing, outcome: gap, findings: [],
      reason: 'promotion changed across paths' }, basket: basket(base, pair) }
  }
  return { paths, pricing, basket: basket(base, pair) }
}
