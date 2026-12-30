import { pottery } from '../Trust-Probe/examples/fees/pottery.ts'

// Edit these independent synthetic shop settings, then rerun the gate.
export const candidate = { upfront: true, ribbon: false, countDeclines: false, countAllows: true }
export type Settings = typeof candidate

export function shop(settings: Settings) {
  return {
    mug: () => pottery(settings.upfront),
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
    visit(button: 'Allow' | 'Decline' | null) {
      const enabled = button === 'Allow'
      const send = enabled ? settings.countAllows : button === 'Decline' && settings.countDeclines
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
