import assert from 'node:assert/strict'
import { readFileSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { chromium } from 'playwright'
import { consumer } from './consumer.ts'
import { spawnSync } from 'node:child_process'

// Static files only. No checkout UI or listening server.
const { root, cwd } = await consumer()
try {
  const run = spawnSync(process.execPath, ['run.ts', '--report'], { cwd, encoding: 'utf8' })
  assert.equal(run.status, 0)
  const files = run.stderr.trim().split(/\r?\n/).map(line => {
    assert.match(line, /^Open \.trustprobe-fees\/run-[a-zA-Z0-9]+\/report\.html$/)
    return join(cwd, line.slice(5))
  })
  assert.equal(files.length, 3)
  const browser = await chromium.launch()
  try {
    for (const width of [320, 390, 1280]) {
      const context = await browser.newContext({
        viewport: { width, height: 800 }, offline: true, serviceWorkers: 'block'
      })
      try {
        const blocked: string[] = []
        const urls = files.map(file => pathToFileURL(file).href)
        await context.route('**/*', route => {
          if (route.request().isNavigationRequest() && urls.includes(route.request().url())) return route.continue()
          blocked.push('unexpected request')
          return route.abort()
        })
        const page = await context.newPage()
        for (const [index, url] of urls.entries()) {
          await page.goto(url)
          const record = readFileSync(join(files[index], '..', 'result.json'), 'utf8')
          const result = JSON.parse(record).result
          assert.equal(await page.locator('strong').innerText(), result.outcome.toUpperCase())
          assert.equal(await page.locator('article').count(), 3)
          assert.equal(await page.locator('article').last().locator('dd').last().innerText(), '₹198.00')
          assert.equal(await page.locator('script, link, img, iframe, [src], [href]').count(), 0)
          const fits = () => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)
          assert(await fits())
          await page.keyboard.press('Tab')
          assert.equal(await page.locator(':focus-visible').evaluate(element => element.tagName), 'SUMMARY')
          await page.keyboard.press('Enter')
          assert.equal(await page.locator('details[open] pre').textContent(), record)
          assert(await fits())
          await page.keyboard.press('Space')
          assert.equal(await page.locator('details[open]').count(), 0)
        }
        assert.deepEqual(blocked, [])
        console.log(width, 'offline reports, reflow, focus and JSON disclosure passed')
      } finally {
        await context.close()
      }
    }
  } finally {
    await browser.close()
  }
} finally {
  rmSync(root, { recursive: true })
}
