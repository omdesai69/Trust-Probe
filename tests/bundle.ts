import assert from 'node:assert/strict'
import { once } from 'node:events'
import { pathToFileURL } from 'node:url'
import { chromium, type Page } from 'playwright'

const { server } = await import(pathToFileURL('release/demo.mjs').href)
server.listen(0, '127.0.0.1')
await once(server, 'listening')
const base = 'http://127.0.0.1:' + server.address().port + '/Trust-Probe/'

async function contrast(page: Page) {
  const lowest = await page.evaluate(() => {
    const canvas = document.createElement('canvas').getContext('2d', { willReadFrequently: true })!
    function luminance(color: string) {
      canvas.fillStyle = color
      canvas.fillRect(0, 0, 1, 1)
      const [r, g, b] = Array.from(canvas.getImageData(0, 0, 1, 1).data, byte => {
        const v = byte / 255
        return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4
      })
      return 0.05 + r * 0.2126 + g * 0.7152 + b * 0.0722
    }
    const ratios = []
    for (const el of document.querySelectorAll('body *')) {
      if (!el.checkVisibility() || ![...el.childNodes].some(n => n.nodeType === 3 && n.textContent?.trim())) continue
      let parent = el
      while (parent.parentElement && getComputedStyle(parent).backgroundColor === 'rgba(0, 0, 0, 0)') {
        parent = parent.parentElement
      }
      const bg = getComputedStyle(parent).backgroundColor
      const ratio = luminance(getComputedStyle(el).color) / luminance(bg === 'rgba(0, 0, 0, 0)' ? 'white' : bg)
      ratios.push(Math.max(ratio, 1 / ratio))
    }
    return Math.min(...ratios)
  })
  console.log('Minimum text contrast', lowest)
  assert(Number.isFinite(lowest) && lowest >= 4.5)
}

async function expand(page: Page, count: number) {
  const summaries = page.locator('summary')
  assert.equal(await summaries.count(), count)
  for (const summary of await summaries.all()) {
    await page.keyboard.press('Tab')
    assert(await summary.evaluate(el => el === document.activeElement &&
      getComputedStyle(el).outlineStyle === 'solid' && !!el.textContent?.trim()))
    await page.keyboard.press('Enter')
    assert(await summary.evaluate(el => el.parentElement?.hasAttribute('open')))
  }
  await contrast(page)
  assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth &&
    [...document.querySelectorAll('th,td,pre,summary,p,li')].every(el => el.scrollWidth <= el.clientWidth + 1)))
}

try {
  const browser = await chromium.launch()
  try {
    for (const width of [1440, 390, 320]) {
      const context = await browser.newContext({ viewport: { width, height: 900 }, serviceWorkers: 'block' })
      const blocked: string[] = []
      const reports = ['FairKart', 'ShadyKart'].map(id => ({
        id, url: pathToFileURL('release/Trust-Probe/' + id + '.html').href,
      }))
      await context.route('**/*', route => {
        const url = route.request().url()
        if (url.startsWith(base) || reports.some(report => report.url === url)) return route.continue()
        blocked.push(new URL(url).protocol)
        return route.abort()
      })
      const page = await context.newPage()
      await page.goto(base)
      await page.getByRole('heading', { name: 'Recorded results', exact: true }).waitFor()
      assert.equal(await page.getByRole('rowheader').count(), 3)
      assert.equal(await page.locator('table caption').count(), 1)
      await expand(page, 6)
      for (const store of ['FairKart', 'ShadyKart']) {
        assert.equal(await page.getByText(new RegExp('^' + store + ' · ')).and(page.locator('summary')).count(), 3)
      }
      assert.equal(await page.getByText('Reproduction steps', { exact: true }).count(), 6)
      await page.keyboard.press('Tab')
      await page.keyboard.press('Enter')
      await page.waitForURL(base + 'instructions.html')
      await contrast(page)
      await page.getByRole('link').click()
      await page.waitForURL(base)
      await context.setOffline(true)
      for (const { id, url } of reports) {
        await page.goto(url)
        assert.equal(await page.locator('h1').innerText(), id)
        await expand(page, 2)
        assert.equal(JSON.parse(await page.locator('#evidence').innerText()).scope.id, id)
      }
      assert.deepEqual(blocked, [])
      await context.close()
      console.log(width, 'keyboard, labels, reflow, subpath and offline evidence passed')
    }
  } finally {
    await browser.close()
  }
} finally {
  server.close()
}
