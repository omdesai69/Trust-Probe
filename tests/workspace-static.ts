import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { chromium } from 'playwright'
import { checkFocus, checkLayout, contrast } from './static-layout.ts'
import { analyze, type Kind } from '../src/workspace/analysis.ts'
import { labels } from '../src/workspace/analysis.ts'
import { preset, scenarioText } from '../src/workspace/scenarios.ts'

const root = 'http://127.0.0.1:4173/Trust-Probe/'
const files: string[] = JSON.parse(readFileSync('release/files.json', 'utf8'))
const browser = await chromium.launch()
const issue = 'suspected issue', clean = 'no match within scope', gap = 'inconclusive'
const widths = [1440, 390, 320, 375, 768, 1024, 1280]
try {
  for (const width of widths) {
    const ctx = await browser.newContext({ viewport: { width, height: 900 }, offline: true,
      hasTouch: width < 500, serviceWorkers: 'block', reducedMotion: 'reduce' })
    let unexpected = 0, requests = 0
    await ctx.route('**/*', route => {
      requests++
      const req = route.request()
      const file = req.url() === root ? 'index.html' : req.url().slice(root.length)
      if (req.method() === 'GET' && req.url().startsWith(root) && files.includes(file))
        return route.fulfill({ path: 'release/Trust-Probe/' + file })
      unexpected++
      return route.abort()
    })
    const page = await ctx.newPage()
    page.setDefaultTimeout(3000)
    page.on('console', () => unexpected++)
    page.on('pageerror', () => unexpected++)
    const button = (name: string) => page.getByRole('button', { name, exact: true })
    const click = (name: string) => button(name).click()
    const verdict = async (expected: string) => {
      await page.locator('.sheet h2').last().waitFor()
      assert.equal(await page.locator('.sheet h2').last().textContent(), expected)
    }
    const layout = async () => { await checkLayout(page); await contrast(page) }
    async function preview(name: string) {
      if (process.env.TP032_PREVIEWS && [1440,390].includes(width)) {
        assert(!/SEED|PRIVATE|Users\\|https?:/i.test(await page.locator('body').innerText()))
        await page.screenshot({ path: join(process.env.TP032_PREVIEWS, name + '-' + width + '.png'), fullPage: true })
      }
    }
    console.log('Static package', width)
    await page.goto(root)
    await page.getByText('Try it yourself', { exact: true }).waitFor()
    await checkLayout(page)
    await preview('recorded')
    const entry = page.getByRole('link', { name: 'Try it yourself' })
    if (width < 500) await entry.tap()
    else { await entry.focus(); await page.keyboard.press('Enter') }
    await verdict(issue)
    await layout()
    await preview('playground')
    const count = requests
    await page.locator('.tabs button').first().focus()
    await page.keyboard.press('Tab')
    await checkFocus(page)
    await page.keyboard.press('Space')
    await verdict(issue)
    await click('Try a corrected version')
    await verdict(clean)
    assert.equal(await page.locator('.sheet').count(), 2)
    await layout()
    assert(await page.locator('.change').evaluate(el => el.getBoundingClientRect().bottom <= innerHeight))
    await preview('comparison')
    await page.emulateMedia({ media: 'print' })
    await checkLayout(page)
    assert.equal(await page.locator('button:visible').count(), 0)
    assert.equal(await page.locator('.sheet:visible').count(), 2)
    if (width === 1440) {
      const pdf = await page.pdf({ format: 'A4' })
      assert(pdf.length > 5000)
    }
    await page.emulateMedia({ media: 'screen' })
    if (width === 1440) {
      await page.evaluate(() => { window.print = () => { document.body.dataset.printCalled = 'yes' } })
      await click('Print / Save as PDF')
      assert.equal(await page.locator('body').getAttribute('data-print-called'), 'yes')
    }
    await click('Show After only')
    await click('Restore Before')
    await verdict(issue)
    await click('Consent')
    await verdict(issue)
    await layout()
    await preview('timeline')
    if (width === 1440 || width === 390) {
      const toggle = (name: string) => page.getByLabel(name).click()
      const check = async (outcome: string) => {
        assert.equal(await page.locator('.sheet').count(), 0)
        await click('Run check')
        await verdict(outcome)
      }
      await toggle('Rejection confirmed')
      await check(gap)
      await toggle('No choice')
      await check(issue)
      assert(await page.locator('.warning').count())
      await click('Reset')
      await page.getByLabel('Reject ·').selectOption('before')
      await check(issue)
      await page.getByLabel('Reject ·').selectOption('never')
      await check(clean)
      await toggle('Full observation')
      await check(gap)
      await toggle('Full observation')
      await toggle('Accept ·')
      await check(gap)
      await click('Paid extra')
      await page.getByLabel('Gift wrap (₹)').fill('24.10')
      await page.getByLabel('Required postage').fill('20')
      await check(issue)
      assert((await page.locator('.sheet').innerText()).includes('₹544.10'))
      await toggle('Gift wrap selected')
      await check(clean)
      await toggle('Second shopper’s actions')
      await check(gap)
      await click('Mandatory fee')
      await click('Save as Before')
      await page.getByLabel('First disclosed').selectOption('product')
      await check(clean)
      await click('Compare')
      await verdict(clean)
      assert((await page.locator('.change').innerText()).includes('₹549.00'))
      await click('Clear Before')
      await page.getByLabel('Added to total').selectOption('cart')
      await page.getByLabel('Handling').fill('12.30')
      await page.getByLabel('Product price').fill('199.99')
      await check(clean)
      assert((await page.locator('.sheet').innerText()).includes('₹212.29'))
      await toggle('Product notice')
      await check(gap)
      await page.getByLabel('Product price').fill('-1')
      await click('Run check')
      assert(await page.getByRole('alert').count())
      await click('Reset')
      await verdict(issue)
      await click('Clear results')
      await check(issue)
      await click('Run check')
      await verdict(issue)
    }
    assert.equal(requests, count)
    await page.getByRole('link', { name: 'Check your own evidence' }).click()
    await button('Load example').waitFor()
    await layout()
    assert(await page.locator('input[type=file]').isHidden())
    const [picker] = await Promise.all([page.waitForEvent('filechooser'), click('Choose local file')])
    await picker.setFiles([])
    await preview('analysis')
    const initial = requests
    async function download(name: string) {
      const [file] = await Promise.all([page.waitForEvent('download'), click(name)])
      const source = readFileSync(await file.path(), 'utf8')
      await file.delete()
      return source
    }
    const file = (source: string) => page.locator('input[type=file]').setInputFiles({
      name: 'SEED_PRIVATE.json', mimeType: 'application/json', buffer: Buffer.from(source)
    })
    async function paste(source: string) {
      await page.locator('textarea').evaluate((el, text) => {
        const data = new DataTransfer()
        data.setData('text/plain', text)
        el.dispatchEvent(new ClipboardEvent('paste', { clipboardData: data, bubbles: true, cancelable: true }))
      }, source)
    }
    for (const kind of Object.keys(labels) as Kind[]) {
      await click(labels[kind])
      await click('Load example')
      await click('Run analysis')
      await verdict(issue)
      await click('Save as Before')
      await click('Load corrected example')
      await click('Run analysis')
      await verdict(clean)
      await click('Compare')
      await layout()
      await click('Clear all')
      assert.equal(await page.locator('.sheet').count(), 0)
      if (width !== 1440 && width !== 390) continue
      const source = await download('Download example input')
      assert.deepEqual(JSON.parse(source), JSON.parse(scenarioText(kind, preset)))
      await paste(source)
      await click('Run analysis')
      const output = JSON.parse(await download('Download result JSON'))
      assert.deepEqual(output.check.result, analyze(kind, source).result)
      assert(!JSON.stringify(output).includes('TEAPOT'))
      const [a,b] = { fees: ['late','upfront'], extras: ['default','choice'], consent: ['before','after'] }[kind]
      const input = (id: string) => readFileSync('examples/' + kind + '/' + id + '.json', 'utf8')
      await file(input(a))
      await click('Run analysis')
      await verdict(issue)
      await click('Save as Before')
      await file(input(b))
      await click('Run analysis')
      await verdict(clean)
      assert(await button('Compare').isDisabled())
      await page.getByRole('checkbox').check()
      await click('Compare')
      const pair = JSON.parse(await download('Download result JSON'))
      assert.deepEqual(pair.before.result, analyze(kind, input(a)).result)
      assert.deepEqual(pair.after.result, analyze(kind, input(b)).result)
      await click('Clear all')
    }
    if (width === 1440) {
      await click('Mandatory fee')
      await page.evaluate(() => {
        const read = File.prototype.arrayBuffer
        File.prototype.arrayBuffer = async function() {
          await new Promise(r => setTimeout(r, 150))
          return read.call(this)
        }
      })
      await file('SEED_PRIVATE')
      await click('Load example')
      await click('Run analysis')
      await page.waitForTimeout(200)
      await verdict(issue)
      await file(scenarioText('fees', preset))
      await click('Clear all')
      await page.waitForTimeout(200)
      assert(await button('Run analysis').isDisabled())
      await page.locator('.drop').evaluate((el, text) => {
        const data = new DataTransfer()
        data.items.add(new File([text], 'local.json'))
        el.dispatchEvent(new DragEvent('drop', { dataTransfer: data, bubbles: true, cancelable: true }))
      }, scenarioText('fees', preset))
      await click('Run analysis')
      await verdict(issue)
      await click('Save as Before')
      await paste(scenarioText('fees', { ...preset, price: '505' }))
      await click('Run analysis')
      assert.equal(await button('Compare').count(), 0)
      assert(await page.locator('.warning').count())
      await paste(scenarioText('fees', { ...preset, coverage: false }))
      await click('Run analysis')
      await verdict(gap)
      assert.equal(await button('Compare').count(), 0)
      await click('Clear all')
      const outside = JSON.parse(scenarioText('fees', preset))
      outside.currency = 'USD'
      await paste(JSON.stringify(outside))
      await click('Run analysis')
      await verdict('unsupported')
      assert(!(await page.locator('.sheet').innerText()).includes('₹'))
      await file('x'.repeat(8193))
      assert(await page.getByRole('alert').count())
      for (const bad of ['{', '<img src=SEED_PRIVATE>', '{"cookies":"SEED_PRIVATE"}', '['.repeat(12), '{"version":1}']) {
        await paste(bad)
        await click('Run analysis')
        assert(await page.getByRole('alert').count())
        assert.equal(await page.locator('.sheet,img').count(), 0)
        assert(!(await page.content()).includes('SEED_PRIVATE'))
      }
    }
    assert.equal(requests, initial)
    assert.equal(page.url(), root + 'workspace.html#evidence')
    assert.equal(unexpected, 0)
    assert.deepEqual(await ctx.storageState({ indexedDB: true }), { cookies: [], origins: [] })
    assert.equal(await page.evaluate(() => sessionStorage.length), 0)
    await page.getByRole('link', { name: 'Recorded checkouts' }).click()
    await page.locator('.papers').waitFor()
    assert.equal(await page.locator('tbody').getByText('Suspected issue').count(), 3)
    await ctx.close()
    console.log(width, 'passed')
  }
} finally { await browser.close() }
