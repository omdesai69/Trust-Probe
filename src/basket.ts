import type { Path, Row, View } from './ledger.ts'

const clean = 'no match within scope'
const issue = 'suspected issue'
const gap = 'inconclusive'

export function line(view: View, id: string) {
  return view.lines.find(row => row.id === id)
}

export function paid(view: View) {
  return view.lines.filter(row => row.type === 'optional' && row.amount > 0)
}

export function basketRule(equal: (a: unknown, b: unknown) => boolean) {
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
  function compareBasket(base: Path, pair: Path | undefined,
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

  return compareBasket
}
