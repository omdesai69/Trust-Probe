import { verifyObserved } from './observed-release.ts'
import assert from 'node:assert/strict'
import { rmSync } from 'node:fs'
import { isolate, withBrowser } from '../src/host.ts'
import { separate } from './extra-consumer.ts'
import { checkExtras } from '../extras.ts'

// Each fixture receives only its initial switch state. Labels stay in this test.
isolate()
await withBrowser(async browser => {
  const { root, collect, screens } = await separate()
  try {
    for (const [shop, fee, withFee, withoutFee] of [
      ['print', 2500, 49000, 46500], ['trail', 4175, 84200, 80025]
    ] as const) {
      for (const [checked, expected] of [[true, 'suspected issue'], [false, 'no match within scope']] as const) {
        let opened = 0
        let blocked = false
        const input = await collect(async () => {
          const context = await browser.newContext({ offline: true, serviceWorkers: 'block' })
          try {
            await context.route('**/*', route => { blocked = true; return route.abort() })
            const page = await context.newPage()
            await page.setContent('<main></main>')
            await page.locator('main').evaluate((main, { checkout, first }) => {
              function render(key: string) {
                const { text, buttons } = checkout[key]
                main.replaceChildren()
                for (const [selector, value] of Object.entries(text)) {
                  const field = document.createElement(selector.startsWith('#') ? 'p' : selector)
                  if (selector.startsWith('#')) field.id = selector.slice(1)
                  field.textContent = value
                  main.append(field)
                }
                for (const [selector, [label, next]] of Object.entries(buttons)) {
                  const button = document.createElement('button')
                  button.type = 'button'
                  if (selector.startsWith('#')) button.id = selector.slice(1)
                  else button.className = selector.slice(1)
                  button.textContent = label
                  button.onclick = () => render(next)
                  main.append(button)
                }
              }
              render(first)
            }, { checkout: screens(shop), first: checked ? 'startOn' : 'startOff' })
            opened++
            return { page, close: () => context.close() }
          } catch {
            await context.close()
            throw Error('Synthetic checkout setup failed')
          }
        }, shop, true)
        assert.equal(blocked, false)
        assert.equal(opened, 2)
        assert.equal(browser.contexts().length, 0)
        assert.equal(input.untouched?.review?.total, checked ? withFee : withoutFee)
        assert.equal(input.replay?.review?.total, checked ? withoutFee : withFee)
        assert.deepEqual(input.replay?.actions, checked ? ['add', 'remove', 'review'] : ['select', 'add', 'review'])
        const result = checkExtras(input)
        verifyObserved('extras', input, result.outcome)
        assert.equal(result.outcome, expected)
        assert('differences' in result)
        assert.deepEqual(result.differences, { cart: fee, review: fee })
        assert.equal(result.attributed, checked ? fee : 0)
        console.log(shop, checked ? 'default' : 'opt-in', result.outcome,
          result.differences.cart, result.differences.review, result.attributed)
      }
    }
  } finally {
    rmSync(root, { recursive: true })
  }
})
