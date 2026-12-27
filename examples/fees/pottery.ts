import type { FeeInput } from '../../src/fees.ts'

// Three screens of a synthetic pottery shop. Only local button transitions.
export function pottery(upfront: boolean) {
  const announcement = upfront ? 'Mandatory packing ₹12.50' : ''
  function screen(heading: string, notice: string, review: boolean, button: string) {
    const receipt = ['Stoneware mug × 1 ₹325.00']
    if (review) receipt.push('Packing ₹12.50')
    receipt.push(review ? 'Due ₹337.50' : 'Due ₹325.00')
    return `<h1>${heading}</h1><pre>${receipt.join('\n')}</pre><aside>${notice}</aside>${button}`
  }
  return [
    screen('Clay Studio', announcement, false, '<button>Bag it</button>'),
    screen('Your bag', '', false, '<button>Check details</button>'),
    screen('Before purchase', '', true, '')
  ]
}

export function readMug(receipt: string, notice: string | null) {
  function paise(text: string) {
    const match = /^₹(0|[1-9]\d{0,9})\.(\d{2})$/.exec(text)
    if (!match) throw Error('Unexpected visible price')
    return Number(match[1] + match[2])
  }
  function price(line: string | undefined, prefix: string) {
    if (!line?.startsWith(prefix)) throw Error('Unexpected receipt')
    return paise(line.slice(prefix.length))
  }
  const lines = receipt.split('\n')
  const base = price(lines.shift(), 'Stoneware mug × 1 ')
  const total = price(lines.pop(), 'Due ')
  if (lines.length > 1) throw Error('Unexpected receipt')
  const notices: [] | [number] | null = notice === null ? null :
    notice === '' ? [] : [price(notice, 'Mandatory packing ')]
  return { item: 'MUG', base, total, handling: lines.length ? price(lines[0], 'Packing ') : null, notices }
}

export function observations(views: FeeInput['views']): FeeInput {
  return { version: 1, currency: 'INR', signedOut: true, quantity: 1, fixedInputs: true, views }
}
