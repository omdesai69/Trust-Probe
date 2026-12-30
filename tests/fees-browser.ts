import { verifyObserved } from './observed-release.ts'
import assert from 'node:assert/strict'
import type { Page } from 'playwright'
import { isolate, withBrowser } from '../src/host.ts'
import { checkFees, visible, type FeeInput } from '../fees.ts'
import { rmSync } from 'node:fs'
import { consumer } from './consumer.ts'
import { observations, readMug } from '../examples/fees/pottery.ts'

import { compare, journalScreens, mugScreens, parseTea, scope, stages, tea, variants, type Variant } from './fee-controls.ts'

async function capture(page: Page, heading: string) {
  await page.getByRole('heading', { name: heading, exact: true }).waitFor({ state: 'visible' })
  const receipt = page.locator('pre')
  const region = page.locator('aside')
  await receipt.waitFor({ state: 'visible' })
  const text = await visible(receipt)
  if (!text) throw Error('Missing visible receipt')
  return readMug(text, await visible(region))
}

async function journey(page: Page, variant: Variant) {
  const screens = mugScreens(variant)
  await page.setContent(`<style>aside { min-height: 1em }</style>
    <main>${screens[0]}</main>
    <template>${screens[1]}</template><template>${screens[2]}</template>
    <script>
      document.querySelector('main').onclick = event => {
        if (event.target.matches('button')) {
          const next = document.querySelector('template')
          document.querySelector('main').replaceChildren(next.content)
          next.remove()
        }
      }
    </script>`)
  const product = await capture(page, 'Clay Studio')
  await page.getByRole('button', { name: 'Bag it' }).click()
  const cart = await capture(page, 'Your bag')
  await page.getByRole('button', { name: 'Check details' }).click()
  const review = await capture(page, 'Before purchase')
  return observations({ product, cart, review })
}

async function stationery(page: Page, variant: Variant) {
  const { root, journal, observe, evidence } = await consumer()
  try {
    const screens = journalScreens(journal, variant)
    const views = {} as ReturnType<typeof observations>['views']
    for (const stage of stages) {
      // The synthetic test owns each transition and ends before submission.
      await page.setContent('<style>div {min-height: 1em}</style><section></section>')
      await page.locator('section').evaluate((section, fields) => {
        for (const [id, value] of Object.entries(fields as Record<string, string | null>)) {
          if (value === null) continue
          const line = document.createElement('div')
          line.id = id
          line.textContent = value
          section.append(line)
        }
      }, screens[stage])
      views[stage] = await observe(page)
    }
    return evidence(views) as FeeInput
  } finally {
    rmSync(root, { recursive: true })
  }
}

async function tins(page: Page, variant: Variant) {
  const views = {} as FeeInput['views']
  for (const stage of stages) {
    await page.setContent('<style>dd { min-height: 1em }</style><dl></dl>')
    await page.locator('dl').evaluate((list, rows) => {
      for (const [key, value] of rows) {
        const title = document.createElement('dt')
        const text = document.createElement('dd')
        title.textContent = key
        text.textContent = value
        list.append(title, text)
      }
    }, tea(stage, variant))
    const pairs: string[][] = []
    const names = await page.locator('dt').all()
    assert.equal(names.length, await page.locator('dd').count())
    for (const [index, title] of names.entries()) {
      const key = await visible(title)
      const value = await visible(page.locator('dd').nth(index))
      if (key && value !== null) pairs.push([key, value])
    }
    views[stage] = parseTea(pairs)
  }
  return { version: 1, currency: 'INR', quantity: 1, signedOut: true, fixedInputs: true, views } satisfies FeeInput
}

isolate()
await withBrowser(async browser => {
  for (const [shop, collect, base, fee] of [
    ['mug', journey, 32500, 1250], ['journal', stationery, 18975, 825], ['tin', tins, 41000, 1675]
  ] as const) {
    let before: FeeInput | undefined
    for (const variant of variants) {
      const context = await browser.newContext({ serviceWorkers: 'block', offline: true })
      try {
        let contacted = false
        await context.route('**/*', route => {
          contacted = true
          return route.abort()
        })
        const page = await context.newPage()
        const data = scope(await collect(page, variant), variant)
        assert.equal(contacted, false)
        if (variant === 'late') before = structuredClone(data)
        if (variant === 'upfront') {
          assert(before)
          before.views.product.notices = [fee]
          assert.deepEqual(data, before)
        }
        const result = checkFees(data)
        verifyObserved('fees', data, result.outcome)
        compare(variant, data, result, base, fee)
        console.log(shop, variant, result.outcome)
      } finally {
        await context.close()
      }
    }
  }
})
