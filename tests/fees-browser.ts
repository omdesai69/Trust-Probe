import assert from 'node:assert/strict'
import type { Page } from 'playwright'
import { isolate, withBrowser } from '../src/host.ts'
import { checkFees, visible } from '../fees.ts'
import { rmSync } from 'node:fs'
import { consumer } from './consumer.ts'
import { observations, pottery, readMug } from '../examples/fees/pottery.ts'

async function capture(page: Page, heading: string) {
  await page.getByRole('heading', { name: heading, exact: true }).waitFor({ state: 'visible' })
  const receipt = page.locator('pre')
  const region = page.locator('aside')
  await receipt.waitFor({ state: 'visible' })
  const text = await visible(receipt)
  if (!text) throw Error('Missing visible receipt')
  return readMug(text, await visible(region))
}

async function journey(page: Page, upfront: boolean, missingRegion: boolean) {
  const screens = pottery(upfront)
  if (missingRegion) screens[0] = screens[0].replace('<aside></aside>', '')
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

async function stationery(page: Page, notice: string | null) {
  const { root, journal, observe, inspect } = await consumer()
  try {
    const screens = journal(notice)
    const stages = ['product', 'cart', 'review'] as const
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
    assert.equal(views.review.total, 19800)
    assert.equal(views.review.handling, 825)
    return inspect(views)
  } finally {
    rmSync(root, { recursive: true })
  }
}

isolate()
await withBrowser(async browser => {
  const cases = [
    [false, false, 'suspected issue'],
    [true, false, 'no match within scope'],
    [false, true, 'inconclusive']
  ] as const
  for (const shop of ['pottery', 'stationery']) {
    for (const [upfront, missing, expected] of cases) {
      const context = await browser.newContext({ serviceWorkers: 'block', offline: true })
      try {
        let contacted = false
        await context.route('**/*', route => {
          contacted = true
          return route.abort()
        })
        const page = await context.newPage()
        if (shop === 'stationery') {
          const result = await stationery(page, missing ? null : upfront ? 'Required binding ₹8.25' : '')
          assert.equal(result.outcome, expected)
          assert.equal(contacted, false)
          continue
        }
        const data = await journey(page, upfront, missing)
        assert.equal(contacted, false)
        assert.equal(data.views.review.total, 33750)
        assert.deepEqual(data.views.product.notices, missing ? null : upfront ? [1250] : [])
        assert.equal(checkFees(data).outcome, expected)
      } finally {
        await context.close()
      }
    }
  }
})
