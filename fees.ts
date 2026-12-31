// Local entry point for synthetic checkout tests. No browser launch or navigation.
import type { Observation } from './src/fees.ts'
export { checkFees } from './src/fees.ts'
export type { FeeInput, Observation } from './src/fees.ts'

type Field = {
  count(): Promise<number>
  isVisible(): Promise<boolean>
  innerText(options: { timeout: number }): Promise<string>
  textContent(options: { timeout: number }): Promise<string | null>
}
export type Fields = {
  item: Field
  base: Field
  handling: Field
  total: Field
  notice: Field
}

export function paise(text: string) {
  const match = /^₹(0|[1-9]\d{0,10})\.(\d{2})$/.exec(text)
  if (!match) throw Error('Unexpected visible price')
  return Number(match[1] + match[2])
}

// Use settled, dedicated text regions. Missing fields never imply an empty line.
export async function visible(field: Field) {
  try {
    if (await field.count() === 1 && await field.isVisible()) {
      const text = await field.innerText({ timeout: 1500 })
      if (text === await field.textContent({ timeout: 1500 })) return text
    }
  } catch {
    // Never surface locator diagnostics, page text or selector values.
  }
  return null
}

export type Mapping = { token: string, label: string, noticePrefix: string }
export async function captureFees(fields: Fields, mapping: Mapping): Promise<Observation> {
  const [identity, base, handling, total, notice] = await Promise.all([
    visible(fields.item), visible(fields.base), visible(fields.handling),
    visible(fields.total), visible(fields.notice)
  ])
  return readFees({ identity, base, handling, total, notice }, mapping)
}

type TextFields = Record<'identity' | 'base' | 'handling' | 'total' | 'notice', string | null>
export function readFees({ identity, base, handling, total, notice }: TextFields, mapping: Mapping): Observation {
  const { token: item, label, noticePrefix } = mapping
  if (!label || identity !== label || !/^[A-Z][A-Z0-9-]{0,23}$/.test(item)) {
    throw Error('Check the visible item and quantity or synthetic token')
  }
  if (!base || !total || handling === null) throw Error('Check visible base, handling region and total')
  let notices: Observation['notices'] = null
  if (notice === '') notices = []
  else if (noticePrefix && notice?.startsWith(noticePrefix)) {
    try {
      notices = [paise(notice.slice(noticePrefix.length))]
    } catch {
      // Unreadable disclosure leaves coverage unknown.
    }
  }
  return { item, base: paise(base), total: paise(total),
    handling: handling === '—' ? null : paise(handling), notices }
}
