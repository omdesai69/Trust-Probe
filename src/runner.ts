import { setTimeout as delay } from 'node:timers/promises'
import type { Browser, Route, Page } from 'playwright'
import { origin, windowsMs } from './scenario.ts'
import type { Journey } from './scenario.ts'
import { arm, observe } from './observe.ts'
import { shopDocument, type Case } from './shop-fixture.ts'
import { fixture } from './store.ts'
import { checkoutDocument } from '../experiments/fixtures/checkout.cjs'
import type { Variant } from './store.ts'
import type { Store } from './scenario.ts'

export class FrameBlocked extends Error {}

export function permitted(url: string, method: string, navigation: boolean, loaded: boolean) {
  if (method !== 'GET') return false
  if (!loaded) return navigation && url === origin + '/'
  return !navigation && (url === origin + '/health' || url === origin + '/metrics')
}

export async function capture(browser: Browser, binding: Store | Variant, journey: Journey) {
  return consentTrace(browser, fixture(binding), journey)
}

function consentTrace(browser: Browser, instance: ReturnType<typeof fixture>, journey: Journey) {
  return containedPage(browser, instance, false, async (page, counts) => {
    const trace = await page.evaluate(observe, { journey, budget: windowsMs })
    if (trace.samples[0].cookie || trace.samples[0].storage) throw Error('Coverage lost')
    for (const signal of ['health', 'metrics'] as const) {
      const entries = trace.starts.filter(entry => entry.signal === signal)
      if (entries.length !== counts[signal] || entries.some(entry => entry.end < entry.at)) {
        throw Error('Unpaired start')
      }
    }
    return trace
  })
}

export function checkoutPage<T>(browser: Browser, name: string, inspect: (page: Page) => Promise<T>) {
  const instance = { html: checkoutDocument(name), status: 200, delay: false }
  return containedPage(browser, instance, true, inspect)
}

// This separate binding cannot be selected by a recorded-store scenario.
export function shopCheckout<T>(browser: Browser, revision: Case, screen: 'mug' | 'cup',
    inspect: (page: Page) => Promise<T>) {
  if (screen !== 'mug' && screen !== 'cup') throw Error('Unknown checkout')
  return containedPage(browser, shopDocument(revision, screen), true, inspect)
}

export function shopConsent(browser: Browser, revision: Case, journey: Journey) {
  return consentTrace(browser, shopDocument(revision, 'panel'), journey)
}

async function containedPage<T>(browser: Browser, instance: ReturnType<typeof fixture>, checkoutOnly: boolean,
    inspect: (page: Page, counts: { health: number, metrics: number }) => Promise<T>) {
  const context = await browser.newContext({
    serviceWorkers: 'block', acceptDownloads: false, locale: 'en-IN', timezoneId: 'UTC',
    viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1
  })
  const stop = Promise.withResolvers<never>()
  let live = true
  let loaded = false
  let navigated = false
  const counts = { health: 0, metrics: 0 }
  const pending = new Set<Promise<void>>()
  const cancellation = new AbortController()
  function revoke() {
    live = false
    cancellation.abort()
    stop.reject(Error('Journey blocked'))
  }
  const timeout = setTimeout(revoke, windowsMs.before + windowsMs.ackLimit +
    windowsMs.after + windowsMs.stageLimit)
  async function collect() {
    context.setDefaultTimeout(windowsMs.stageLimit)
    const page = await context.newPage()
    const valid = () => live && !page.isClosed() && browser.isConnected() &&
      context.pages().length === 1 && context.pages()[0] === page
    context.on('page', revoke)
    page.on('pageerror', revoke)
    page.on('crash', revoke)
    page.on('download', revoke)
    page.on('frameattached', () => {
      stop.reject(new FrameBlocked('Frame blocked'))
      revoke()
    })
    page.on('worker', revoke)
    page.on('framenavigated', frame => {
      if (navigated || frame !== page.mainFrame() || frame.url() !== origin + '/') revoke()
      navigated = true
    })
    await context.routeWebSocket('**/*', socket => {
      revoke()
      void socket.close().catch(() => {})
    })

    async function dispatch(route: Route) {
      const request = route.request()
      const url = request.url()
      try {
        if (!valid() || request.frame() !== page.mainFrame() || request.redirectedFrom() ||
            (loaded && checkoutOnly) ||
            !permitted(url, request.method(), request.isNavigationRequest(), loaded)) {
          throw Error('Blocked tuple')
        }
        if (!loaded) {
          loaded = true
          if (instance.status !== 200) throw Error('Blocked response')
          const connections = checkoutOnly ? "'none'" : "'self' http://127.0.0.1:38128"
          const policy = "default-src 'none'; script-src 'unsafe-inline'; connect-src " + connections +
            "; form-action 'none'; base-uri 'none'"
          await route.fulfill({ contentType: 'text/html', body: instance.html,
            headers: { 'Content-Security-Policy': policy } })
        } else {
          const signal = url === origin + '/health' ? 'health' : 'metrics'
          if (++counts[signal] > 4 || request.resourceType() !== 'fetch') throw Error('Blocked request')
          if (instance.delay && counts.metrics === 1 && signal === 'metrics') {
            await delay(1500, undefined, { signal: cancellation.signal })
          }
          if (!valid()) throw Error('Revoked')
          await route.fulfill({ status: 204 })
        }
        if (!valid()) throw Error('Stale delivery')
      } catch {
        revoke()
        await route.abort('blockedbyclient').catch(() => {})
      }
    }

    await context.route('**/*', route => {
      const work = dispatch(route)
      pending.add(work)
      return work.finally(() => pending.delete(work))
    })
    if ((await context.cookies()).length || (await context.storageState()).origins.length) {
      throw Error('Dirty context')
    }
    await context.addInitScript(arm)
    if (!valid()) throw Error('Lost lease')
    const response = await page.goto(origin + '/', { waitUntil: 'domcontentloaded' })
    if (response?.status() !== 200 || !valid() || !navigated) throw Error('Navigation failed')
    const trace = await inspect(page, counts)
    if (!valid() || page.url() !== origin + '/' || pending.size) throw Error('Coverage lost')
    return trace
  }
  try {
    return await Promise.race([collect(), stop.promise])
  } finally {
    live = false
    clearTimeout(timeout)
    cancellation.abort()
    await Promise.allSettled(pending)
    await context.close()
  }
}
