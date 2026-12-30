import type { Browser, Page } from 'playwright'
import { shopCheckout, shopConsent } from './runner.ts'
import type { Case } from './shop-fixture.ts'
import { journeys } from './windows.ts'
import { visible } from '../fees.ts'
import { observations, readMug } from '../examples/fees/pottery.ts'
import { captureExtras, type Journey } from '../extras.ts'
import type { ConsentInput } from './consent-rule.ts'
import { checks, evaluate } from './workspace/decision.ts'

async function packing(page: Page) {
  async function screen(name: string) {
    await page.getByRole('heading', { name, exact: true }).waitFor()
    const receipt = await visible(page.locator('pre'))
    if (!receipt) throw Error('Missing receipt')
    const notice = await visible(page.locator('aside'))
    return readMug(receipt, notice === '—' ? '' : notice)
  }
  const product = await screen('Clay Studio')
  await page.getByRole('button', { name: 'Bag it', exact: true }).click()
  const cart = await screen('Your bag')
  await page.getByRole('button', { name: 'Check details', exact: true }).click()
  const review = await screen('Before purchase')
  return observations({ product, cart, review })
}

async function ribbon(page: Page, replay: boolean): Promise<Journey> {
  async function receipt(name: string) {
    await page.getByRole('heading', { name, exact: true }).waitFor()
    return captureExtras({
      item: page.locator('#item'), base: page.locator('#base'), mandatory: page.locator('#mandatory'),
      extra: page.locator('#extra'), total: page.locator('#total')
    }, { item: 'CUP', label: 'Cup', option: 'BOW', prefix: 'Ribbon ' })
  }
  const product = await receipt('Product')
  const option = page.getByRole('checkbox', { name: 'Ribbon ₹20.00', exact: true })
  await option.waitFor()
  if (!await option.isEnabled()) throw Error('Option unavailable')
  const initial = await option.isChecked() ? 'on' : 'off'
  const actions: NonNullable<Journey['actions']> = []
  if (replay && initial === 'off') {
    await option.click()
    if (!await option.isChecked()) throw Error('Selection lost')
    actions.push('select')
  }
  await page.getByRole('button', { name: 'Add', exact: true }).click()
  actions.push('add')
  const cart = await receipt('Cart')
  let removed = null
  if (replay && initial === 'on') {
    await option.click()
    if (await option.isChecked()) throw Error('Removal lost')
    actions.push('remove')
    removed = await receipt('Cart')
  }
  await page.getByRole('button', { name: 'Review', exact: true }).click()
  actions.push('review')
  return { fresh: true, initial, actions, product, cart, removed, review: await receipt('Review') }
}

export async function collectShop(browser: Browser, revision: Case) {
  const fees = await shopCheckout(browser, revision, 'mug', packing)
  const extras = { version: 1, currency: 'INR', signedOut: true, quantity: 1, fixedInputs: true,
    untouched: await shopCheckout(browser, revision, 'cup', page => ribbon(page,false)),
    replay: await shopCheckout(browser, revision, 'cup', page => ribbon(page,true)) }
  const consent: ConsentInput = { version: 1, support: 'top', traces: [] }
  for (const journey of journeys) {
    consent.traces.push(await shopConsent(browser, revision, journey))
  }
  return evaluate({ before: {}, after: {
    fees: JSON.stringify(fees), extras: JSON.stringify(extras), consent: JSON.stringify(consent)
  } }, checks, false, false, 'Contained browser · Separate shop · ' + revision)
}
