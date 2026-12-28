import assert from 'node:assert/strict'
import { get } from 'node:http'
import { readFileSync } from 'node:fs'
import { once } from 'node:events'
import { pathToFileURL } from 'node:url'
import { chromium, type Page } from 'playwright'

const { server } = await import(pathToFileURL('release/demo.mjs').href)
server.listen(0, '127.0.0.1')
await once(server, 'listening')
const base = 'http://127.0.0.1:' + server.address().port + '/Trust-Probe/'

const manifest: string[] = JSON.parse(readFileSync('release/files.json', 'utf8'))
const prefix = new URL(base).pathname

async function request(path: string) {
  const result = get({ host: '127.0.0.1', port: server.address().port, path })
  const [response] = await once(result, 'response')
  const chunks = []
  for await (const chunk of response) chunks.push(chunk)
  return { status: response.statusCode, type: response.headers['content-type'], bytes: Buffer.concat(chunks) }
}

async function routes() {
  for (const file of ['', ...manifest]) {
    const plain = await request(prefix + file)
    assert.equal(plain.status, 200)
    assert.deepEqual(plain.bytes, readFileSync('release' + prefix + (file || 'index.html')))
    assert.deepEqual(await request(prefix + file + '?utm_source=chatgpt.com'), plain)
    assert.deepEqual(await request(prefix + file + '?a=1&b=%2F?x'), plain)
  }
  for (const path of ['/', prefix.slice(0, -1), prefix + 'missing.html', prefix + 'files.json',
    prefix + 'demo.mjs', prefix + 'assets/', prefix + './index.html', prefix + '%69ndex.html',
    prefix + 'index.html/', prefix + 'data.json']) {
    const denied = await request(path + '?utm_source=chatgpt.com')
    assert.equal(denied.status, 404)
    assert.equal(denied.bytes.length, 0)
  }
  console.log('Exact path and query checks passed for', manifest.length, 'files and the dashboard root')
}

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

async function checkFocus(page: Page) {
  const target = page.locator(':focus')
  assert(await target.evaluate(el => {
    const style = getComputedStyle(el)
    const box = el.getBoundingClientRect()
    return el.matches(':focus-visible') && style.outlineStyle === 'solid' &&
      parseFloat(style.outlineWidth) >= 2 && box.bottom > 0 && box.top < innerHeight
  }))
}

async function checkTree(page: Page) {
  const session = await page.context().newCDPSession(page)
  try {
    const { nodes } = await session.send('Accessibility.getFullAXTree')
    assert(nodes.some(n => n.role?.value === 'main'))
    assert(nodes.some(n => n.role?.value === 'heading' && n.name?.value?.trim()))
    assert(nodes.some(n => n.role?.value === 'link' && n.name?.value?.trim()))
    const disclosures = nodes.filter(node => node.role?.value === 'DisclosureTriangle')
    const labels = await page.locator('summary').allTextContents()
    assert.equal(new Set(labels).size, labels.length)
    for (const label of labels) {
      const node = disclosures.find(item => item.name?.value === label.trim())
      assert(node, 'Missing disclosure in Chromium accessibility tree: ' + label)
      assert(node.properties?.some(p => p.name === 'expanded' && p.value.value === true))
    }
  } finally {
    await session.detach()
  }
}

async function checkLayout(page: Page) {
  const issues = await page.evaluate(() => {
    const root = document.documentElement
    const problems: string[] = []
    if (!root.lang || !document.title) problems.push('missing language or title')
    if (root.scrollWidth > innerWidth) problems.push('viewport overflow ' + innerWidth)
    for (const el of document.querySelectorAll('th,td,pre,summary,p,li,h1,h2,h3,code,span,a')) {
      // The clipped heading remains available in the accessibility tree.
      if (el.closest('.sr-only') || !el.checkVisibility()) continue
      const style = getComputedStyle(el)
      if (parseFloat(style.fontSize) < 12 || el.scrollWidth > el.clientWidth + 1) {
        problems.push([el.tagName, style.fontSize, el.scrollWidth, el.clientWidth].join(' '))
      }
    }
    return problems
  })
  assert.deepEqual(issues, [])
}

async function replayCheckout(page: Page) {
  const stores = JSON.parse(readFileSync('src/data/recorded.json', 'utf8')).stores
  const buttons = page.getByRole('group', { name: 'Checkout stage' }).locator('button')
  const totals = page.locator('.receipt .total dd')
  const money = (n: number) => new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' }).format(n / 100)
  const remove = page.getByRole('button', { name: 'Remove protection' })
  const restore = page.getByRole('button', { name: 'Restore original' })
  async function verify(stage: number, replay = false) {
    assert.equal(await buttons.nth(stage).getAttribute('aria-pressed'), 'true')
    for (const [index, store] of stores.entries()) {
      const path = replay && index === 1 ? store.checkout[1] : store.checkout[0]
      const view = path.views[replay && index === 1 ? stage + 1 : stage]
      assert.equal(await totals.nth(index).innerText(), money(view.amount))
      const receipt = page.locator('.receipt').nth(index)
      for (const line of view.lines) assert.equal(await receipt.locator('.' + line.id + ' dd').innerText(), money(line.amount))
      assert.equal(await receipt.locator('.handling dd').innerText(), stage === 2 ? money(view.lines.find((l: any) => l.id === 'handling').amount) : '—')
    }
    const notices = await page.locator('.notice').allTextContents()
    assert(notices[0].includes(stage === 2 ? 'product' : money(stores[0].checkout[0].views[0].notices[0].amount)))
    assert(notices[1].includes(stage === 2 ? 'review' : 'No fee'))
    await checkLayout(page)
  }
  await verify(2)
  await page.emulateMedia({ reducedMotion: 'reduce' })
  assert(await buttons.first().evaluate(button => getComputedStyle(button).transitionDuration === '0s'))
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.keyboard.press('Tab')
  await checkFocus(page)
  for (const id of ['compare', 'evidence', 'developers']) {
    await page.keyboard.press('Tab')
    await checkFocus(page)
    assert.equal(await page.locator(':focus').getAttribute('href'), '#' + id)
  }
  for (const id of ['developers', 'evidence', 'compare']) {
    await page.locator('nav a[href="#' + id + '"]').last().focus()
    await page.keyboard.press('Enter')
    await page.waitForURL(url => url.hash === '#' + id)
    assert(await page.locator('#' + id).evaluate(el => el === document.activeElement))
  }
  await page.keyboard.press('Tab')
  await checkFocus(page)
  await page.keyboard.press('Enter')
  await page.waitForURL(url => url.hash === '#evidence')
  assert(await page.locator('#evidence').evaluate(el => document.activeElement === el))
  await page.locator('nav a[href="#compare"]').last().focus()
  await page.keyboard.press('Enter')
  await page.keyboard.press('Tab')
  assert.equal(await page.locator(':focus').getAttribute('class'), 'story')
  await page.keyboard.press('Tab')
  await checkFocus(page)
  await page.keyboard.press('Enter')
  await verify(0)
  assert.equal(await remove.count(), 0)
  for (const n of [1, 2]) {
    await page.keyboard.press('Tab')
    await checkFocus(page)
    await page.keyboard.press('Space')
    await verify(n)
  }
  await page.keyboard.press('Tab')
  await checkFocus(page)
  await page.keyboard.press('Enter')
  await verify(2, true)
  assert.equal(await page.locator('h1').innerText(), 'Same lamp. Same total.')
  assert.equal(await totals.first().innerText(), await totals.last().innerText())
  assert(await restore.evaluate(el => document.activeElement === el))
  await buttons.nth(1).click()
  await verify(1, true)
  await restore.click()
  await verify(1)
  assert.equal(await page.locator('h1').innerText(), 'Same lamp. Why does one cost more?')
  await buttons.nth(2).click()
  await verify(2)
  await remove.click()
  await verify(2, true)
  await buttons.first().click()
  await verify(0)
  await buttons.last().click()
  await verify(2)
  assert.equal(await remove.count(), 1)
  for (const link of await page.locator('tbody a').all()) {
    await link.focus()
    await page.keyboard.press('Enter')
    const id = (await link.getAttribute('href'))!
    await page.waitForURL(url => url.hash === id)
    assert(await page.locator(id).evaluate(el => el === document.activeElement && el.parentElement?.hasAttribute('open')))
    await page.keyboard.press('Space')
    assert(await page.locator(id).evaluate(el => el === document.activeElement && !el.parentElement?.hasAttribute('open')))
  }
  await page.locator('tbody a').last().focus()
  await page.keyboard.press('Tab')
  await checkFocus(page)
  assert.equal(await page.locator(':focus').getAttribute('href'), '#fix')
}

async function dashboard(page: Page) {
  const columns = page.getByRole('columnheader')
  assert.equal(await columns.count(), 3)
  const rows = await page.locator('tbody th .sr-only').allTextContents()
  assert.equal(rows.length, 3)
  for (const text of await page.getByRole('rowheader').allInnerTexts()) assert(text.includes('?'))
  const totals = page.getByRole('region', { name: 'Recorded checkout totals' }).locator('article')
  const expected = JSON.parse(readFileSync('src/data/recorded.json', 'utf8'))
  for (const [index, store] of expected.stores.entries()) {
    const card = totals.nth(index)
    assert((await columns.nth(index + 1).innerText()).includes(store.id))
    assert((await card.innerText()).includes(store.provenance.digest))
    const stages = store.checkout[0].views
    assert.equal(stages.length, 3)
    const amounts = await card.locator('ol li').allTextContents()
    const money = (paise: number) => '\u20B9' + (paise / 100).toLocaleString('en-IN', {
      minimumFractionDigits: 2, maximumFractionDigits: 2,
    })
    assert.equal(amounts.length, stages.length)
    stages.forEach((stage: { amount: number }, n: number) => assert(amounts[n].includes(money(stage.amount))))
    for (const [n, key] of ['pricing', 'basket', 'consent'].entries()) {
      const check = store.checks[key]
      const summary = page.locator('summary').nth(index * 3 + n)
      assert.equal(await summary.getAttribute('id'), store.id + '-' + key + '-summary')
      const label = (await summary.innerText()).trim().toLowerCase()
      assert(label.includes(store.id.toLowerCase()) && label.includes(rows[n].toLowerCase()) && label.endsWith(check.outcome))
      const cell = page.locator('tbody tr').nth(n).locator('td').nth(index)
      assert.equal((await cell.innerText()).trim().toLowerCase(), check.outcome)
      const detail = await summary.locator('..').innerText()
      for (const step of [...store.steps, ...store.limits]) assert(detail.includes(step))
      for (const fact of check.facts ?? []) {
        assert(detail.includes(fact.journey + ', ' + fact.phase + ': ' + fact.signal))
      }
      for (const finding of check.findings) {
        if (typeof finding === 'string') assert(detail.includes(finding))
        else assert(detail.includes(finding.id) && detail.includes(money(finding.amount)))
      }
      for (const comparison of check.comparisons ?? []) {
        assert.equal(comparison.delta, comparison.optional + comparison.explained + comparison.residual)
        for (const amount of [comparison.delta, comparison.optional, comparison.explained, comparison.residual]) {
          assert(detail.includes(money(amount)))
        }
        for (const region of comparison.regions) assert(detail.includes(region))
      }
    }
  }
}

async function tryFix(page: Page) {
  const fix = page.locator('#fix')
  const original = await page.locator('.papers').innerText()
  const verdicts = await page.locator('tbody').innerText()
  await page.locator('.exampleLink').focus()
  await page.keyboard.press('Enter')
  assert(await fix.evaluate(el => el === document.activeElement))
  const choices = fix.locator('.steps button')
  const actions = fix.locator('.fixActions button')
  const result = fix.locator('.exampleResult')
  for (const [index, before, after] of [
    [0, '₹12.50', 'product page'],
    [1, '₹475.00', '₹450.00'],
    [2, '120 ms after Reject', 'No metrics request'],
  ] as const) {
    if (index) await choices.first().focus()
    if (index === 0) await page.keyboard.press('Tab')
    for (let n = 0; n < index; n++) await page.keyboard.press('Tab')
    await checkFocus(page)
    assert(await choices.nth(index).evaluate(el => el === document.activeElement))
    await page.keyboard.press('Space')
    assert.equal(await choices.nth(index).getAttribute('aria-pressed'), 'true')
    const text = await result.innerText()
    assert(text.includes(before) && text.includes('Suspected issue'))
    for (let n = index; n < 4; n++) await page.keyboard.press('Tab')
    await checkFocus(page)
    await page.keyboard.press('Enter')
    assert.equal(await actions.nth(1).getAttribute('aria-pressed'), 'true')
    assert((await result.innerText()).includes(after))
    assert((await result.innerText()).includes('No match within scope'))
    await checkLayout(page)
    await contrast(page)
    await page.keyboard.press('Shift+Tab')
    await page.keyboard.press('Space')
    assert.equal(await result.innerText(), text)
    await page.keyboard.press('Tab')
    await page.keyboard.press('Enter')
    const target = await fix.locator('a').getAttribute('href')
    assert.equal(target, '#local-' + ['fees', 'extras', 'consent'][index])
    await page.keyboard.press('Tab')
    await page.keyboard.press('Tab')
    await checkFocus(page)
    await page.keyboard.press('Enter')
    assert(await page.locator(target!).evaluate(el => el === document.activeElement))
  }
  await choices.last().click()
  await actions.nth(1).click()
  await actions.last().focus()
  await page.keyboard.press('Enter')
  assert.equal(await choices.first().getAttribute('aria-pressed'), 'true')
  assert.equal(await actions.first().getAttribute('aria-pressed'), 'true')
  assert.equal(await page.locator('.papers').innerText(), original)
  assert.equal(await page.locator('tbody').innerText(), verdicts)
  await page.locator('nav a[href="#developers"]').focus()
  await page.keyboard.press('Enter')
  await page.waitForURL(url => url.hash === '#developers')
}

async function expand(page: Page, count: number) {
  const summaries = page.locator('summary')
  assert.equal(await summaries.count(), count)
  for (const summary of await summaries.all()) {
    await page.keyboard.press('Tab')
    assert(await summary.evaluate(el => el === document.activeElement &&
      getComputedStyle(el).outlineStyle === 'solid' && !!el.textContent?.trim()))
    await checkFocus(page)
    await page.keyboard.press('Enter')
    assert(await summary.evaluate(el => el.parentElement?.hasAttribute('open')))
  }
  await contrast(page)
  await checkLayout(page)
  await checkTree(page)
  for (const summary of (await summaries.all()).reverse()) {
    await page.keyboard.press('Space')
    assert(await summary.evaluate(el => el === document.activeElement && !el.parentElement?.hasAttribute('open')))
    await page.keyboard.press('Enter')
    assert(await summary.evaluate(el => el === document.activeElement && el.parentElement?.hasAttribute('open')))
    if (!(await summaries.first().evaluate(el => el === document.activeElement))) {
      await page.keyboard.press('Shift+Tab')
    }
  }
  for (let i = 1; i < count; i++) await page.keyboard.press('Tab')
  assert(await summaries.last().evaluate(el => el === document.activeElement))
}

try {
  await routes()
  if (process.argv.includes('--routes-only')) {
    server.close()
    await once(server, 'close')
    process.exit(0)
  }
  const browser = await chromium.launch()
  try {
    for (const width of [1440, 1366, 1024, 768, 720, 390, 320]) {
      console.log('Testing CSS width', width)
      // 720 CSS pixels at 2x exercises 1440 × 900 reflow at effective 200% zoom.
      const context = await browser.newContext({
        viewport: { width, height: width === 720 ? 450 : width === 1366 ? 768 : 900 },
        deviceScaleFactor: width === 720 ? 2 : 1,
        serviceWorkers: 'block',
      })
      const blocked: string[] = []
      context.on('request', req => {
        if (req.resourceType() === 'document' || req.resourceType() === 'stylesheet' || req.resourceType() === 'script') return
        blocked.push(req.resourceType())
      })
      const reports = ['FairKart', 'ShadyKart'].map(id => ({
        id, url: pathToFileURL('release/Trust-Probe/' + id + '.html').href,
      }))
      await context.route('**/*', route => {
        const url = route.request().url()
        if ((url.startsWith(base) && ['', ...manifest].includes(new URL(url).pathname.slice(prefix.length))) || reports.some(report => report.url === url)) return route.continue()
        blocked.push(new URL(url).protocol)
        return route.abort()
      })
      const page = await context.newPage()
      await page.goto(base + '?utm_source=chatgpt.com')
      await page.getByRole('heading', { level: 1, name: /same lamp/i }).waitFor()
      assert.equal(await page.getByRole('rowheader').count(), 3)
      assert.equal(await page.locator('table caption').count(), 1)
      await checkLayout(page)
      await replayCheckout(page)
      await expand(page, 6)
      await dashboard(page)
      await tryFix(page)
      for (const store of ['FairKart', 'ShadyKart']) {
        assert.equal(await page.getByText(new RegExp('^' + store + ' · ')).and(page.locator('summary')).count(), 3)
      }
      assert.equal(await page.getByText('Reproduction steps', { exact: true }).count(), 6)
      await page.keyboard.press('Tab')
      await checkFocus(page)
      await page.keyboard.press('Enter')
      await page.waitForURL(base + 'instructions.html')
      assert.equal(await page.locator('h1').count(), 1)
      await checkLayout(page)
      await contrast(page)
      await page.keyboard.press('Tab')
      await checkFocus(page)
      await page.keyboard.press('Enter')
      await page.waitForURL(base)
      await page.getByRole('table').waitFor()
      for (const guide of ['fees', 'extras', 'consent']) {
        const fragment = '#' + guide + '.md'
        await page.locator('a[href="./instructions.html' + fragment + '"]').click()
        await page.waitForURL(base + 'instructions.html' + fragment)
        assert.equal(await page.locator(':target').count(), 1)
        await page.locator('a[href="./"]').click()
        await page.waitForURL(base)
        await page.getByRole('table').waitFor()
      }
      await context.setOffline(true)
      for (const { id, url } of reports) {
        await page.goto(url)
        assert.equal(await page.locator('h1').innerText(), id)
        await page.keyboard.press('Tab')
        await checkFocus(page)
        assert.equal(await page.locator(':focus').getAttribute('href'), '#replay')
        await expand(page, 2)
        const json = JSON.parse(readFileSync('reports/' + id + '.json', 'utf8'))
        assert.deepEqual(JSON.parse(await page.locator('#evidence').innerText()), json)
        const views = json.checkout.flatMap((path: { views: unknown[] }) => path.views)
        const rows = page.locator('tbody tr')
        assert.equal(await rows.count(), views.length)
        for (const [index, view] of views.entries()) {
          const row = rows.nth(index)
          assert((await row.locator('th').innerText()).startsWith(view.stage))
          assert.equal(await row.locator('td').last().innerText(), '\u20B9' + (view.amount / 100).toFixed(2))
        }
        for (const command of json.replay) assert((await page.locator('#replay + pre').innerText()).includes(command))
        for (const check of Object.values<{ outcome: string }>(json.checks)) {
          assert((await page.locator('h2').allInnerTexts()).some(title => title.endsWith(check.outcome)))
        }
        for (let i = 0; i < 2; i++) await page.keyboard.press('Shift+Tab')
        await page.keyboard.press('Enter')
        await page.waitForURL(url + '#replay')
        assert(await page.locator('#replay').evaluate(el => el === document.activeElement))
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
