import { captureFees, checkFees, type Fields, type FeeInput } from '../Trust-Probe/fees.ts'

// Change these selectors and labels to match dedicated visible regions in your test.
type Screen = { locator(selector: string): Fields['base'] }
export function observe(screen: Screen) {
  return captureFees({
    item: screen.locator('#selection'),
    base: screen.locator('#unit'),
    handling: screen.locator('#binding'),
    total: screen.locator('#payable'),
    notice: screen.locator('#terms')
  }, { label: 'Linen journal × 1', token: 'JOURNAL', noticePrefix: 'Required binding ' })
}

export function evidence(views: FeeInput['views']): FeeInput {
  return { version: 1, currency: 'INR', quantity: 1, signedOut: true, fixedInputs: true, views }
}

export function inspect(views: FeeInput['views']) {
  return checkFees(evidence(views))
}
