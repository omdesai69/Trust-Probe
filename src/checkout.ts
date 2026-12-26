import type { Browser, Page } from 'playwright'
import { checkoutPage } from './runner.ts'
import { reconcile } from './ledger.ts'
import type { Row, View, Path } from './ledger.ts'

const bindings = {
  FairKart: 'visible', ShadyKart: 'hiddenPlus',
  hidden: 'hidden', visible: 'visible', missing: 'missing', conflict: 'conflict',
  hiddenPlus: 'hiddenPlus', visiblePlus: 'visiblePlus', missingPlus: 'missingPlus',
  conflictPlus: 'conflictPlus', service: 'cart-fee', warranty: 'preselected-warranty',
  selected: 'intentional-warranty', gift: 'free-gift', bundle: 'included-bundle',
  delivery: 'explained-delivery', tax: 'tax', badSum: 'bad-total',
  discount: 'ambiguous-discount', currency: 'mixed-currency', account: 'account-required'
}

const catalog = {
  'Desk lamp': 'lamp', 'Handling fee': 'handling', 'Service fee': 'service',
  Warranty: 'warranty', Protection: 'protection', Delivery: 'delivery', Tax: 'tax',
  'Free gift': 'gift', 'Included cable': 'bundle', Promotion: 'discount'
} as const

export function money(display: string) {
  const match = /^(INR|USD) (-?)(0|[1-9]\d{0,10})\.(\d{2})$/.exec(display)
  if (!match) throw Error('Invalid price')
  const amount = Number(match[3] + match[4]) * (match[2] ? -1 : 1)
  if (Object.is(amount, -0)) throw Error('Negative zero')
  return { amount, currency: match[1] }
}

async function snapshot(page: Page, stage: View['stage']): Promise<View> {
  const heading = { product: 'Product', cart: 'Cart', review: 'Pre-order review' }
  const read = async (selector: string) => {
    const item = page.locator(selector)
    if (!await item.isVisible()) throw Error('Missing region')
    return item.innerText()
  }
  if (await read('h1') !== heading[stage] ||
      await read('#inputs') !== 'SKU LAMP-01 · Quantity 1 · Test Zone A · Standard · No promo code' ||
      await read('#destination') !== (stage === 'product' ? 'Destination pending' : 'Destination confirmed') ||
      await page.locator('html').getAttribute('lang') !== 'en-IN') throw Error('Incompatible view')
  const total = money(await read('#total'))
  async function rows(label: string): Promise<Row[]> {
    const table = page.getByRole('table', { name: label, exact: true })
    if (!await table.isVisible()) throw Error('Missing table')
    const result: Row[] = []
    for (const row of await table.locator('tr').all()) {
      const cells = row.locator('th,td')
      if (await cells.count() !== 3) throw Error('Invalid row')
      for (const cell of await cells.all()) if (!await cell.isVisible()) throw Error('Partial row')
      const [name, kind, price] = await cells.allInnerTexts()
      if (!Object.hasOwn(catalog, name)) throw Error('Unknown charge')
      const id = catalog[name as keyof typeof catalog]
      const kinds: Record<string, string> = label === 'Disclosures' ? {
        'Fixed fee': 'fixed',
        'After confirming Test Zone A with Standard shipping': 'quote',
        'Included in product price': 'included'
      } : { Product: 'base', Mandatory: 'mandatory', Optional: 'optional',
        Included: 'included', Discount: 'discount' }
      if (!Object.hasOwn(kinds, kind)) throw Error('Unknown kind')
      const type = kinds[kind]
      result.push({ id, type, condition: type === 'quote' ? 'confirm' : 'always', ...money(price) })
    }
    return result
  }
  const notices = await page.getByRole('table', { name: 'Disclosures', exact: true }).isVisible()
    ? await rows('Disclosures') : null
  return { stage, inputs: 'fixed', confirmed: stage !== 'product', ...total,
    lines: await rows('Price lines'), notices }
}

async function path(browser: Browser, name: string, mode: Path['mode']): Promise<Path> {
  return checkoutPage(browser, name, async page => {
    const actions: Path['actions'] = []
    const views = [await snapshot(page, 'product')]
    const toggle = page.getByRole('checkbox', { name: 'Include Warranty', exact: true })
    const initial = await toggle.isVisible() ? await toggle.isChecked() ? 'on' : 'off' : 'absent'
    if (mode === 'select') {
      if (initial !== 'off') throw Error('Unavailable selection')
      await toggle.check()
      if (!await toggle.isChecked()) throw Error('Selection failed')
      actions.push('select')
    }
    async function click(label: string) {
      const button = page.getByRole('button', { name: label, exact: true })
      if (await button.getAttribute('type') !== 'button' || await button.evaluate(b => !!b.closest('form'))) {
        throw Error('Unsafe action')
      }
      await button.click()
    }
    await click('Add to cart')
    actions.push('add')
    if (await page.getByRole('heading', { name: 'Account required' }).isVisible()) {
      return { mode, initial, actions, views, account: true }
    }
    await click('Confirm Test Zone A')
    actions.push('confirm')
    if (mode === 'remove') {
      const before = await snapshot(page, 'cart')
      views.push(before)
      const extra = before.lines.find(line => line.type === 'optional' && line.amount > 0)
      if (extra?.id !== 'protection' && extra?.id !== 'warranty') throw Error('Unknown removal')
      await click(extra.id === 'protection' ? 'Remove Protection' : 'Remove Warranty')
      actions.push('remove')
    }
    views.push(await snapshot(page, 'cart'))
    await click('Review cart')
    actions.push('review')
    views.push(await snapshot(page, 'review'))
    return { mode, initial, actions, views, account: false }
  })
}

export async function checkout(browser: Browser, binding: keyof typeof bindings) {
  if (!Object.hasOwn(bindings, binding)) throw Error('Unknown binding')
  const name = bindings[binding]
  const untouched = await path(browser, name, 'untouched')
  const paths = [untouched]
  if (!untouched.account) {
    const paid = untouched.views[1].lines.some(line => line.type === 'optional' && line.amount > 0)
    if (paid) paths.push(await path(browser, name, 'remove'))
    else if (untouched.initial === 'off') paths.push(await path(browser, name, 'select'))
  }
  return reconcile(paths)
}
