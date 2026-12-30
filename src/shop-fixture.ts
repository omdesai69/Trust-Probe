import { storefront, settingsFor, type Case } from '../examples/shop/shop.ts'
import { pottery } from '../examples/fees/pottery.ts'
export type { Case } from '../examples/shop/shop.ts'

type App = ReturnType<typeof storefront>

// These callbacks run in the reviewed document. Only fixed functions and
// booleans cross into its script. The application owns all state transitions.
function mug(app: App, render: typeof pottery) {
  const screens = app.mug(render)
  const main = document.querySelector('main')!
  let stage = 0
  function display() {
    main.innerHTML = screens[stage]
    const region = main.querySelector('aside')!
    if (!region.textContent) region.textContent = '—'
  }
  display()
  main.onclick = event => {
    if (event.target instanceof HTMLButtonElement && stage < 2) {
      stage++
      display()
    }
  }
}

function cup(app: App) {
  const model = app.cup()
  const main = document.querySelector('main')!
  function show(stage: 'Product' | 'Cart' | 'Review') {
    const heading = document.createElement('h1')
    heading.textContent = stage
    main.replaceChildren(heading)
    const fields = model.receipt(stage !== 'Product')
    for (const [key, text] of Object.entries(fields)) {
      const line = document.createElement('p')
      line.id = key
      line.textContent = text
      main.append(line)
    }
    if (stage === 'Review') return
    const label = document.createElement('label')
    const option = document.createElement('input')
    option.type = 'checkbox'
    option.checked = model.checked()
    option.onchange = () => { model.toggle(); show(stage) }
    label.append(option, 'Ribbon ₹20.00')
    const button = document.createElement('button')
    button.type = 'button'
    button.textContent = stage === 'Product' ? 'Add' : 'Review'
    button.onclick = () => show(stage === 'Product' ? 'Cart' : 'Review')
    main.append(label, button)
  }
  show('Product')
}

function panel(app: App) {
  const marker = document.querySelector('output')!
  const controls = document.querySelectorAll('button')
  void fetch('/health')
  for (const control of controls) {
    control.onclick = () => {
      for (const button of controls) button.disabled = true
      const choice = control.id === 'accept' ? 'Allow' : 'Decline'
      marker.textContent = control.id + 'ed'
      setTimeout(() => {
        if (app.measure(choice)) void fetch('/metrics')
        if (choice === 'Allow') {
          document.cookie = 'tp_measure=1; Path=/; SameSite=Strict'
          localStorage.setItem('tp_measure', '1')
        }
      }, 120)
    }
  }
  marker.textContent = 'ready'
}

export function shopDocument(revision: Case, screen: 'panel' | 'mug' | 'cup') {
  const settings = settingsFor(revision)
  if (!Object.values(settings).every(value => typeof value === 'boolean')) throw Error('Invalid shop')
  const options = { upfront: settings.upfront, ribbon: settings.ribbon,
    countAllows: settings.countAllows, countDeclines: settings.countDeclines }
  const templates = { panel, mug, cup }
  if (!Object.hasOwn(templates,screen)) throw Error('Unknown screen')
  const controls = screen === 'panel' ?
    '<button type="button" id="accept">Allow</button><button type="button" id="reject">Decline</button><output>pending</output>' : ''
  return { status: 200, delay: false, html: `<!doctype html><html lang="en"><meta charset="utf-8">
    <title>Studio shop</title><main>${controls}</main>
    <script>(${templates[screen].toString()})((${storefront.toString()})(${JSON.stringify(options)}),${pottery.toString()})</script></html>` }
}
