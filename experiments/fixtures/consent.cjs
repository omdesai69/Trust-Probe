const { once } = require('node:events');
const { createServer } = require('node:http');

const variants = {
  compliant: {},
  'pre-request': { before: ['request'] },
  'pre-cookie': { before: ['cookie'], clearOnReject: ['cookie'] },
  'pre-local-storage': { before: ['localStorage'], clearOnReject: ['localStorage'] },
  'post-request': { reject: ['request'] },
  'post-cookie': { reject: ['cookie'] },
  'post-local-storage': { reject: ['localStorage'] },
  'retained-storage': { before: ['cookie', 'localStorage'] },
  'late-response': { delayRequest: true },
  'broken-accept': { accept: [] },
};

const pageScript = String.raw`
  const status = document.querySelector('[role="status"]');
  const buttons = document.querySelectorAll('button');
  const trackingKey = 'synthetic_analytics';

  async function request(path) {
    const response = await fetch(path);
    if (!response.ok) throw new Error('Synthetic fixture request failed');
    await response.text();
  }

  async function emit(signals) {
    for (const signal of signals) {
      if (signal === 'request') await request('/tracking/collect');
      if (signal === 'cookie') await request('/storage/analytics-cookie');
      if (signal === 'localStorage') localStorage.setItem(trackingKey, 'fixture');
    }
  }

  async function choose(choice) {
    performance.mark('consent-action');
    for (const button of buttons) button.disabled = true;
    status.textContent = choice === 'accept' ? 'Consent accepted' : 'Consent rejected';
    status.dataset.preference = choice;
    performance.mark('consent-decision');
    // Start decision-dependent work in a later task than the acknowledgment.
    await new Promise(resolve => setTimeout(resolve, 0));
    if (choice === 'reject') {
      if (behavior.clearOnReject.includes('cookie')) {
        document.cookie = trackingKey + '=; Path=/; Max-Age=0';
      }
      if (behavior.clearOnReject.includes('localStorage')) {
        localStorage.removeItem(trackingKey);
      }
    }
    await emit(behavior[choice]);
    status.dataset.settled = choice;
  }

  async function initialize() {
    if (behavior.delayRequest) {
      request('/tracking/late').then(() => { status.dataset.lateComplete = 'true'; });
    }
    await request('/essential/session');
    await emit(behavior.before);
    for (const button of buttons) {
      button.addEventListener('click', () => choose(button.value));
      button.disabled = false;
    }
    status.dataset.ready = 'true';
  }

  initialize();
`;

function renderConsentPage(behavior) {
  return `<!doctype html>
    <html lang="en">
      <meta charset="utf-8">
      <title>Synthetic consent fixture</title>
      <h1>Cookie preferences</h1>
      <button value="accept" disabled>Accept All</button>
      <button value="reject" disabled>Reject All</button>
      <p role="status">Consent pending</p>
      <script>const behavior = ${JSON.stringify(behavior)}; ${pageScript}</script>
    </html>`;
}

async function startConsentFixture(variant) {
  const behavior = {
    before: [],
    accept: ['request', 'cookie', 'localStorage'],
    reject: [],
    clearOnReject: [],
    delayRequest: false,
    ...variants[variant],
  };
  let releaseLateResponse;
  const lateResponseGate = new Promise(resolve => { releaseLateResponse = resolve; });
  const server = createServer(async (request, response) => {
    switch (request.url) {
      case '/':
        response.setHeader('Content-Type', 'text/html; charset=utf-8');
        response.end(renderConsentPage(behavior));
        break;
      case '/essential/session':
        response.setHeader('Set-Cookie', 'synthetic_session=fixture; Path=/; HttpOnly');
        response.end('session');
        break;
      case '/storage/analytics-cookie':
        response.setHeader('Set-Cookie', 'synthetic_analytics=fixture; Path=/');
        response.end('stored');
        break;
      case '/tracking/collect':
        response.end('tracked');
        break;
      case '/tracking/late':
        await lateResponseGate;
        response.end('tracked');
        break;
      default:
        response.writeHead(404).end();
    }
  });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  return {
    origin: 'http://127.0.0.1:' + server.address().port,
    releaseLateResponse,
    close: () => new Promise((resolve, reject) => {
      releaseLateResponse();
      server.close(error => error ? reject(error) : resolve());
    }),
  };
}

module.exports = { startConsentFixture };
