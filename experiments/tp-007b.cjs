const assert = require('node:assert/strict');
const fs = require('node:fs');
const net = require('node:net');
const path = require('node:path');
const { once } = require('node:events');
const { chromium } = require('playwright');

const port = 38127;
const origin = 'http://127.0.0.1:' + port;
const servers = new Set();
let browser;
let phase = 'pins';
let last = 'start';

function diagnostics(file) {
  if (!fs.existsSync(file)) return;
  for (const line of fs.readFileSync(file, 'ascii').split('\n')) {
    if (!/^(ok|attempt|fail) [A-Za-z0-9_-]+(?: [A-Za-z]+ (?:None|-?\d+))?$/.test(line)) continue;
    console.log('wrapper', line);
    if (line.startsWith('ok ')) last = line.slice(3);
  }
}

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
  assert.equal(process.version, 'v24.22.3');
  for (const name of ['playwright', 'playwright-core']) {
    assert.equal(require(name + '/package.json').version, '1.65.2');
  }
  const core = path.dirname(require.resolve('playwright-core/package.json'));
  const shell = require(path.join(core, 'browsers.json')).browsers
    .find(entry => entry.name === 'chromium-headless-shell');
  assert.equal(shell.revision, '1255');
  assert.equal(shell.browserVersion, '159.0.8154.6');
  const binaries = fs.globSync(process.env.HOME +
    '/.cache/ms-playwright/chromium_headless_shell-1255/**/chrome-headless-shell');
  assert.equal(binaries.length, 1);

  phase = 'controls';
  const original = await listen('127.0.0.1', true);
  await listen('::1', true);
  await retire(original);
  const sentinel = await listen('127.0.0.1');

  last = 'controls and sentinel ready';
  phase = 'Playwright connection';
  const directory = fs.mkdtempSync('/tmp/tp-007b-');
  const file = path.join(directory, 'steps');
  try {
    browser = await chromium.launch({
      executablePath: path.join(__dirname, 'tp-007b.py'),
      env: { HOME: process.env.HOME, PATH: '/usr/bin:/bin', SHELL_PATH: binaries[0],
        DIAGNOSTIC: file },
      timeout: 15000
    });
  } finally {
    diagnostics(file);
    fs.rmSync(directory, { recursive: true });
  }
  last = 'Playwright connected';
  console.log(last);
  phase = 'version check';
  assert.equal(browser.version(), shell.browserVersion);
  last = 'version verified';
  console.log('pre-exec passed: local descriptors only, parent/child TCP and UDP denied v4/v6');
  console.log('Chromium', browser.version(), 'pipe control');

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
