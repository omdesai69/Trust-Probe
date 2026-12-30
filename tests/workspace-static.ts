import assert from 'node:assert/strict'
import { readFileSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { tmpdir } from 'node:os'
import { spawnSync } from 'node:child_process'
import { chromium } from 'playwright'
import { checkFocus, checkLayout, contrast } from './static-layout.ts'
import { analyze, type Kind } from '../src/workspace/analysis.ts'
import { labels } from '../src/workspace/analysis.ts'
import { preset, scenarioText } from '../src/workspace/scenarios.ts'

const root = 'http://127.0.0.1:4173/Trust-Probe/'
const packaged = process.argv[2] || 'release'
const files: string[] = JSON.parse(readFileSync(packaged + '/files.json', 'utf8'))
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
        return route.fulfill({ path: packaged + '/Trust-Probe/' + file })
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
    async function download(name: string, filename?: string) {
      const [file] = await Promise.all([page.waitForEvent('download'), click(name)])
      if (filename) assert.equal(file.suggestedFilename(), filename)
      const source = readFileSync(await file.path(), 'utf8')
      await file.delete()
      return source
    }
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
    assert(await button('Try a corrected version').evaluate(el => el.getBoundingClientRect().bottom < innerHeight))
    await preview('playground')
    const count = requests
    if (width === 390) {
      // A reviewer can move to another control before the next animation frame.
      assert(await button('Run check').evaluate(async el => {
        const button = el as HTMLButtonElement
        button.click()
        const next = document.querySelector<HTMLElement>('details.test summary')!
        next.focus()
        await new Promise(requestAnimationFrame)
        return document.activeElement === next
      }))
    }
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
    if (width === 1440 || width === 390) {
      for (const kind of Object.keys(labels) as Kind[]) {
        await click(labels[kind])
        const filename = 'trustprobe-' + kind + '-input-v1.json'
        async function replay(outcome: string, exit: number, paired = false) {
          await verdict(outcome)
          const details = page.locator('details.test')
          if (!await details.evaluate(el => el.hasAttribute('open'))) {
            await button('Download result JSON').focus()
            await page.keyboard.press('Shift+Tab')
            assert(await details.locator('summary:focus').count())
            await checkFocus(page)
            await page.keyboard.press('Enter')
            await details.locator('button').waitFor({ state: 'visible' })
          }
          const command = 'npm run --silent check:' + kind + ' -- ' + filename
          assert.equal(await details.locator('code').last().innerText(), command)
          await layout()
          const source = await download('Download editable input', filename)
          assert(Buffer.byteLength(source) <= 8192)
          const result = JSON.parse(await download('Download result JSON',
            paired ? 'trustprobe-comparison-v1.json' : 'trustprobe-result-v1.json'))
          assert(!/TEAPOT|GIFT|SEED_PRIVATE/.test(JSON.stringify(result)))
          const cwd = mkdtempSync(join(tmpdir(), 'workspace-'))
          try {
            writeFileSync(join(cwd, filename), source)
            const run = spawnSync(process.execPath, [resolve('scripts/check-' + kind + '.ts'), filename],
              { cwd, encoding: 'utf8' })
            assert.equal(run.status, exit)
            assert.equal(run.stderr, '')
            const finding = JSON.parse(run.stdout)
            assert.deepEqual(finding, (paired ? result.after : result.check).result)
            assert.equal(finding.outcome, outcome)
          } finally { rmSync(cwd, { recursive: true }) }
          return { source, result }
        }
        if (kind !== 'consent') {
          await page.getByLabel('Product price').fill('509.99')
          await click('Run check')
        }
        const original = await replay(issue, 1)
        if (kind === 'consent') assert.match(original.result.check.summary, /1370 ms on the document clock, 120 ms after/)
        else assert(original.source.includes('50999'))
        await click('Try a corrected version')
        const fixed = await replay(clean, 0, true)
        assert.deepEqual(fixed.result.before, original.result.check)
        assert.notEqual(fixed.source, original.source)
        if (kind === 'fees') {
          assert.match(fixed.result.comparison, /stays at ₹558.99/)
          assert.doesNotMatch(fixed.result.comparison, /sav|less/i)
          await preview('test')
        }
        if (kind === 'extras') assert.match(fixed.result.comparison, /₹25.00 less/)
        await click('Restore Before')
        assert.equal((await replay(issue, 1)).source, original.source)
        await click('Try a corrected version')
        await click('Clear Before')
        await click('Save as Before')
        if (kind === 'fees') await page.getByLabel('First disclosed').selectOption('review')
        if (kind === 'extras') await page.getByLabel('Gift wrap selected').check()
        if (kind === 'consent') await page.getByLabel('Reject ·').selectOption('after')
        await click('Run check')
        await verdict(issue)
        assert.equal(await button('Try a corrected version').count(), 0)
        await click('Restore Before')
        await page.getByLabel({ fees: 'Product notice', extras: 'Second shopper’s actions', consent: 'Rejection confirmed' }[kind]).uncheck()
        await page.emulateMedia({ media: 'print' })
        assert.equal(await page.locator('.results,.starter,.test').count(), 0)
        await page.emulateMedia({ media: 'screen' })
        await click('Run check')
        const uncertain = await replay(gap, 2)
        assert.match(uncertain.result.check.summary, {
          fees: /notice area was not observed/, extras: /actions are missing/, consent: /no recorded confirmation/
        }[kind])
        assert.equal(await button('Try a corrected version').count(), 0)
        await click('Reset')
        console.log('Editable replay', width, kind, '1 0 1 2')
      }
      if (width === 1440) {
        await page.setViewportSize({ width: 720, height: 450 })
        await layout()
        await page.setViewportSize({ width, height: 900 })
      }
    }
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
      assert.equal(await button('Try a corrected version').count(), 0)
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
      assert.equal(await page.locator('.test').count(), 0)
      const output = JSON.parse(await download('Download result JSON'))
      assert.deepEqual(output.check.result, analyze(kind, source).result)
      assert(!JSON.stringify(output).includes('TEAPOT'))
      const [a,b] = { fees: ['late','upfront'], extras: ['default','choice'], consent: ['before','after'] }[kind]
      const input = (id: string) => readFileSync('examples/' + kind + '/' + id + '.json', 'utf8')
      await file(input(a))
      assert.equal(await page.locator('.results').count(), 0)
      await click('Run analysis')
      await verdict(issue)
      await click('Save as Before')
      await file(input(b))
      assert.equal(await page.locator('.results').count(), 0)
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
      const token = scenarioText('fees', preset).replaceAll('TEAPOT', 'PRIVATE-SYNTHETIC')
      await file(token)
      await click('Run analysis')
      await verdict(issue)
      assert(!/PRIVATE-SYNTHETIC|SEED_PRIVATE/.test(await page.content()))
      assert(!/PRIVATE-SYNTHETIC|SEED_PRIVATE/.test(await download('Download result JSON')))
      assert(!/PRIVATE-SYNTHETIC|SEED_PRIVATE/.test(await download('Download example input')))
      assert.equal(await button('Download editable input').count(), 0)
      await page.evaluate(() => {
        const read = File.prototype.arrayBuffer
        File.prototype.arrayBuffer = async function() {
          await new Promise(r => setTimeout(r, 150))
          return read.call(this)
        }
      })
      await file('SEED_PRIVATE')
      assert.equal(await page.locator('.results').count(), 0)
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
      assert.equal(await page.locator('.results').count(), 0)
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
