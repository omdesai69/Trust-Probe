import assert from 'node:assert/strict'
import type { Page } from 'playwright'
import { isolate, withBrowser } from '../src/host.ts'
import { checkFees } from '../src/fees.ts'
import { observations, pottery, readMug } from '../examples/fees/pottery.ts'

async function capture(page: Page, heading: string) {
  await page.getByRole('heading', { name: heading, exact: true }).waitFor({ state: 'visible' })
  const receipt = page.locator('pre')
  const region = page.locator('aside')
  await receipt.waitFor({ state: 'visible' })
  return readMug(await receipt.innerText(), await region.isVisible() ? await region.innerText() : null)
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

isolate()
await withBrowser(async browser => {
  for (const [upfront, missing, expected] of [
    [false, false, 'suspected issue'],
    [true, false, 'no match within scope'],
    [false, true, 'inconclusive']
  ] as const) {
    const context = await browser.newContext({ serviceWorkers: 'block', offline: true })
    try {
      let contacted = false
      await context.route('**/*', route => {
        contacted = true
        return route.abort()
      })
      const data = await journey(await context.newPage(), upfront, missing)
      assert.equal(contacted, false)
      assert.equal(data.views.review.total, 33750)
      assert.deepEqual(data.views.product.notices, missing ? null : upfront ? [1250] : [])
      assert.equal(checkFees(data).outcome, expected)
    } finally {
      await context.close()
    }
  }
})
