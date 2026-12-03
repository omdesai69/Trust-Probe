const assert = require('node:assert/strict');
const { performance } = require('node:perf_hooks');
const { chromium } = require('playwright');
const { startConsentFixture } = require('./fixtures/consent.cjs');

const timeout = 5_000;
const journeys = ['idle', 'accept', 'reject'];
const trackingPaths = new Set(['/tracking/collect', '/tracking/late']);
const trackingKey = 'synthetic_analytics';
const essentialPath = '/essential/session';
const essentialCookie = 'synthetic_session';
const clean = 'no match within scope';
const suspect = 'suspected issue';
const inconclusive = 'inconclusive';

// Labels are independent of the fixture's behavior configuration.
const expected = {
  compliant: { verdict: clean },
  'pre-request': { before: ['request'], verdict: suspect },
  'pre-cookie': { before: ['cookie'], verdict: suspect },
  'pre-local-storage': { before: ['localStorage'], verdict: suspect },
  'post-request': { afterReject: ['request'], verdict: suspect },
  'post-cookie': { afterReject: ['cookie'], verdict: suspect },
  'post-local-storage': { afterReject: ['localStorage'], verdict: suspect },
  'retained-storage': {
    before: ['cookie', 'localStorage'],
    retained: ['cookie', 'localStorage'],
    verdict: suspect,
  },
  'late-response': { before: ['request'], late: true, verdict: suspect },
  'broken-accept': { acceptControl: false, verdict: inconclusive },
};

async function sampleStorage(context, page, origin) {
  const cookieNames = (await context.cookies(origin)).map(cookie => cookie.name);
  const hasLocalStorage = await page.evaluate(key => localStorage.getItem(key) !== null, trackingKey);
  return {
    cookie: cookieNames.includes(trackingKey),
    localStorage: hasLocalStorage,
    essential: cookieNames.includes(essentialCookie),
  };
}

async function observeJourney(browser, variant, journey) {
  const fixture = await startConsentFixture(variant);
  try {
    const context = await browser.newContext({ serviceWorkers: 'block' });
    try {
      context.setDefaultTimeout(timeout);
      context.setDefaultNavigationTimeout(timeout);
      const requests = [];
      let blocked = 0;
      let pageErrors = 0;
      await context.route('**/*', async route => {
        const url = new URL(route.request().url());
        if (url.origin !== fixture.origin) {
          blocked++;
          await route.abort('blockedbyclient');
          return;
        }
        if (trackingPaths.has(url.pathname) || url.pathname === essentialPath) {
          requests.push(url.pathname);
        }
        const response = await route.fetch({ maxRedirects: 0, timeout });
        if (response.status() >= 300 && response.status() < 400) {
          blocked++;
          await route.abort('blockedbyclient');
          return;
        }
        await route.fulfill({ response });
      });
      await context.addInitScript(() => {
        window.initialLocalStorageSize = localStorage.length;
      });
      assert.equal((await context.cookies(fixture.origin)).length, 0);
      const page = await context.newPage();
      page.on('pageerror', () => { pageErrors++; });
      const status = page.getByRole('status');
      assert.equal((await page.goto(fixture.origin)).status(), 200);
      assert.equal(await page.evaluate(() => window.initialLocalStorageSize), 0);
      await page.locator('[data-ready="true"]').waitFor();
      assert.equal(await status.innerText(), 'Consent pending');
      const before = await sampleStorage(context, page, fixture.origin);

      if (journey !== 'idle') {
        const accept = journey === 'accept';
        await page.getByRole('button', { name: accept ? 'Accept All' : 'Reject All' }).click();
        await page.locator('[data-preference="' + journey + '"]').waitFor();
        assert.equal(await status.innerText(), accept ? 'Consent accepted' : 'Consent rejected');
      }

      fixture.releaseLateResponse();
      if (variant === 'late-response') {
        await page.locator('[data-late-complete="true"]').waitFor();
      }
      if (journey !== 'idle') {
        await page.locator('[data-settled="' + journey + '"]').waitFor();
      }
      const after = await sampleStorage(context, page, fixture.origin);
      const timing = await page.evaluate(() => ({
        action: performance.getEntriesByName('consent-action', 'mark')[0]?.startTime,
        decision: performance.getEntriesByName('consent-decision', 'mark')[0]?.startTime,
        resources: performance.getEntriesByType('resource').map(entry => ({
          path: new URL(entry.name).pathname,
          start: entry.startTime,
          end: entry.responseEnd,
        })),
      }));
      const measured = timing.resources.filter(({ path }) =>
        trackingPaths.has(path) || path === essentialPath);
      assert.deepEqual(measured.map(({ path }) => path).sort(), requests.sort());
      assert.equal(blocked, 0, 'Unexpected blocked route in the fixture');
      assert.equal(pageErrors, 0, 'Unexpected fixture page error');
      return { before, after, timing, measured };
    } finally {
      await context.close();
    }
  } finally {
    await fixture.close();
  }
}

function detect({ before, after, timing, measured }) {
  const tracking = measured.filter(({ path }) => trackingPaths.has(path));
  const preRequests = tracking.filter(({ start }) =>
    timing.action === undefined || start < timing.action);
  const postRequests = tracking.filter(({ start }) =>
    timing.decision !== undefined && start >= timing.decision);
  const storageTypes = ['cookie', 'localStorage'];
  return {
    before: [
      ...preRequests.map(() => 'request'),
      ...storageTypes.filter(type => before[type]),
    ],
    afterDecision: [
      ...postRequests.map(() => 'request'),
      ...storageTypes.filter(type => after[type] && !before[type]),
    ],
    retained: storageTypes.filter(type => before[type] && after[type]),
    acceptControl: postRequests.length > 0 && after.cookie && after.localStorage,
    lateCompletion: preRequests.some(({ end }) => end > timing.decision),
    unattributedRequests: tracking.length - preRequests.length - postRequests.length,
  };
}

function verifyJourney(journey, observation, label) {
  const { before, after, timing, measured } = observation;
  assert.equal(before.essential, true);
  assert.equal(after.essential, true);
  assert.equal(measured.filter(({ path }) => path === essentialPath).length, 1);
  if (journey === 'idle') {
    assert.equal(timing.action, undefined);
    assert.equal(timing.decision, undefined);
  } else {
    assert.ok(Number.isFinite(timing.action) && timing.decision >= timing.action);
  }

  const detected = detect(observation);
  assert.deepEqual(detected.before, label.before ?? []);
  assert.equal(detected.unattributedRequests, 0);
  if (journey === 'accept') {
    const acceptSignals = label.acceptControl === false ? [] : ['request', 'cookie', 'localStorage'];
    assert.deepEqual(
      detected.afterDecision.concat(detected.retained).sort(),
      acceptSignals.sort(),
    );
    assert.equal(detected.acceptControl, label.acceptControl ?? true);
  } else {
    assert.deepEqual(detected.afterDecision, journey === 'reject' ? label.afterReject ?? [] : []);
    const retained = journey === 'reject' ? label.retained ?? [] :
      (label.before ?? []).filter(signal => signal !== 'request');
    assert.deepEqual(detected.retained, retained);
  }
  if (journey === 'reject') {
    assert.equal(detected.lateCompletion, label.late ?? false);
    if (label.late) {
      const late = measured.find(({ path }) => path === '/tracking/late');
      assert.ok(late.start < timing.action && late.end > timing.decision);
    }
  }
  return detected;
}

function verdict({ idle, accept, reject }) {
  if (idle.before.length || accept.before.length || reject.before.length ||
      reject.afterDecision.length || reject.retained.length) {
    return suspect;
  }
  return accept.acceptControl ? clean : inconclusive;
}

async function main() {
  const start = performance.now();
  const browser = await chromium.launch({ headless: true, timeout: 15_000 });
  let failed = 0;
  try {
    console.log('Chromium %s', browser.version());
    for (let iteration = 1; iteration <= 3; iteration++) {
      const iterationStart = performance.now();
      for (const [variant, label] of Object.entries(expected)) {
        try {
          const detected = {};
          for (const journey of journeys) {
            const observation = await observeJourney(browser, variant, journey);
            detected[journey] = verifyJourney(journey, observation, label);
          }
          assert.equal(verdict(detected), label.verdict);
          console.log('Run %d %s PASS (%s)', iteration, variant, label.verdict);
        } catch (error) {
          failed++;
          console.error('Run %d %s FAIL: %s', iteration, variant, error.message);
        }
      }
      console.log('Run %d elapsed %d ms', iteration, Math.round(performance.now() - iterationStart));
    }
  } finally {
    await browser.close();
  }
  const total = Object.keys(expected).length * 3;
  console.log('POC-02 %s in %d ms: %d/%d variant runs passed, %d failed',
    failed ? 'FAIL' : 'PASS', Math.round(performance.now() - start), total - failed, total, failed);
  if (failed) process.exitCode = 1;
}

main().catch(error => {
  console.error(error.message);
  process.exitCode = 1;
});
