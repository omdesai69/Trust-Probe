import { InputError, type Kind } from './analysis.ts'
import { journeys, windowsMs } from '../windows.ts'
import type { FeeInput, Observation } from '../fee-rule.ts'
import type { ExtraInput, Receipt } from '../extra-rule.ts'
import type { ConsentInput } from '../consent-rule.ts'
import type { Trace } from '../observe.ts'

export const preset = {
  price: '500', charge: '49', disclosure: 'review', applied: 'review', coverage: true,
  wrap: '25', postage: '15', selected: true, actions: true,
  idle: false, reject: 'after', confirmed: true, complete: true, control: true
}
export type Settings = typeof preset

export function corrected(kind: Kind, s: Settings): Settings {
  if (kind === 'fees') return { ...s, disclosure: 'product', coverage: true }
  if (kind === 'extras') return { ...s, selected: false, actions: true }
  return { ...s, idle: false, reject: 'never', confirmed: true, complete: true, control: true }
}

export function paise(text: string, field: string, zero = false) {
  const m = /^(0|[1-9]\d{0,8})(?:\.(\d{1,2}))?$/.exec(text)
  const n = m && Number(m[1] + (m[2] ?? '').padEnd(2, '0'))
  if (n === null || (!zero && !n)) throw new InputError(field + ' needs ' +
    (zero ? 'a nonnegative' : 'a positive') + ' rupee amount. Use up to 9 digits and 2 decimals, like 25.50.')
  return n
}

export const checkout = { version: 1, signedOut: true, quantity: 1, currency: 'INR', fixedInputs: true } as const
function feeInput(s: Settings, base: number): FeeInput {
  const amount = paise(s.charge, 'Handling')
  function view(stage: string, charged: boolean): Observation {
    const handling = charged ? amount : null
    const notices = s.disclosure === stage ? [amount] as [number] : [] as []
    return { item: 'TEAPOT', base, handling, total: base + (handling ?? 0),
      notices: !s.coverage && stage === 'product' ? null : notices }
  }
  return { ...checkout, views: {
    product: view('product', s.applied === 'product'),
    cart: view('cart', s.applied !== 'review'), review: view('review', true)
  } }
}

function extraInput(s: Settings, base: number): ExtraInput {
  const amount = paise(s.wrap, 'Gift wrap')
  const postage = paise(s.postage, 'Postage', true)
  const on = s.selected
  const initial = on ? 'on' : 'off'
  function row(included: boolean, mandatory = 0): Receipt {
    return { item: 'TEAPOT', base, mandatory, extra: included ? { id: 'GIFT', amount } : 'none',
      total: base + mandatory + (included ? amount : 0) }
  }
  return { ...checkout,
    untouched: { fresh: true, initial, actions: ['add','review'], product: row(false),
      cart: row(on), removed: null, review: row(on, postage) },
    replay: { fresh: true, initial, actions: !s.actions ? null :
      on ? ['add','remove','review'] : ['select','add','review'], product: row(false),
      cart: row(true), removed: on ? row(false) : null, review: row(!on, postage) }
  }
}

function consentInput(s: Settings): ConsentInput {
  const { before, ackLimit, after } = windowsMs
  const click = before + 100, ack = click + 150
  const traces = journeys.map((journey): Trace => {
    const idle = journey === 'idle', accept = journey === 'accept'
    const starts: Trace['starts'] = [{ signal: 'health', at: 20, end: 40 }]
    const fires = idle ? s.idle : accept ? s.control : s.reject !== 'never'
    if (fires) {
      const at = idle || (!accept && s.reject === 'before') ? 500 : ack + 120
      starts.push({ signal: 'metrics', at, end: at + 40 })
    }
    const times = idle ? [0, before, before + ackLimit, before + ackLimit + after] :
      [0, before, click, ack, ack + 100, ack + 140, ack + after]
    return { journey, ready: 90, click: idle ? null : click,
      ack: idle || (!accept && !s.confirmed) ? null : ack, starts,
      gap: journey === 'reject' && !s.complete,
      samples: times.map(at => {
        const present = accept && s.control && at >= ack + 140
        return { at, until: at, cookie: present, storage: present }
      }) }
  })
  return { version: 1, support: 'top', traces }
}

export function scenarioText(kind: Kind, s: Settings) {
  if (kind === 'consent') return JSON.stringify(consentInput(s))
  const base = paise(s.price, 'Product price')
  return JSON.stringify(kind === 'fees' ? feeInput(s, base) : extraInput(s, base))
}
