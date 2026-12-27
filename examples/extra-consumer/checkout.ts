import { captureExtras, readExtras, type ExtraFields, type ExtraInput, type Journey } from '../Trust-Probe/extras.ts'
import { visible } from '../Trust-Probe/fees.ts'
import { isDeepStrictEqual } from 'node:util'

// Your Playwright Page satisfies this interface. Change the two mappings locally.
type Button = ExtraFields['base'] & { click(options: { timeout: number }): Promise<unknown> }
export type Screen = { locator(selector: string): Button, context(): object }

async function printShop(page: Screen) {
  return captureExtras({
    item: page.locator('#selection'), base: page.locator('#paper'),
    mandatory: page.locator('#post'), extra: page.locator('#wrap'), total: page.locator('#due')
  }, { label: 'Woodcut × 1', item: 'PRINT', option: 'WRAP', prefix: 'Gift wrap ' })
}

// The second checkout groups money and the label in a single receipt.
async function trailShop(page: Screen) {
  const text = await visible(page.locator('pre'))
  const lines = text?.split('\n') ?? []
  const [identity, unit, dispatch, cover, payable] = lines
  function price(line: string | undefined, label: string) {
    return line?.startsWith(label) ? line.slice(label.length) : null
  }
  return readExtras({
    item: lines.length === 5 ? identity : null, base: price(unit, 'Unit '),
    mandatory: price(dispatch, 'Shipping '),
    extra: cover === 'No case' ? '—' : cover?.startsWith('Carry case ') ? cover : null,
    total: price(payable, 'Payable ')
  }, { label: 'Trail flask × 1', item: 'FLASK', option: 'CASE', prefix: 'Carry case ' })
}

const shops = {
  print: { read: printShop, status: '#stage', option: '#wrap-state',
    add: '#bag', select: '#choose', remove: '#unwrap', review: '#details' },
  trail: { read: trailShop, status: 'h2', option: 'output',
    add: '.add', select: '.case', remove: '.detach', review: '.preview' }
}

export type Shop = keyof typeof shops
type Visit = { page: Screen, close(): Promise<void> }

// Supply a fresh, reviewed in-memory fixture per call. The only transitions here
// are option on, add one, remove and pre-order review. Never submit.
export async function collect(open: () => Promise<Visit>, shop: Shop, trySelection = false): Promise<ExtraInput> {
  const map = shops[shop]
  const contexts = new Set<object>()
  async function path(replay: boolean): Promise<Journey> {
    const run = await open()
    try {
      const { page } = run
      const context = page.context()
      if (contexts.has(context)) throw Error('Use separate fresh contexts')
      contexts.add(context)
      const read = (selector: string) => visible(page.locator(selector))
      const states = { Selected: 'on', Unselected: 'off', 'No control': 'absent' } as const
      const option = await read(map.option)
      const initial = option && Object.hasOwn(states, option) ? states[option as keyof typeof states] : null
      const actions: NonNullable<Journey['actions']> = []
      async function click(action: keyof Pick<typeof map, 'select' | 'add' | 'remove' | 'review'>, label: string) {
        const button = page.locator(map[action])
        if (await visible(button) !== label) throw Error('Missing or ambiguous test action')
        await button.click({ timeout: 2000 })
        actions.push(action)
      }
      async function receipt(stage: string) {
        if (await read(map.status) !== stage) throw Error('Wait for the correct checkout stage')
        return map.read(page)
      }
      const product = await receipt('Product')
      if (trySelection && replay && initial === 'off') {
        await click('select', 'Include option')
        if (await read(map.option) !== 'Selected') throw Error('Selection was not confirmed')
        if (!isDeepStrictEqual(product, await receipt('Product'))) {
          throw Error('Product baseline changed during selection')
        }
      }
      await click('add', 'Add one')
      const cart = await receipt('Cart')
      let removed = null
      if (replay && cart.extra && cart.extra !== 'none' && cart.extra.amount > 0 &&
          !actions.includes('select') && await read(map.remove) === 'Remove option') {
        await click('remove', 'Remove option')
        removed = await receipt('Cart')
      }
      await click('review', 'Preview')
      const review = await receipt('Review')
      return { fresh: true, initial, actions, product, cart, removed, review }
    } finally {
      await run.close()
    }
  }
  return { version: 1, currency: 'INR', signedOut: true, quantity: 1, fixedInputs: true,
    untouched: await path(false), replay: await path(true) }
}
