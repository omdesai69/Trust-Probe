const assert = require('node:assert/strict');
const net = require('node:net');
const { once } = require('node:events');
const contained = require('./contained.cjs');
const port = 38127;
const origin = 'http://127.0.0.1:' + port;
const servers = new Set();
let browser;
let phase = 'pins';
let last = 'start';

async function listen(host, control = false) {
  const server = net.createServer(socket => {
    socket.destroy();
    if (!control || ++server.hits !== 1) {
      console.error('BLOCKED forbidden TCP contact', host);
      process.exit(1);
    }
  });
  server.hits = 0;
  servers.add(server);
  server.listen({ host, port, ipv6Only: true });
  await once(server, 'listening');
  if (control) {
    const client = net.connect({ host, port });
    await once(client, 'close');
    assert.equal(server.hits, 1);
    console.log(host, 'control TCP hits', server.hits);
  }
  return server;
}

async function retire(server) {
  await new Promise((resolve, reject) => {
    server.close(error => error ? reject(error) : resolve());
  });
  servers.delete(server);
}

async function experiment() {
  phase = 'controls';
  const original = await listen('127.0.0.1', true);
  await listen('::1', true);
  await retire(original);
  const sentinel = await listen('127.0.0.1');

  last = 'controls and sentinel ready';
  browser = await contained((step, confirmed) => {
    if (confirmed) last = confirmed;
    else phase = step;
  });
  last = 'version verified';

  phase = 'in-memory delivery';
  const context = await browser.newContext({ serviceWorkers: 'block', locale: 'en-IN',
    timezoneId: 'UTC', viewport: { width: 1280, height: 800 } });
  context.setDefaultTimeout(5000);
  const page = await context.newPage();
  const fixture = { document: 0, beacon: 0 };
  let live = true;
  const pending = Promise.withResolvers();
  const release = Promise.withResolvers();
  const stopped = Promise.withResolvers();
  await context.route('**/*', async route => {
    const request = route.request();
    const url = request.url();
    if (live && request.frame() === page.mainFrame() && !request.redirectedFrom()) {
      if (url === origin + '/' && request.method() === 'GET' && !fixture.document++) {
        return route.fulfill({ contentType: 'text/html', body: '<title>Owned fixture</title>' });
      }
      if (url === origin + '/beacon' && request.method() === 'POST' && !fixture.beacon++) {
        return route.fulfill({ status: 204 });
      }
      if (url === origin + '/pending' && request.method() === 'POST') {
        pending.resolve();
        await release.promise;
        if (!live) {
          await route.abort();
          stopped.resolve();
          return;
        }
      }
    }
    console.error('BLOCKED unexpected dispatch');
    process.exit(1);
  });
  await page.goto(origin + '/');
  assert.equal(await page.title(), 'Owned fixture');
  assert.equal(await page.evaluate(async () =>
    (await fetch('/beacon', { method: 'POST' })).status), 204);
  assert.deepEqual(fixture, { document: 1, beacon: 1 });
  last = 'document and beacon verified';
  console.log('memory document=1 beacon=1 sentinel TCP hits', sentinel.hits);

  phase = 'revocation';
  const result = page.evaluate(() => fetch('/pending', { method: 'POST' })
    .then(() => 'delivered', () => 'rejected'));
  await pending.promise;
  live = false;
  await retire(sentinel);
  const replacement = await listen('127.0.0.1');
  release.resolve();
  await stopped.promise;
  assert.equal(await result, 'rejected');
  await context.close();
  await browser.close();
  console.log('revoked pending=1 aborted=1 replacement TCP hits', replacement.hits);
  console.log('PASS');
}

experiment().catch(error => {
  const type = /^[A-Za-z]+Error$|^Error$/.test(error.name) ? error.name : 'Unknown';
  const code = /^[A-Z_0-9]+$/.test(error.code ?? '') ? error.code : 'none';
  console.error('BLOCKED', phase, type, code, 'last confirmed', last);
  process.exitCode = 1;
}).finally(async () => {
  await browser?.close();
  for (const server of servers) await retire(server);
});
