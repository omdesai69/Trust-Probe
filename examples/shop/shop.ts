// Edit these independent synthetic shop settings, then rerun the gate.
export const candidate = { upfront: true, ribbon: false, countDeclines: false, countAllows: true }
export type Settings = typeof candidate

export const cases = ['regression','current','gap'] as const
export type Case = typeof cases[number]

export function settingsFor(name: Case) {
  if (!cases.includes(name)) throw Error('Unknown shop revision')
  const settings = { ...candidate }
  if (name === 'regression') Object.assign(settings, { upfront: false, ribbon: true, countDeclines: true })
  if (name === 'gap') settings.countAllows = false
  return settings
}

export function storefront(settings: Settings) {
  return {
    mug: (render: (upfront: boolean) => string[]) => render(settings.upfront),
    measure(button: 'Allow' | 'Decline' | null) {
      return button === 'Allow' ? settings.countAllows : button === 'Decline' && settings.countDeclines
    },
    cup() {
      let checked = settings.ribbon
      return {
        checked: () => checked,
        toggle() { checked = !checked },
        receipt(added: boolean) {
          const paid = added && checked
          return { item: 'Cup', base: '₹300.00', mandatory: '—',
            extra: paid ? 'Ribbon ₹20.00' : '—', total: paid ? '₹320.00' : '₹300.00' }
        }
      }
    },
  }
}

export function shop(settings: Settings) {
  return {
    ...storefront(settings),
    visit(button: 'Allow' | 'Decline' | null) {
      const enabled = button === 'Allow'
      const send = this.measure(button)
      const times = button ? [0, 1000, 1100, 1250, 1350, 1390, 2250] : [0, 1000, 6000, 7000]
      return {
        opened: 90, tap: button && { button, time: 1100 },
        status: button && { text: enabled ? 'Allowed' : 'Declined', time: 1250 },
        resources: [{ route: '/ping', start: 20, finish: 40 },
          ...(send ? [{ route: '/count', start: 1370, finish: 1410 }] : [])],
        reads: times.map(time => ({
          time, cookies: enabled && time >= 1390 ? ['counter'] : [], keys: enabled && time >= 1390 ? ['counted'] : []
        }))
      }
    }
  }
}
