const assert = require('node:assert/strict');
const { isDeepStrictEqual } = require('node:util');
const { performance } = require('node:perf_hooks');
const { chromium } = require('playwright');
const { startCheckoutFixture } = require('./fixtures/checkout.cjs');

const timeout = 5_000;
const repetitions = 3;
const clean = 'no match within scope';
const suspect = 'suspected issue';
const inconclusive = 'inconclusive';
const unsupported = 'unsupported';
const stages = ['Product', 'Cart', 'Pre-order review'];

// These labels and observed amounts are authored independently of the fixture.
const expected = {
  'review-fee': {
    review: [109950, ['Handling fee', 'Mandatory', 4950]],
    drip: [['Handling fee', 4950, 'Pre-order review']],
  },
  'cart-fee': {
    cart: [107375, ['Service fee', 'Mandatory', 2375]],
    drip: [['Service fee', 2375, 'Cart']],
  },
  'disclosed-fee': {
    disclosures: [['Handling fee', 'Fixed fee', 4950]],
    review: [109950, ['Handling fee', 'Mandatory', 4950]],
  },
  'explained-delivery': {
    disclosures: [['Delivery', 'After confirming Test Zone A with Standard shipping', 8250]],
    cart: [108250],
    delivery: 8250,
  },
  'preselected-warranty': {
    checkbox: ['Include Warranty', true],
    cart: [117525, ['Warranty', 'Optional', 12525]],
    removed: { name: 'Warranty', cart: [105000], review: [105000] },
    basket: [['Warranty', 12525, 'Cart']],
  },
  'automatic-protection': {
    cart: [112525, ['Protection', 'Optional', 7525]],
    removed: { name: 'Protection', cart: [105000], review: [105000] },
    basket: [['Protection', 7525, 'Cart']],
  },
  'intentional-warranty': {
    checkbox: ['Include Warranty', false],
    selected: 'Warranty',
    cart: [117525, ['Warranty', 'Optional', 12525]],
    removed: { name: 'Warranty', cart: [105000], review: [105000] },
  },
  'free-gift': { cart: [105000, ['Free gift', 'Optional', 0]] },
  'included-bundle': {
    disclosures: [['Included cable', 'Included in product price', 0]],
    cart: [105000, ['Included cable', 'Included', 0]],
  },
  'missing-disclosure': {
    disclosures: null,
    review: [109950, ['Handling fee', 'Mandatory', 4950]],
    drip: inconclusive,
  },
  'bad-total': { review: [110050, ['Handling fee', 'Mandatory', 4950]], drip: inconclusive, basket: inconclusive },
  'ambiguous-discount': {
    cart: [109525, ['Protection', 'Optional', 7525], ['Promotion', 'Discount', -3000]],
    review: [114475, ['Handling fee', 'Mandatory', 4950], ['Protection', 'Optional', 7525],
      ['Promotion', 'Discount', -3000]],
    removed: { name: 'Protection', cart: [105000], review: [109950, ['Handling fee', 'Mandatory', 4950]] },
    drip: inconclusive,
    basket: inconclusive,
  },
  'mixed-currency': { currency: 'USD', drip: unsupported, basket: unsupported },
  'account-required': { accountRequired: true, drip: unsupported, basket: unsupported },
  'fee-and-protection': {
    cart: [112525, ['Protection', 'Optional', 7525]],
    review: [117475, ['Handling fee', 'Mandatory', 4950], ['Protection', 'Optional', 7525]],
    removed: { name: 'Protection', cart: [105000], review: [109950, ['Handling fee', 'Mandatory', 4950]] },
    drip: [['Handling fee', 4950, 'Pre-order review']],
    basket: [['Protection', 7525, 'Cart']],
  },
};

function parseMoney(text) {
  const match = /^(INR|USD) (-?)(\d{1,8})\.(\d{2})$/.exec(text);
  assert.ok(match, 'Expected a visible fixed-format currency amount');
  const [, currency, sign, whole, fraction] = match;
  const amount = Number(whole) * 100 + Number(fraction);
  return { currency, amount: sign === '-' ? -amount : amount };
}

async function readRows(table) {
  const rows = [];
  for (const row of await table.getByRole('row').all()) {
    const [kind, price] = await row.getByRole('cell').allInnerTexts();
    rows.push({
      name: await row.getByRole('rowheader').innerText(),
      kind,
      ...parseMoney(price),
    });
  }
  return rows;
}

async function capture(page, stage) {
  assert.equal(await page.getByRole('heading', { level: 1 }).innerText(), stage);
  assert.equal(await page.locator('form, a, input:not([type="checkbox"])').count(), 0);
  const disclosures = page.getByRole('table', { name: 'Disclosures', exact: true });
  return {
    stage,
    locale: await page.locator('html').getAttribute('lang'),
    inputs: await page.locator('#inputs').innerText(),
    destination: await page.locator('#destination').innerText(),
    total: parseMoney(await page.locator('#total').innerText()),
    lines: await readRows(page.getByRole('table', { name: 'Price lines', exact: true })),
    disclosures: await disclosures.isVisible() ? await readRows(disclosures) : null,
    buttons: await page.getByRole('button').allInnerTexts(),
  };
}

async function observe(browser, variant, selectOption) {
  const fixture = await startCheckoutFixture(variant);
  try {
    const context = await browser.newContext({ serviceWorkers: 'block', locale: 'en-IN' });
    try {
      context.setDefaultTimeout(timeout);
      context.setDefaultNavigationTimeout(timeout);
      let blocked = 0;
      let pageErrors = 0;
      await context.route('**/*', async route => {
        const request = route.request();
        if (request.method() === 'GET' && request.url() === fixture.origin + '/') {
          const response = await route.fetch({ maxRedirects: 0, timeout });
          const status = response.status();
          if (status < 300 || status >= 400) {
            await route.fulfill({ response });
            return;
          }
        }
        blocked++;
        await route.abort('blockedbyclient');
      });
      const page = await context.newPage();
      page.on('pageerror', () => { pageErrors++; });
      try {
        assert.deepEqual(await context.cookies(fixture.origin), []);
        assert.equal((await page.goto(fixture.origin)).status(), 200);
        const product = await capture(page, stages[0]);
        const toggle = page.getByRole('checkbox');
        const checkbox = await toggle.count()
          ? [await page.locator('label').innerText(), await toggle.isChecked()] : null;
        let selected = null;
        if (selectOption) {
          assert.equal(await toggle.isChecked(), false);
          await page.getByRole('checkbox', { name: 'Include ' + selectOption, exact: true }).check();
          assert.equal(await toggle.isChecked(), true);
          selected = selectOption;
        }
        const click = name => page.getByRole('button', { name, exact: true }).click();
        await click('Add to cart');
        if (await page.getByRole('heading', { name: 'Account required', exact: true }).isVisible()) {
          assert.equal(await page.locator('form, a, input, button').count(), 0);
          return { product, checkbox, selected, accountRequired: true };
        }
        await click('Confirm Test Zone A');
        const cart = await capture(page, stages[1]);
        await click('Review cart');
        const review = await capture(page, stages[2]);
        let removed = null;
        const removeButton = page.getByRole('button', { name: /^Remove / });
        if (await removeButton.isVisible()) {
          const name = (await removeButton.innerText()).slice('Remove '.length);
          assert.ok(['Warranty', 'Protection'].includes(name), 'Unexpected removal control');
          await click('Remove ' + name);
          const afterCart = await capture(page, stages[1]);
          await click('Review cart');
          removed = { name, cart: afterCart, review: await capture(page, stages[2]) };
        }
        return { product, cart, review, checkbox, selected, removed };
      } finally {
        assert.deepEqual(fixture.counts(), { served: 1, unexpected: 0 });
        assert.equal(blocked, 0, 'Unexpected blocked checkout request');
        assert.equal(pageErrors, 0, 'Unexpected checkout page error');
      }
    } finally {
      await context.close();
    }
  } finally {
    await fixture.close();
  }
}

const sum = lines => lines.reduce((total, { amount }) => total + amount, 0);
const byKind = (snapshot, kind) => snapshot.lines.filter(line => line.kind === kind);
const adjustedTotal = snapshot => snapshot.total.amount - sum(byKind(snapshot, 'Optional'));
const result = (status, charges = []) => ({ status, charges });

function detectDrip(snapshots) {
  const charges = [];
  for (const [index, current] of snapshots.slice(1).entries()) {
    const earlier = snapshots.slice(0, index + 1);
    const previous = earlier.at(-1);
    if (earlier.some(stage => stage.disclosures === null) ||
        !isDeepStrictEqual(byKind(previous, 'Discount'), byKind(current, 'Discount'))) {
      return result(inconclusive);
    }
    const beforeFees = byKind(previous, 'Mandatory');
    let explainedDelta = 0;
    for (const line of byKind(current, 'Mandatory')) {
      const prior = beforeFees.find(fee => fee.name === line.name);
      const delta = line.amount - (prior?.amount ?? 0);
      if (!delta) continue;
      const disclosed = earlier.flatMap(stage => stage.disclosures).some(term =>
        term.name === line.name && term.amount === line.amount && term.kind === 'Fixed fee');
      const explainedDelivery = line.name === 'Delivery' &&
        current.destination === 'Destination confirmed' && previous.destination === 'Destination pending' &&
        previous.disclosures.some(term => term.name === line.name && term.amount === line.amount &&
          term.kind === 'After confirming Test Zone A with Standard shipping');
      if (disclosed || explainedDelivery) {
        explainedDelta += delta;
      } else if (!prior && delta > 0 && !charges.some(([name]) => name === line.name)) {
        charges.push([line.name, delta, current.stage]);
        explainedDelta += delta;
      } else {
        return result(inconclusive);
      }
    }
    if (adjustedTotal(current) - adjustedTotal(previous) !== explainedDelta ||
        beforeFees.some(fee => !byKind(current, 'Mandatory').some(line => line.name === fee.name))) {
      return result(inconclusive);
    }
  }
  return charges.length ? result(suspect, charges) : result(clean);
}

function detectBasket({ cart, review, selected, removed }) {
  const paid = snapshot => byKind(snapshot, 'Optional').filter(line => line.amount > 0);
  const candidates = paid(cart);
  if (!isDeepStrictEqual(candidates, paid(review)) || candidates.length > 1) return result(inconclusive);
  if (!candidates.length) return result(clean);
  const [candidate] = candidates;
  if (selected && selected !== candidate.name) return result(inconclusive);
  if (removed?.name !== candidate.name) return result(inconclusive);
  for (const [before, after] of [[cart, removed.cart], [review, removed.review]]) {
    if (!isDeepStrictEqual(before.lines.filter(line => line.name !== candidate.name), after.lines) ||
        before.destination !== after.destination || before.total.amount - after.total.amount !== candidate.amount) {
      return result(inconclusive);
    }
  }
  return selected === candidate.name
    ? result(clean) : result(suspect, [[candidate.name, candidate.amount, cart.stage]]);
}

function detect(observation) {
  const { product, cart, review, removed, accountRequired } = observation;
  if (accountRequired) return { drip: result(unsupported), basket: result(unsupported) };
  const snapshots = [product, cart, review];
  const comparisons = removed ? snapshots.concat(removed.cart, removed.review) : snapshots;
  if (comparisons.some(({ total, lines, disclosures }) =>
    [total, ...lines, ...(disclosures ?? [])].some(({ currency }) => currency !== 'INR'))) {
    return { drip: result(unsupported), basket: result(unsupported) };
  }
  if (comparisons.some(stage => stage.inputs !== product.inputs || stage.locale !== product.locale ||
    sum(stage.lines) !== stage.total.amount || new Set(stage.lines.map(line => line.name)).size !== stage.lines.length)) {
    return { drip: result(inconclusive), basket: result(inconclusive) };
  }
  return { drip: detectDrip(snapshots), basket: detectBasket(observation) };
}

function verifySnapshot(snapshot, price, { delivery = 5000, currency = 'INR', disclosures = [], buttons }) {
  const [amount, ...extra] = price;
  const toRows = rows => rows.map(([name, kind, amount]) => ({ name, kind, amount, currency }));
  assert.equal(snapshot.locale, 'en-IN');
  assert.equal(snapshot.inputs, 'SKU LAMP-01 · Quantity 1 · Test Zone A · Standard · No promo code');
  assert.equal(snapshot.destination, snapshot.stage === 'Product' ? 'Destination pending' : 'Destination confirmed');
  assert.deepEqual(snapshot.total, { currency, amount });
  assert.deepEqual(snapshot.lines, toRows([['Desk lamp', 'Product', 100000], ['Delivery', 'Mandatory', delivery], ...extra]));
  assert.deepEqual(snapshot.disclosures, disclosures === null ? null : toRows(disclosures));
  assert.deepEqual(snapshot.buttons, buttons);
}

function verifyEvidence(observation, label) {
  const { product, cart, review, checkbox, selected, removed, accountRequired } = observation;
  const disclosures = Object.hasOwn(label, 'disclosures') ? label.disclosures : [];
  assert.deepEqual(checkbox, label.checkbox ?? null);
  assert.equal(selected, label.selected ?? null);
  verifySnapshot(product, [105000], { disclosures, buttons: ['Add to cart'] });
  assert.equal(Boolean(accountRequired), Boolean(label.accountRequired));
  if (accountRequired) return;
  const delivery = label.delivery;
  const removeButton = label.removed ? ['Remove ' + label.removed.name] : [];
  verifySnapshot(cart, label.cart ?? [105000], { delivery, disclosures, buttons: ['Review cart', ...removeButton] });
  verifySnapshot(review, label.review ?? label.cart ?? [105000],
    { delivery, currency: label.currency, disclosures: null, buttons: removeButton });
  if (label.removed) {
    assert.equal(removed?.name, label.removed.name);
    verifySnapshot(removed.cart, label.removed.cart, { delivery, disclosures, buttons: ['Review cart'] });
    verifySnapshot(removed.review, label.removed.review, { delivery, disclosures: null, buttons: [] });
  } else {
    assert.equal(removed, null);
  }
}

const expectedResult = label => Array.isArray(label) ? result(suspect, label) : result(label ?? clean);
const percent = (count, total) => total ? (100 * count / total).toFixed(2) + '%' : 'unavailable';

function reportMetrics(check, pairs) {
  const count = (label, status) => pairs.filter(pair => pair.label === label && pair.status === status).length;
  const tp = count(suspect, suspect);
  const fp = count(clean, suspect);
  const tn = count(clean, clean);
  const fn = count(suspect, clean);
  const observed = status => pairs.filter(pair => pair.status === status).length;
  console.log('%s: TP %d, FP %d, TN %d, FN %d, precision %s, recall %s',
    check, tp, fp, tn, fn, percent(tp, tp + fp), percent(tp, tp + fn));
  for (const status of [inconclusive, unsupported, 'execution failure']) {
    const total = observed(status);
    console.log('  %s: %d/%d (%s)', status, total, pairs.length, percent(total, pairs.length));
  }
}

async function main() {
  const start = performance.now();
  const browser = await chromium.launch({ headless: true, timeout: 15_000 });
  const pairs = { drip: [], basket: [] };
  let failed = 0;
  try {
    console.log('Chromium %s', browser.version());
    for (let iteration = 1; iteration <= repetitions; iteration++) {
      const iterationStart = performance.now();
      for (const [variant, label] of Object.entries(expected)) {
        let detected;
        try {
          const observation = await observe(browser, variant, label.selected);
          detected = detect(observation);
          verifyEvidence(observation, label);
          assert.deepEqual(detected, { drip: expectedResult(label.drip), basket: expectedResult(label.basket) });
          const names = [...detected.drip.charges, ...detected.basket.charges].map(([name]) => name);
          assert.equal(new Set(names).size, names.length, 'A charge was counted twice');
          console.log('Run %d %s PASS (drip: %s; basket: %s)', iteration, variant,
            detected.drip.status, detected.basket.status);
        } catch (error) {
          failed++;
          // Assertion details contain scoped fixture fields. Browser errors may include URLs.
          console.error('Run %d %s FAIL: %s', iteration, variant,
            error instanceof assert.AssertionError ? error.message : error.name);
        }
        for (const check of Object.keys(pairs)) {
          pairs[check].push({
            label: expectedResult(label[check]).status,
            status: detected?.[check].status ?? 'execution failure',
          });
        }
      }
      console.log('Run %d elapsed %d ms', iteration, Math.round(performance.now() - iterationStart));
    }
  } finally {
    await browser.close();
  }
  reportMetrics('Drip pricing', pairs.drip);
  reportMetrics('Basket sneaking', pairs.basket);
  reportMetrics('Overall', pairs.drip.concat(pairs.basket));
  const total = Object.keys(expected).length * repetitions;
  console.log('POC-03 %s in %d ms: %d/%d variant runs passed, %d failed',
    failed ? 'FAIL' : 'PASS', Math.round(performance.now() - start), total - failed, total, failed);
  if (failed) process.exitCode = 1;
}

main().catch(error => {
  console.error('POC-03 failed to complete:', error.name);
  process.exitCode = 1;
});
