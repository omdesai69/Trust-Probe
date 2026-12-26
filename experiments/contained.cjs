const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');

// Shared launch gate for D4 and every product run.
module.exports = async function contained(progress = () => {}) {
  assert.equal(process.platform, 'linux');
  let browser;
  progress('pins');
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

  progress('Playwright connection');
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
    const steps = fs.existsSync(file) ? fs.readFileSync(file, 'ascii').trim().split('\n') : [];
    for (const line of steps) {
      if (/^(ok|attempt|fail) [A-Za-z0-9_-]+(?: [A-Za-z]+ (?:None|-?\d+))?$/.test(line)) {
        console.log('wrapper', line);
        if (line.startsWith('ok ')) progress('wrapper', line.slice(3));
      }
    }
    fs.rmSync(directory, { recursive: true });
  }
  console.log('Playwright connected');
  progress('version check');
  if (browser.version() !== shell.browserVersion) {
    await browser.close();
    throw Error('Version mismatch');
  }
  console.log('pre-exec passed: local descriptors only, parent/child TCP and UDP denied v4/v6');
  console.log('Chromium', browser.version(), 'pipe control');

  return browser;
}
