import { observe, inspect } from './checkout.ts'

// Synthetic display fields for a stationery checkout. The browser test renders these same fields.
export function journal(productNotice: string | null) {
  const item = { selection: 'Linen journal × 1', unit: '₹189.75' }
  return {
    product: { ...item, payable: '₹189.75', binding: '—', terms: productNotice },
    cart: { ...item, payable: '₹189.75', binding: '—', terms: '' },
    review: { ...item, payable: '₹198.00', binding: '₹8.25', terms: '' }
  }
}

// Offline locator double for this fixture only. No browser or HTML parsing.
export function offline(fields: Record<string, string | null>) {
  return observe({
    locator(selector) {
      const value = fields[selector.slice(1)]
      return {
        async count() { return value == null ? 0 : 1 },
        async isVisible() { return value != null },
        async textContent() { return value ?? null },
        async innerText() {
          if (value == null) throw Error('Missing field')
          return value
        }
      }
    }
  })
}

export async function capture(notice: string | null) {
  const screens = journal(notice)
  return {
    product: await offline(screens.product),
    cart: await offline(screens.cart),
    review: await offline(screens.review)
  }
}

export async function replay(notice: string | null) {
  return inspect(await capture(notice))
}
