import type { Shop, Screen } from './checkout.ts'

// In-memory screens only. No detector imports, answer keys or network activity.
type State = { text: Record<string, string>, buttons: Record<string, [string, string]> }
export type ShopScreens = Record<string, State>

function prints() {
  function receipt(title: string, wrapped: boolean, buttons: State['buttons']): State {
    const cart = title !== 'Product'
    const charged = cart && wrapped
    return {
      text: { '#stage': title, '#selection': 'Woodcut × 1', '#paper': '₹450.00',
        '#post': title === 'Review' ? '₹15.00' : '—',
        '#wrap': charged ? 'Gift wrap ₹25.00' : '—',
        '#due': title === 'Review' ? charged ? '₹490.00' : '₹465.00' : charged ? '₹475.00' : '₹450.00',
        '#wrap-state': wrapped ? 'Selected' : 'Unselected' },
      buttons
    }
  }
  return {
    startOn: receipt('Product', true, { '#bag': ['Add one', 'wrapped'] }),
    startOff: receipt('Product', false, { '#choose': ['Include option', 'startOn'], '#bag': ['Add one', 'plain'] }),
    wrapped: receipt('Cart', true, { '#unwrap': ['Remove option', 'plain'], '#details': ['Preview', 'wrappedReview'] }),
    plain: receipt('Cart', false, { '#details': ['Preview', 'plainReview'] }),
    wrappedReview: receipt('Review', true, {}), plainReview: receipt('Review', false, {})
  }
}

function flasks() {
  function ticket(heading: string, message: string, line: string, due: string, buttons: State['buttons']) {
    const receipt = ['Trail flask × 1', 'Unit ₹780.25', 'Shipping ₹20.00', line, 'Payable ' + due]
    return { text: { h2: heading, output: message, pre: receipt.join('\n') }, buttons }
  }
  const plain = 'No case'
  const cover = 'Carry case ₹41.75'
  return {
    startOn: ticket('Product', 'Selected', plain, '₹800.25', { '.add': ['Add one', 'withCase'] }),
    startOff: ticket('Product', 'Unselected', plain, '₹800.25', {
      '.case': ['Include option', 'startOn'], '.add': ['Add one', 'bare']
    }),
    withCase: ticket('Cart', 'Selected', cover, '₹842.00', {
      '.detach': ['Remove option', 'bare'], '.preview': ['Preview', 'insured']
    }),
    bare: ticket('Cart', 'Unselected', plain, '₹800.25', { '.preview': ['Preview', 'simple'] }),
    insured: ticket('Review', 'Selected', cover, '₹842.00', {}),
    simple: ticket('Review', 'Unselected', plain, '₹800.25', {})
  }
}

export function screens(shop: Shop): ShopScreens {
  return shop === 'print' ? prints() : flasks()
}

// Locator double for offline rehearsal. The Linux test reads the actual rendered elements.
export function openOffline(shop: Shop, defaultChecked: boolean) {
  return async () => {
    const states = screens(shop)
    const context = {}
    let current = defaultChecked ? 'startOn' : 'startOff'
    const page: Screen = {
      context: () => context,
      locator(key) {
        const state = states[current]
        const value = state.text[key] ?? state.buttons[key]?.[0]
        return {
          async count() { return value == null ? 0 : 1 },
          async isVisible() { return value != null },
          async textContent() { return value ?? null },
          async innerText() { return value },
          async click() { current = state.buttons[key][1] }
        }
      }
    }
    return { page, async close() {} }
  }
}
