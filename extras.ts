// Public field adapter. The developer owns the synthetic screen, action history and scope.
import { paise, visible, type Fields } from './fees.ts'
import type { Receipt } from './src/extras.ts'
export { checkExtras } from './src/extras.ts'
export type { ExtraInput, Journey, Receipt } from './src/extras.ts'

export type ExtraMapping = {
  item: string
  label: string
  option: string
  prefix: string
}
export type ExtraFields = Record<'item' | 'base' | 'mandatory' | 'extra' | 'total', Fields['base']>
type Text = Record<keyof ExtraFields, string | null>

function price(text: string | null) {
  if (!text) return null
  try {
    return paise(text)
  } catch {
    return null
  }
}

// Only a positive inspection of the dedicated region can establish absence.
export function readExtras(fields: Text, map: ExtraMapping): Receipt {
  if (!map.label || !map.prefix || map.item === map.option) throw Error('Use distinct item and option mappings')
  let extra: Receipt['extra'] = null
  if (fields.extra === '—') extra = 'none'
  else if (fields.extra?.startsWith(map.prefix)) {
    const amount = price(fields.extra.slice(map.prefix.length))
    if (amount !== null) extra = { id: map.option, amount }
  }
  return {
    item: fields.item === map.label ? map.item : null,
    base: price(fields.base),
    mandatory: fields.mandatory === '—' ? 0 : price(fields.mandatory),
    extra, total: price(fields.total)
  }
}

export async function captureExtras(fields: ExtraFields, map: ExtraMapping): Promise<Receipt> {
  const [item, base, mandatory, extra, total] = await Promise.all([
    visible(fields.item), visible(fields.base), visible(fields.mandatory),
    visible(fields.extra), visible(fields.total)
  ])
  return readExtras({ item, base, mandatory, extra, total }, map)
}
