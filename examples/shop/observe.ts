import { pottery, readMug, observations } from '../Trust-Probe/examples/fees/pottery.ts'
import { readExtras, type Journey } from '../Trust-Probe/extras.ts'
import { panel } from '../Trust-Probe/examples/consent/layouts.ts'

function feeJourney(screens: string[]) {
  function observe(index: number) {
    const receipt = screens[index].match(/<pre>([^<]+)<\/pre>/)?.[1]
    const notice = screens[index].match(/<aside>([^<]*)<\/aside>/)?.[1]
    if (!receipt || notice === undefined) throw Error('Recheck the synthetic screen mapping.')
    return readMug(receipt,notice)
  }
  return observations({ product: observe(0), cart: observe(1), review: observe(2) })
}

type Shop = ReturnType<typeof import('./shop.ts').shop>

function giftJourney(cup: ReturnType<Shop["cup"]>, replay: boolean): Journey {
  const initial = cup.checked() ? 'on' : 'off'
  const actions: NonNullable<Journey['actions']> = []
  function receipt(added: boolean) {
    return readExtras(cup.receipt(added), { item: 'CUP', label: 'Cup', option: 'BOW', prefix: 'Ribbon ' })
  }
  const product = receipt(false)
  if (replay && !cup.checked()) {
    cup.toggle()
    actions.push('select')
  }
  actions.push('add')
  const cart = receipt(true)
  let removed = null
  if (replay && initial === 'on') {
    cup.toggle()
    actions.push('remove')
    removed = receipt(true)
  }
  actions.push('review')
  return { fresh: true, initial, actions, product, cart, removed, review: receipt(true) }
}

export function observe(app: Shop) {
  return {
    fees: feeJourney(app.mug(pottery)),
    extras: { version: 1, currency: 'INR', signedOut: true, quantity: 1, fixedInputs: true,
      untouched: giftJourney(app.cup(),false), replay: giftJourney(app.cup(),true) },
    consent: { version: 1, support: 'top', traces: [
      panel('idle',app.visit(null)), panel('accept',app.visit('Allow')), panel('reject',app.visit('Decline'))
    ] }
  }
}
