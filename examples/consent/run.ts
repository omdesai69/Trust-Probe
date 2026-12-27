import { checkConsent } from '../../consent.ts'
import { collect } from './layouts.ts'

for (const layout of ['panel', 'drawer'] as const) {
  for (const sendOnDecline of [true, false]) {
    const result = checkConsent(collect(layout, sendOnDecline))
    console.log(layout, sendOnDecline ? 'before' : 'after', result.outcome)
    if ('facts' in result) console.log(result.facts.filter(f => f.signal === 'metrics'), result.next)
  }
}
