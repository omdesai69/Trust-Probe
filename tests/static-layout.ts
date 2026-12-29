import assert from 'node:assert/strict'
import type { Page } from 'playwright'

export async function contrast(page: Page) {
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

export async function checkFocus(page: Page) {
  const target = page.locator(':focus')
  assert(await target.evaluate(el => {
    const style = getComputedStyle(el)
    const box = el.getBoundingClientRect()
    return el.matches(':focus-visible') && style.outlineStyle === 'solid' &&
      parseFloat(style.outlineWidth) >= 2 && box.bottom > 0 && box.top < innerHeight
  }))
}

export async function checkTree(page: Page) {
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

export async function checkLayout(page: Page) {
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
