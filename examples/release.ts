// Local application adapter. Only these synthetic observations are written.
// No input path is imported as code by check:release.
import { mkdtempSync, writeFileSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import { resolve } from 'node:path'
import { pottery, readMug, observations } from './fees/pottery.ts'
import { readExtras, type Journey } from '../extras.ts'
import { collect } from './consent/layouts.ts'

function feeJourney(upfront: boolean) {
  const screens = pottery(upfront)
  function observe(index: number) {
    const receipt = screens[index].match(/<pre>([^<]+)<\/pre>/)?.[1]
    const notice = screens[index].match(/<aside>([^<]*)<\/aside>/)?.[1]
    if (!receipt || notice === undefined) throw Error('Recheck the synthetic screen mapping.')
    return readMug(receipt,notice)
  }
  return observations({ product: observe(0), cart: observe(1), review: observe(2) })
}

// A fresh in-process app instance for each journey. The checkout displays
// one price independently of the adapter reading its formatted receipt.
function giftJourney(selected: boolean, replay: boolean): Journey {
  let checked = selected
  const initial = checked ? 'on' : 'off'
  const actions: NonNullable<Journey['actions']> = []
  function receipt(added: boolean) {
    const paid = added && checked
    const display = { item: 'Cup', base: '₹300.00', mandatory: '—',
      extra: paid ? 'Ribbon ₹20.00' : '—', total: paid ? '₹320.00' : '₹300.00' }
    return readExtras(display, { item: 'CUP', label: 'Cup', option: 'BOW', prefix: 'Ribbon ' })
  }
  const product = receipt(false)
  if (replay && !checked) {
    checked = true
    actions.push('select')
  }
  actions.push('add')
  const cart = receipt(true)
  let removed = null
  if (replay && selected) {
    checked = false
    actions.push('remove')
    removed = receipt(true)
  }
  actions.push('review')
  return { fresh: true, initial, actions, product, cart, removed, review: receipt(true) }
}

const folder = mkdtempSync('.trustprobe-release-fixtures-')
const args = ['scripts/check-release.ts','--confirm','--report']
for (const upfront of [false,true]) {
  const version = upfront ? 'candidate' : 'baseline'
  const selected = !upfront
  const inputs = {
    fees: feeJourney(upfront),
    extras: { version: 1, currency: 'INR', signedOut: true, quantity: 1, fixedInputs: true,
      untouched: giftJourney(selected,false), replay: giftJourney(selected,true) },
    consent: collect('panel', !upfront)
  }
  for (const [kind, input] of Object.entries(inputs)) {
    const path = folder + '/' + version + '-' + kind + '.json'
    writeFileSync(path,JSON.stringify(input),{ flag:'wx', mode:0o600 })
    args.push((upfront ? '--' : '--before-') + kind,path)
  }
}
console.error('Fresh local simulations. Replay with node ' + args.join(' '))
const run = spawnSync(process.execPath,[resolve(import.meta.dirname,'..',args[0]),...args.slice(1)],{stdio:'inherit'})
process.exitCode = run.status ?? 2
