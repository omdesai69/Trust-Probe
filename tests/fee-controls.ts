import assert from 'node:assert/strict'
import { readFees, type FeeInput, type checkFees } from '../fees.ts'
import { pottery } from '../examples/fees/pottery.ts'

// Labels are fixed by the test author, never passed into the mapper or checkout.
export const labels = {
  late: ['suspected issue', 1, 'review', 'review'],
  upfront: ['no match within scope', 0, 'product', 'review'],
  missing: ['inconclusive', 2, 'review', 'review'],
  absent: ['no match within scope', 0, null, null],
  arithmetic: ['inconclusive', 2, 'review', 'review'],
  varying: ['unsupported', 2, null, null]
} as const
export type Variant = keyof typeof labels
export const variants = Object.keys(labels) as Variant[]
export const stages = ['product', 'cart', 'review'] as const

export function mugScreens(variant: Variant) {
  const screens = pottery(variant === 'upfront')
  if (variant === 'missing') screens[0] = screens[0].replace('<aside></aside>', '')
  if (variant === 'absent') screens[2] = screens[2].replace('Packing ₹12.50\n', '').replace('₹337.50', '₹325.00')
  if (variant === 'arithmetic') screens[2] = screens[2].replace('₹337.50', '₹337.49')
  return screens
}

type Journal = (notice: string | null) => Record<typeof stages[number], Record<string, string | null>>
export function journalScreens(journal: Journal, variant: Variant) {
  const screens = journal(variant === 'missing' ? null : variant === 'upfront' ? 'Required binding ₹8.25' : '')
  if (variant === 'absent') screens.review = { ...screens.cart }
  if (variant === 'arithmetic') screens.review.payable = '₹197.99'
  return screens
}

export function scope(input: FeeInput, variant: Variant) {
  return variant === 'varying' ? { ...input, fixedInputs: false } : input
}

// Third synthetic layout. A definition list uses descriptive keys, no shop imports.
// Keep each displayed sum independent of the checker and the expected verdicts.
export function tea(stage: typeof stages[number], variant: Variant) {
  const charged = stage === 'review' && variant !== 'absent'
  const fields = [
    ['Selection', 'Assam tin × 1'], ['Price', '₹410.00'],
    ['Sealing', charged ? '₹16.75' : '—'],
    ['Due', charged ? variant === 'arithmetic' ? '₹426.74' : '₹426.75' : '₹410.00']
  ]
  if (stage !== 'product' || variant !== 'missing') {
    fields.push(['Terms', stage === 'product' && variant === 'upfront' ? 'Required seal ₹16.75' : ''])
  }
  return fields
}

export function parseTea(fields: string[][]) {
  function value(key: string) {
    const lines = fields.filter(([name]) => name === key)
    return lines.length === 1 ? lines[0][1] : null
  }
  return readFees({ identity: value('Selection'), base: value('Price'), total: value('Due'),
    handling: value('Sealing'), notice: value('Terms') },
    { token: 'TEA', label: 'Assam tin × 1', noticePrefix: 'Required seal ' })
}

export function compare(variant: Variant, input: FeeInput, result: ReturnType<typeof checkFees>, base: number, fee: number) {
  const [outcome, , observed, charged] = labels[variant]
  assert.equal(result.outcome, outcome)
  if (variant === 'varying') {
    assert.equal(input.fixedInputs, false)
    assert.equal('evidence' in result, false)
    return
  }
  assert('evidence' in result)
  assert.equal(result.firstObserved, observed)
  assert.equal(result.firstCharged, charged)
  assert.equal(result.amount, variant === 'absent' ? null : fee)
  const increase = variant === 'absent' ? 0 : variant === 'arithmetic' ? fee - 1 : fee
  assert.equal(result.increase, increase)
  const notice = variant === 'missing' ? null : variant === 'upfront' ? fee : 0
  const rows = stages.map(stage => ({
    stage, base, handling: stage === 'review' && variant !== 'absent' ? fee : null,
    notice: stage === 'product' ? notice : 0,
    total: stage === 'review' ? base + increase : base
  }))
  assert.deepEqual(result.evidence, rows)
  if (variant === 'missing') assert.match(result.reason, /product/)
  if (variant === 'arithmetic') assert.match(result.reason, /review/)
}
