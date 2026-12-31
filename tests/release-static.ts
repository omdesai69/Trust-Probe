import assert from 'node:assert/strict'
import { readFileSync, writeFileSync, mkdtempSync, rmSync } from 'node:fs'
import { resolve, join } from 'node:path'
import { tmpdir } from 'node:os'
import { spawnSync } from 'node:child_process'
import { chromium } from 'playwright'
import { checks, example, html, type Decision, type Example } from '../src/workspace/decision.ts'
import { checkLayout, contrast, checkFocus } from './static-layout.ts'

const dir = process.argv[2] || 'release'
const shots = process.argv[3]
const files: string[] = JSON.parse(readFileSync(join(dir,'files.json'),'utf8'))
const root = 'http://127.0.0.1:4173/Trust-Probe/'
const browser = await chromium.launch()
try {
  for (const width of [320,390,768,1440]) {
    const ctx = await browser.newContext({ offline: true, serviceWorkers: 'block', viewport: { width, height: 900 } })
    let blocked = 0
    let offlineHtml = ''
    await ctx.route('**/*', route => {
      const url = route.request().url()
      if (url === root + 'review.html' && offlineHtml)
        return route.fulfill({contentType:'text/html; charset=utf-8',body:offlineHtml})
      const file = url.slice(root.length) || 'index.html'
      if (url.startsWith(root) && files.includes(file) && route.request().method() === 'GET')
        return route.fulfill({ path: join(dir,'Trust-Probe',file) })
      blocked++
      return route.abort()
    })
    const page = await ctx.newPage()
    page.setDefaultTimeout(4500)
    page.on('pageerror', () => blocked++)
    const click = (name: string) => page.getByRole('button',{name,exact:true}).click()
    const result = page.locator('.decision')
    const inputs = page.locator('input[type=file]')
    const select = page.locator('.intake input[type=checkbox]')
    async function shot(name: string) {
      await checkLayout(page)
      await contrast(page)
      const text = await page.locator('body').innerText()
      assert(!/SEED|PRIVATE|Users\\|https?:/i.test(text))
      if (shots && [390,1440].includes(width)) {
        await page.screenshot({path:join(shots,name+'-'+width+'.png'),fullPage:true})
      }
    }
    async function save(name: string) {
      const [file] = await Promise.all([page.waitForEvent('download'),click(name)])
      const text = readFileSync(await file.path(),'utf8')
      await file.delete()
      assert(!/PRIVATE|TEAPOT|GIFT|"samples"|"traces"|<script/i.test(text))
      return text
    }
    async function verify(expected: number, args: string[]) {
      const data: Decision = JSON.parse(await save('Download comparison JSON'))
      const command = spawnSync(process.execPath,['scripts/check-release.ts',...args],{encoding:'utf8'})
      assert.equal(command.status,expected)
      const cli = JSON.parse(command.stdout)
      assert.deepEqual(cli.rows,data.rows)
      assert.equal(cli.exit,data.exit)
      assert.equal(data.exit,expected)
      for (const row of data.rows) assert((await result.innerText()).includes(row.label))
      offlineHtml = await save('Download HTML report')
      assert.equal(offlineHtml,html(data))
      const local = await ctx.newPage()
      await local.goto(root+'review.html')
      assert.equal(await local.locator('script').count(),0)
      assert.equal(await local.locator('h1').innerText(),data.headline)
      await checkLayout(local)
      assert.equal(await local.locator('article').count(),3)
      await local.emulateMedia({media:'print'})
      await checkLayout(local)
      assert.equal(await local.locator('article:visible').count(),3)
      await local.close()
      return data
    }
    await page.goto(root)
    const link = page.locator('a[href$="#release"]')
    await link.focus()
    await page.keyboard.press('Enter')
    await page.getByRole('heading',{name:'Check a release'}).waitFor()
    await page.keyboard.press('Tab')
    await checkFocus(page)
    await page.keyboard.press('Enter')
    await result.waitFor()
    assert(await result.locator('h2:focus').count())
    for (const [id,code] of [['A',1],['B',0],['C',2]] as const) {
      if (id !== 'A') await page.locator('.examples button').nth(id === 'B' ? 1 : 2).click()
      await shot('update-'+id)
      const data = await verify(code,['--example',id])
      if (id === 'A') {
        const summary = result.locator('summary').last()
        await summary.focus()
        await page.keyboard.press('Enter')
        const note = page.locator('textarea:visible')
        assert.match(await note.inputValue(),/120 ms/)
        assert.equal((await note.inputValue()).includes('traces'),false)
        await shot('timeline')
        assert.equal(data.rows.filter(r => r.issue).length,2)
      }
    }
    // Keep an independent report projection for the invalid re-import check.
    const old = await save('Download comparison JSON')
    await click('Compare my test results')
    assert.equal(await result.count(),0)
    const sample = example('B')
    async function put(i: number, raw: string) {
      await inputs.nth(i).setInputFiles({name:'PRIVATE.json',mimeType:'application/json',buffer:Buffer.from(raw)})
      await page.locator('.slot').nth(i).getByText('Input staged',{exact:true}).waitFor()
      assert.equal(await result.count(),0)
      assert.equal(await inputs.nth(i).inputValue(),'')
    }
    for (const [i,k] of checks.entries()) {
      await put(2*i,sample.before[k]!)
      await put(2*i+1,sample.after[k]!)
    }
    await click('Check candidate')
    assert.match(await result.innerText(),/Confirmation needed/)
    await select.last().check()
    await click('Check candidate')
    assert.match(await result.innerText(),/Exit 0/)
    await shot('inputs')
    if (width === 390) {
      await put(1,'\uFEFF' + sample.after.fees!)
      await select.last().check()
      await click('Check candidate')
      assert.match(await result.innerText(),/Exit 0/)
    }
    await click('Swap versions')
    assert.equal(await result.count(),0)
    assert(!await select.last().isChecked())
    await select.last().check()
    await click('Check candidate')
    assert.match(await result.innerText(),/Exit 1/)
    await put(1,old)
    await click('Check candidate')
    assert.match(await result.innerText(),/Invalid input/)
    await put(1,'{"value":"PRIVATE"}')
    assert.equal(await page.getByText('Download HTML report').count(),0)
    await click('Check candidate')
    assert.match(await result.innerText(),/Invalid input/)
    assert.match(await result.innerText(),/Exit 2/)
    await page.locator('.slot button').last().click()
    assert.equal(await result.count(),0)
    await click('Check candidate')
    assert.match(await result.innerText(),/Missing input/)
    if (width === 390) {
      const slot = inputs.first()
      for (const [name,body] of [['bad.txt','{}'],['large.json','x'.repeat(8193)]]) {
        await slot.setInputFiles({name,mimeType:'application/json',buffer:Buffer.from(body)})
        await click('Check candidate')
        assert.match(await result.innerText(),/Invalid input/)
      }
      // Hold one read across replacement and one across reset.
      await page.evaluate(() => {
        const read = File.prototype.arrayBuffer
        File.prototype.arrayBuffer = async function() {
          if (this.name === 'slow.json')
            await new Promise<void>(done => window.addEventListener('resume-read',() => done(),{once:true}))
          return read.call(this)
        }
      })
      const slow = () => slot.setInputFiles({name:'slow.json',mimeType:'application/json',buffer:Buffer.from('{}')})
      const resume = () => page.evaluate(async () => {
        window.dispatchEvent(new Event('resume-read'))
        await new Promise(done => requestAnimationFrame(done))
      })
      await slow()
      await put(0,sample.before.fees!)
      await resume()
      await page.locator('.slot').first().getByText('Input staged',{exact:true}).waitFor()
      await slow()
      await click('Reset')
      await resume()
    } else await click('Reset')
    assert.equal(await result.count(),0)
    assert.equal(await inputs.count(),0)
    await page.locator('a[href="./workspace.html"]').first().click()
    await click('Check in release')
    await inputs.first().waitFor()
    assert.equal(await inputs.count(),1)
    await click('Check candidate')
    assert.match(await result.innerText(),/Limited run/)
    assert.match(await result.innerText(),/Exit 1/)
    // The controlled run in Checkout Lab carries a genuine paired input.
    await page.goto(root+'workspace.html#shop')
    const proceed = () => page.locator('.lab .primary').first().click()
    await proceed()
    await proceed()
    await proceed()
    await page.locator('.lab .toggle input').first().check()
    await click('Replay checkout')
    await proceed()
    await proceed()
    await proceed()
    await page.locator('.lab > details > summary').first().click()
    await click('Check in release')
    await inputs.nth(1).waitFor()
    if (width === 390) {
      // Changing scope invalidates the generated provenance, even if no file changed.
      await select.nth(1).check()
      await select.nth(1).uncheck()
      await select.last().check()
      await click('Check candidate')
      assert.match(await result.innerText(),/Local synthetic observations/)
      assert.match(await result.innerText(),/Exit 0/)
      await select.last().uncheck()
    }
    await select.last().check()
    await click('Check candidate')
    assert.match(await result.innerText(),/Exit 0/)
    await page.goto(root+'workspace.html#guide')
    await click('Use an example')
    await click('Check in release')
    await inputs.first().waitFor()
    await click('Check candidate')
    assert.match(await result.innerText(),/Exit 1/)
    await page.reload()
    await page.locator('.release h1').waitFor()
    assert.equal(await inputs.count(),0)
    assert.equal(await result.count(),0)
    assert.equal(blocked,0)
    assert.deepEqual(await ctx.storageState({indexedDB:true}),{ cookies:[], origins:[] })
    await ctx.close()
    console.log(width,'release passed')
  }
} finally { await browser.close() }
