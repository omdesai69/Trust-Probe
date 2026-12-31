import assert from 'node:assert/strict'
import { readFileSync, writeFileSync, mkdtempSync, rmSync } from 'node:fs'
import { resolve, join } from 'node:path'
import { tmpdir } from 'node:os'
import { spawnSync } from 'node:child_process'
import { chromium } from 'playwright'
import { checkLayout, contrast, checkFocus } from './static-layout.ts'

const dir = process.argv[2] || 'release'
const shots = process.argv[3]
const files: string[] = JSON.parse(readFileSync(join(dir,'files.json'),'utf8'))
const root = 'http://127.0.0.1:4173/Trust-Probe/'
const browser = await chromium.launch()
try {
  for (const width of [320,360,390,768,1024,1280,1440]) {
    const ctx = await browser.newContext({ offline: true, serviceWorkers: 'block', viewport: { width, height: 900 } })
    let blocked = 0
    await ctx.route('**/*', route => {
      const url = route.request().url()
      const file = url.slice(root.length) || 'index.html'
      if (url.startsWith(root) && files.includes(file) && route.request().method() === 'GET')
        return route.fulfill({ path: join(dir,'Trust-Probe',file) })
      blocked++
      return route.abort()
    })
    const page = await ctx.newPage()
    page.setDefaultTimeout(3500)
    page.on('pageerror', () => blocked++)
    const click = (name: string) => page.getByRole('button',{name,exact:true}).click()
    const next = () => page.locator('.lab .primary').first().click()
    const option = page.locator('.toggle input')
    const total = page.locator('.sum strong')
    async function shot(name: string) {
      await checkLayout(page)
      await contrast(page)
      if (shots && [390,1440].includes(width)) {
        assert(!/SEED|PRIVATE|Users\\|https?:/i.test(await page.locator('body').innerText()))
        await page.screenshot({ path: join(shots,name + '-' + width + '.png'), fullPage:true })
      }
    }
    async function verify(kind: string) {
      const result = page.locator('.results:visible').first()
      async function save(name: string) {
        const [file] = await Promise.all([page.waitForEvent('download'), result.getByText(name,{exact:true}).click()])
        const data = readFileSync(await file.path(),'utf8')
        await file.delete()
        return data
      }
      await result.locator('.test summary').click()
      const raw = await save('Download editable input')
      const report = JSON.parse(await save('Download result JSON'))
      assert(!/OPTION|TEAPOT|GIFT|ITEM/.test(JSON.stringify(report)))
      const cwd = mkdtempSync(join(tmpdir(),'lab-'))
      try {
        writeFileSync(join(cwd,'case.json'),raw)
        const run = spawnSync(process.execPath,[resolve('scripts/check-' + kind + '.ts'),'case.json'],{cwd,encoding:'utf8'})
        assert.deepEqual(JSON.parse(run.stdout), (report.after ?? report.check).result)
        assert.equal(run.status, (report.after ?? report.check).result.outcome === 'suspected issue' ? 1 : 0)
      } finally { rmSync(cwd,{recursive:true}) }
    }
    async function checkBoth(exit: number, paired: boolean) {
      await click(paired ? 'Compare both checks' : 'Check both defaults')
      const intake = page.locator('.intake')
      await intake.locator('summary').click()
      const box = intake.locator('input[type=checkbox]')
      assert.equal(await box.count(),paired ? 1 : 0)
      if (paired) {
        assert(!await box.isChecked())
        await click('Check candidate')
        assert.match(await page.locator('.decision').innerText(),/Exit 2/)
        await box.check()
        assert.equal(await page.locator('.decision').count(),0)
      }
      await click('Check candidate')
      const result = page.locator('.decision')
      assert.match(await result.innerText(),new RegExp('Exit ' + exit))
      if (width === 390 && exit === 0) {
        const [download] = await Promise.all([page.waitForEvent('download'),click('Download HTML report')])
        const html = readFileSync(await download.path(),'utf8')
        assert.match(html,/Resolved within scope/)
        assert.doesNotMatch(html,/TEAPOT|SEED_PRIVATE|<script/i)
        await download.delete()
      }
      if (exit === 0) await shot('verified')
      else await checkLayout(page)
      if (width === 390) {
        const cwd = mkdtempSync(join(tmpdir(),'controls-'))
        try {
          for (const button of await intake.locator('details button').all()) {
            const [file] = await Promise.all([page.waitForEvent('download'),button.click()])
            await file.saveAs(join(cwd,file.suggestedFilename()))
          }
          const command = await intake.locator('code').innerText()
          const [node,script,...args] = command.split(' ')
          assert.equal(node,'node')
          assert.equal(script,'scripts/check-release.ts')
          const cli = spawnSync(process.execPath,[resolve(script),...args],{cwd,encoding:'utf8'})
          assert.equal(cli.status,exit)
          const [report] = await Promise.all([page.waitForEvent('download'),click('Download comparison JSON')])
          const data = JSON.parse(readFileSync(await report.path(),'utf8'))
          assert.deepEqual(JSON.parse(cli.stdout).rows,data.rows)
          assert.equal(data.rows[2].requested,false)
          assert.equal(data.paired,paired)
          if (paired && exit === 0) {
            const missing = args.map(arg => arg === 'after-extras.json' ? 'absent.json' : arg)
            const gap = spawnSync(process.execPath,[resolve(script),...missing],{cwd,encoding:'utf8'})
            assert.equal(gap.status,2)
            const partial = JSON.parse(gap.stdout)
            assert.equal(partial.exit,2)
            assert.deepEqual(partial.rows[0],data.rows[0])
            assert.equal(partial.rows[1].after.state,'Invalid input')
          }
        } finally { rmSync(cwd,{recursive:true}) }
      }
      await click('Reset')
      assert.equal(await result.count(),0)
      await page.goBack()
      await page.locator('.lab').waitFor()
      assert.equal(await page.locator('.lab > details').count(),0)
    }
    await page.goto(root)
    const link = page.locator('a[href$="#shop"]')
    await link.focus()
    await page.keyboard.press('Enter')
    await option.waitFor()
    await shot('product')
    await page.keyboard.press('Tab')
    await checkFocus(page)
    await page.keyboard.press('Tab')
    await checkFocus(page)
    await page.keyboard.press('Enter')
    await page.getByRole('heading',{name:'Cart',exact:true}).waitFor()
    assert(await page.locator('h1:focus').count())
    await shot('cart')
    await option.uncheck()
    await click('Back')
    assert.equal(await option.isChecked(),false)
    await next()
    await next()
    assert.match(await total.innerText(),/549/)
    await next()
    await click('Replay checkout')
    await next()
    await next()
    assert.match(await total.innerText(),/574/)
    await next()
    assert.match(await page.locator('.lab .sheet h2').first().innerText(),/549.*574/)
    for (const flags of [0,1,2,3]) {
      await click('Start over')
      await next()
      await next()
      assert.match(await total.innerText(),/574/)
      if (!flags) await shot('review')
      await next()
      if (!flags) {
        await shot('bill')
        await page.locator('.lab .screen details summary').nth(1).click()
        assert.match(await page.locator('.lab .screen details[open]').innerText(),/25.00/)
      }
      if (flags & 1) await option.first().check()
      if (flags & 2) await option.last().check()
      await click('Replay checkout')
      assert.equal(await option.isChecked(),!(flags & 2))
      assert.equal(await page.getByText(/Handling at review/).count(),flags & 1)
      await next()
      await next()
      assert.match(await total.innerText(),flags & 2 ? /549/ : /574/)
      await next()
      const summaries = await page.locator('.lab > details > summary').allInnerTexts()
      for (const i of [0,1]) assert(summaries[i].includes(flags & (1 << i) ? 'no match within scope' : 'suspected issue'))
      if (flags === 3) {
        await shot('comparison')
        await page.locator('.lab > details > summary').first().click()
        await verify('fees')
        await click('Back')
        await click('Back')
        await option.check()
        await next()
        assert.match(await total.innerText(),/574/)
        await next()
        await page.locator('.lab > details > summary').nth(1).click()
        await verify('extras')
      }
      await checkBoth(flags === 3 ? 0 : 1,true)
    }
    await click('Start over')
    await next()
    await next()
    await next()
    assert.equal(await page.locator('.change').count(),0)
    assert.equal(await page.locator('.lab > details').count(),2)
    await checkBoth(1,false)
    await page.locator('a[href="#guide"]').click()
    await click('Enter my observations')
    const pick = (name: string,index: number) => page.locator('select[name="' + name + '"]').selectOption({index})
    const fill = (name: string,value: string) => page.locator('input[name="' + name + '"]').fill(value)
    await shot('observations')
    await click('Use an example')
    await click('Enter my observations')
    assert.equal(await page.locator('select[name="Scope"]').inputValue(),'')
    await pick('Scope',2)
    await click('Check observations')
    assert.match(await page.getByRole('status').innerText(),/Unsupported/)
    await pick('Scope',1)
    for (const name of ['Product','Cart','Review']) {
      await fill(name+' item','500')
      await pick(name+' handling',name === 'Review' ? 2 : 1)
      await pick(name+' notice',1)
      if (name === 'Review') await fill(name+' handling amount','49')
      await fill(name+' total',name === 'Review' ? '549' : '500')
    }
    await click('Check observations')
    await verify('fees')
    await shot('completed-form')
    await fill('Review total','549.00')
    await click('Check observations')
    assert.match(await page.getByRole('status').innerText(),/suspected issue/)
    await fill('Review total','549.001')
    await click('Check observations')
    assert.equal(await page.locator('.results').count(),0)
    await fill('Review total','549')
    await pick('Product notice',3)
    assert.equal(await page.locator('.results').count(),0)
    await click('Check observations')
    assert.match(await page.getByRole('status').innerText(),/inconclusive/)
    await pick('Product notice',1)
    await fill('Cart total','500.01')
    await click('Check observations')
    assert.match(await page.getByRole('status').innerText(),/inconclusive/)
    await fill('Cart total','')
    await click('Check observations')
    assert.match(await page.getByRole('status').innerText(),/Cart total/)
    await click('Paid extra')
    await click('Enter my observations')
    await pick('Scope',1)
    for (const name of ['Untouched','Replay']) {
      await pick(name+' fresh',1)
      await pick(name+' initial',1)
      await pick(name+' actions',name === 'Replay' ? 2 : 1)
      for (const stage of name === 'Replay' ? ['Product','Cart','After removal','Review'] : ['Product','Cart','Review']) {
        const key = name+' '+stage
        const paid = stage === 'Cart' || key === 'Untouched Review'
        await fill(key+' item','500')
        await fill(key+' required','0')
        await pick(key+' extra',paid ? 2 : 1)
        if (paid) await fill(key+' extra amount','25')
        await fill(key+' total',paid ? '525' : '500')
      }
    }
    await click('Check observations')
    await verify('extras')
    await pick('Replay fresh',3)
    await click('Check observations')
    assert.match(await page.getByRole('status').innerText(),/inconclusive/)
    await pick('Replay fresh',1)
    await pick('Replay actions',4)
    await click('Check observations')
    assert.match(await page.getByRole('status').innerText(),/inconclusive/)
    assert.equal(await page.locator('.test').count(),0)
    assert.equal(await page.evaluate(() => sessionStorage.length),0)
    assert.equal(blocked,0)
    assert.deepEqual(await ctx.storageState({indexedDB:true}),{cookies:[],origins:[]})
    await ctx.close()
    console.log(width,'passed')
  }
} finally { await browser.close() }
