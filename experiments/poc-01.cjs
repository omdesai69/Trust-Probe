const assert = require('node:assert/strict');
const { once } = require('node:events');
const { createServer } = require('node:http');
const { performance } = require('node:perf_hooks');
const { chromium } = require('playwright');

const timeout = 5_000;

async function startFixture(handler) {
  const server = createServer(handler);
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  return {
    origin: 'http://127.0.0.1:' + server.address().port,
    close: () => new Promise((resolve, reject) => {
      server.close(error => error ? reject(error) : resolve());
    }),
  };
}

async function runOnce(browser, origin, destination, count, iteration) {
  const contextOptions = { serviceWorkers: 'block' };
  const writer = await browser.newContext(contextOptions);
  try {
    const reader = await browser.newContext(contextOptions);
    try {
      const blocked = [];
      for (const context of [writer, reader]) {
        context.setDefaultNavigationTimeout(timeout);
        await context.route('**/*', async (route) => {
          const url = new URL(route.request().url());
          if (url.origin !== origin) {
            blocked.push('direct');
            await route.abort('blockedbyclient');
            return;
          }

          // Inspect the first HTTP response without following its Location.
          const response = await route.fetch({ maxRedirects: 0, timeout });
          if (response.status() >= 300 && response.status() < 400) {
            blocked.push('redirect');
            await route.abort('blockedbyclient');
            return;
          }
          await route.fulfill({ response });
        });
      }

      const before = count();
      const writerPage = await writer.newPage();
      const readerPage = await reader.newPage();
      for (const context of [writer, reader]) {
        assert.deepEqual(await context.cookies(origin), []);
      }

      assert.equal((await writerPage.goto(origin + '/set-cookie')).status(), 200);
      assert.equal((await writerPage.goto(origin + '/check-cookie')).status(), 200);
      assert.equal(await writerPage.locator('body').innerText(), 'present');

      assert.equal((await readerPage.goto(origin + '/check-cookie')).status(), 200);
      assert.equal(await readerPage.locator('body').innerText(), 'absent');
      assert.deepEqual(await reader.cookies(origin), []);

      const clientBlocked = /net::ERR_BLOCKED_BY_CLIENT/;
      await assert.rejects(readerPage.goto(destination + '/direct'), clientBlocked);
      assert.equal(count().destination, before.destination);
      await assert.rejects(readerPage.goto(origin + '/redirect'), clientBlocked);
      assert.deepEqual(blocked, ['direct', 'redirect']);
      assert.equal(count().redirect, before.redirect + 1);
      assert.equal(count().destination, before.destination);

      console.log('Run %d PASS: writer cookie present, reader absent, direct and redirect blocked, destination hits 0', iteration);
    } finally {
      await reader.close();
    }
  } finally {
    await writer.close();
  }
}

async function main() {
  const start = performance.now();
  let destinationHits = 0;
  let redirectHits = 0;
  const destination = await startFixture((_request, response) => {
    destinationHits++;
    response.end('unexpected destination request');
  });
  try {
    const allowed = await startFixture((request, response) => {
      response.setHeader('Content-Type', 'text/plain; charset=utf-8');
      if (request.url === '/set-cookie') {
        response.setHeader('Set-Cookie', 'poc_isolation=synthetic; Path=/; HttpOnly');
        response.end('set');
        return;
      }
      if (request.url === '/check-cookie') {
        const cookies = (request.headers.cookie ?? '').split('; ');
        response.end(cookies.includes('poc_isolation=synthetic') ? 'present' : 'absent');
        return;
      }
      if (request.url === '/redirect') {
        redirectHits++;
        response.writeHead(302, { Location: destination.origin + '/redirect-target' });
        response.end();
        return;
      }
      response.writeHead(404).end();
    });
    try {
      const browser = await chromium.launch({ headless: true, timeout: 15_000 });
      try {
        console.log('Chromium %s', browser.version());
        const count = () => ({ destination: destinationHits, redirect: redirectHits });
        for (let iteration = 1; iteration <= 3; iteration++) {
          await runOnce(browser, allowed.origin, destination.origin, count, iteration);
        }
        assert.deepEqual(count(), { destination: 0, redirect: 3 });
      } finally {
        await browser.close();
      }
    } finally {
      await allowed.close();
    }
  } finally {
    await destination.close();
  }
  console.log('POC-01 PASS in %d ms', Math.round(performance.now() - start));
}

main().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
