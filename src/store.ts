import type { Store } from './scenario.ts'

export type Variant = 'early' | 'decision' | 'retained' | 'broken' | 'unsettled' |
  'redirect' | 'submit' | 'external' | 'frame' | 'timeout' | 'late' | 'writes' | 'silent'

type Behavior = {
  essentialAfterReject?: boolean, before?: boolean, retain?: boolean, accept?: boolean, reject?: boolean,
  during?: boolean, settle?: boolean, writes?: boolean, delay?: boolean,
  fault?: 'submit' | 'external' | 'timeout'
}

const registry: Record<Store | Variant, Behavior> = {
  FairKart: { accept: true },
  ShadyKart: { accept: true, reject: true },
  early: { before: true, accept: true },
  decision: { during: true, accept: true },
  retained: { retain: true, accept: true },
  broken: {},
  unsettled: { settle: false },
  redirect: {}, frame: {}, submit: { fault: 'submit' },
  external: { fault: 'external' }, timeout: { fault: 'timeout' },
  late: { before: true, delay: true, accept: true },
  writes: { accept: true, reject: true, writes: true },
  silent: { accept: true, essentialAfterReject: true }
}

// Only this reviewed template can execute. No scenario strings become markup.
function storefront(config: Behavior) {
  const status = document.querySelector('output')!
  const buttons = document.querySelectorAll('button')
  const measure = () => fetch('/metrics')
  function write() {
    document.cookie = 'tp_measure=SEED_PRIVATE; Path=/; SameSite=Strict'
    localStorage.setItem('tp_measure', 'SEED_PRIVATE')
  }
  void fetch('/health')
  if (config.before) void measure()
  if (config.retain) write()
  if (config.fault === 'submit') void fetch('/submit', { method: 'POST' })
  if (config.fault === 'external') void fetch('http://127.0.0.1:38128/blocked?SEED_PRIVATE')
  if (config.fault === 'timeout') return
  for (const button of buttons) {
    button.onclick = () => {
      for (const control of buttons) control.disabled = true
      const accept = button.id === 'accept'
      if (!accept && config.during) write()
      if (!accept && config.settle === false) return
      setTimeout(() => {
        status.textContent = accept ? 'accepted' : 'rejected'
        setTimeout(() => {
          if (accept && config.accept) {
            void measure()
            if (!config.retain) write()
          }
          if (!accept && config.essentialAfterReject) void fetch('/health')
          if (!accept && config.reject) {
            void measure()
            if (config.writes) write()
          }
        }, 60)
      }, 80)
    }
  }
  status.textContent = 'ready'
}

export function fixture(binding: Store | Variant) {
  if (!Object.hasOwn(registry, binding)) throw Error('Unknown fixture')
  const config = registry[binding]
  return {
    status: binding === 'redirect' ? 302 : 200,
    delay: !!config.delay,
    html: `<!doctype html><html lang="en"><meta charset="utf-8">
      <title>Consent preferences</title><h1>Lamp</h1>
      <button id="accept" type="button">Accept all</button>
      ${binding === 'frame' ? '<iframe title="Reject" srcdoc="&lt;button&gt;Reject all&lt;/button&gt;"></iframe>' :
        '<button id="reject" type="button">Reject all</button>'}
      <output>pending</output>
      <script>(${storefront.toString()})(${JSON.stringify(config)})</script></html>`
  }
}
