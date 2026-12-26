import { windowsMs } from './scenario.ts'
import type { Journey } from './scenario.ts'

export type Sample = { at: number, until: number, cookie: boolean, storage: boolean }
export type Start = { signal: 'metrics' | 'health', at: number, end: number }
export type Trace = {
  journey: Journey, ready: number, click: number | null, ack: number | null,
  samples: Sample[], starts: Start[], gap: boolean
}

// Installed before navigation. The reviewed store has synchronous storage writes,
// no expiry, no other writers and no server-set cookies. Bracket each write so
// a late timer alone can never stand in for a terminal sample.
export function arm() {
  const samples: Sample[] = []
  const now = () => performance.now()
  function sample() {
    const at = now()
    const cookie = document.cookie.split('; ').some(pair => pair.startsWith('tp_measure='))
    const storage = localStorage.getItem('tp_measure') !== null
    samples.push({ at, until: now(), cookie, storage })
  }
  sample()
  const cookie = Object.getOwnPropertyDescriptor(Document.prototype, 'cookie')!
  Object.defineProperty(document, 'cookie', {
    get: cookie.get,
    set(value) {
      sample()
      cookie.set!.call(document, value)
      sample()
    }
  })
  const set = Storage.prototype.setItem
  Storage.prototype.setItem = function (key, value) {
    sample()
    set.call(this, key, value)
    sample()
  }
  Object.assign(window, { probe: { samples, sample } })
}

export async function observe({ journey, budget }: { journey: Journey, budget: typeof windowsMs }): Promise<Trace> {
  const { samples, sample } = (window as unknown as {
    probe: { samples: Sample[], sample: () => void }
  }).probe
  const now = () => performance.now()
  const { before, ackLimit, after, stageLimit } = budget
  const deadline = before + ackLimit
  const horizon = deadline + after
  const marker = document.querySelector('output')!
  const controls = document.querySelectorAll('button')
  const available = () => marker.innerText === 'ready' && marker.checkVisibility() &&
    controls.length === 2 && [...controls].every(b => !b.disabled && b.checkVisibility())
  const ready = now()
  let gap = ready >= Math.min(before, stageLimit) || !available()
  let click = null
  let ack = null
  const wait = async (limit: number) => {
    while (now() < limit) await new Promise(resolve => setTimeout(resolve, limit - now()))
    sample()
  }
  if (!gap) {
    await wait(before)
    if (journey === 'idle') {
      await wait(deadline)
      await wait(horizon)
      gap = !available()
    } else {
      const button = document.getElementById(journey)
      if (!(button instanceof HTMLButtonElement) || button.type !== 'button' ||
          button.form || !available() || now() >= deadline) throw Error('Action unavailable')
      button.addEventListener('click', () => {
        click = now()
        sample()
      }, { capture: true, once: true })
      button.click()
      const limit = Math.min(deadline, now() + stageLimit)
      while (now() < limit) {
        if (marker.innerText === journey + 'ed' && marker.checkVisibility() &&
            [...controls].every(button => button.disabled)) {
          ack = now()
          sample()
          break
        }
        await new Promise(resolve => setTimeout(resolve, 10))
      }
      if (ack === null || ack >= limit) gap = true
      else await wait(ack + after)
    }
  }
  // Let resource timing settle without scoring trailing events.
  await new Promise(resolve => setTimeout(resolve, 100))
  const starts = performance.getEntriesByType('resource').map(entry => {
    const path = new URL(entry.name)
    if (path.origin !== location.origin || !['/health', '/metrics'].includes(path.pathname) ||
        path.search || path.hash) throw Error('Unknown resource')
    return {
      signal: path.pathname === '/health' ? 'health' as const : 'metrics' as const,
      at: entry.startTime, end: (entry as PerformanceResourceTiming).responseEnd
    }
  })
  return { journey, ready, click, ack, samples, starts, gap }
}
