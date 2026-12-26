const { once } = require('node:events');
const { createServer } = require('node:http');

const handling = { name: 'Handling fee', amount: 4950, stage: 'Review' };
const service = { name: 'Service fee', amount: 2375, stage: 'Cart' };
const warranty = { name: 'Warranty', amount: 12525, mode: 'preselected' };
const protection = { name: 'Protection', amount: 7525, mode: 'automatic' };

const variants = {
  plain: {},
  hidden: { fee: handling, baseDelivery: 0 },
  visible: { fee: handling, baseDelivery: 0, discloseFee: true },
  missing: { fee: handling, baseDelivery: 0, hideDisclosure: true },
  conflict: { fee: handling, baseDelivery: 0, discloseFee: true, notice: 4900 },
  hiddenPlus: { fee: handling, baseDelivery: 0, addOn: protection },
  visiblePlus: { fee: handling, baseDelivery: 0, discloseFee: true, addOn: protection },
  missingPlus: { fee: handling, baseDelivery: 0, hideDisclosure: true, addOn: protection },
  conflictPlus: { fee: handling, baseDelivery: 0, discloseFee: true, notice: 4900, addOn: protection },
  tax: { tax: true, deliveryQuote: 8250 },
  'review-fee': { fee: handling },
  'cart-fee': { fee: service },
  'disclosed-fee': { fee: handling, discloseFee: true },
  'explained-delivery': { deliveryQuote: 8250 },
  'preselected-warranty': { addOn: warranty },
  'automatic-protection': { addOn: protection },
  'intentional-warranty': { addOn: { ...warranty, mode: 'opt-in' } },
  'free-gift': { extra: { name: 'Free gift', kind: 'Optional' } },
  'included-bundle': { extra: { name: 'Included cable', kind: 'Included' } },
  'missing-disclosure': { fee: handling, hideDisclosure: true },
  'bad-total': { fee: handling, reviewError: 100 },
  'ambiguous-discount': { fee: handling, addOn: protection, promotion: -3000 },
  'mixed-currency': { reviewCurrency: 'USD' },
  'account-required': { requiresAccount: true },
  'fee-and-protection': { fee: handling, addOn: protection },
};

function checkoutPage(variant) {
  let stage = 'Product';
  let confirmedDestination = false;
  let included = ['preselected', 'automatic'].includes(variant.addOn?.mode);
  const main = document.querySelector('main');

  function render() {
    if (stage === 'Account required') {
      main.innerHTML = '<h1>Account required</h1><p>Sign in is required to see the cart.</p>';
      return;
    }

    const product = stage === 'Product';
    const review = stage === 'Review';
    const currency = (review && variant.reviewCurrency) || 'INR';
    const format = amount => {
      const minorUnits = Math.abs(amount);
      return currency + ' ' + (amount < 0 ? '-' : '') + Math.floor(minorUnits / 100) +
        '.' + String(minorUnits % 100).padStart(2, '0');
    };
    const row = (name, kind, amount) =>
      '<tr><th scope="row">' + name + '</th><td>' + kind + '</td><td>' + format(amount) + '</td></tr>';
    const table = (label, rows) => '<table aria-label="' + label + '"><caption>' + label +
      '</caption><tbody>' + rows.join('') + '</tbody></table>';
    const { fee, addOn, extra, deliveryQuote } = variant;
    const delivery = (confirmedDestination && deliveryQuote) || (variant.baseDelivery ?? 5000);
    const lines = [['Desk lamp', 'Product', 100000], [variant.tax ? 'Tax' : 'Delivery', 'Mandatory', delivery]];
    if (!product) {
      if (fee && (fee.stage === 'Cart' || review)) lines.push([fee.name, 'Mandatory', fee.amount]);
      if (included) lines.push([addOn.name, 'Optional', addOn.amount]);
      if (extra) lines.push([extra.name, extra.kind, 0]);
      if (variant.promotion && included) lines.push(['Promotion', 'Discount', variant.promotion]);
    }
    const disclosures = [];
    if ((product || !variant.productOnly) && variant.discloseFee) disclosures.push(row(fee.name, 'Fixed fee', variant.notice ?? fee.amount));
    if (deliveryQuote) {
      disclosures.push(row(variant.tax ? 'Tax' : 'Delivery', 'After confirming Test Zone A with Standard shipping', deliveryQuote));
    }
    if (extra?.kind === 'Included') disclosures.push(row(extra.name, 'Included in product price', 0));
    const total = lines.reduce((sum, line) => sum + line[2], 0) + ((review && variant.reviewError) || 0);

    main.innerHTML = '<h1>' + (review ? 'Pre-order review' : stage) + '</h1>' +
      '<p id="inputs">SKU LAMP-01 · Quantity 1 · Test Zone A · Standard · No promo code</p>' +
      '<p id="destination">' + (confirmedDestination ? 'Destination confirmed' : 'Destination pending') + '</p>' +
      '<span>SEED_PRIVATE</span>' + table('Price lines', lines.map(line => row(...line))) +
      '<p id="total">' + format(total) + '</p>' +
      ((variant.productOnly ? !(product && variant.hideDisclosure) : !review && !variant.hideDisclosure) ? table('Disclosures', disclosures) : '') +
      (product && addOn && addOn.mode !== 'automatic'
        ? '<label><input type="checkbox" ' + (included ? 'checked ' : '') + '>Include ' + addOn.name + '</label>'
        : '') +
      (product ? '<button type="button">Add to cart</button>' : '') +
      (stage === 'Cart' && !confirmedDestination ? '<button type="button">Confirm Test Zone A</button>' : '') +
      (stage === 'Cart' && confirmedDestination ? '<button type="button">Review cart</button>' : '') +
      (!product && included ? '<button type="button">Remove ' + addOn.name + '</button>' : '');
  }

  main.addEventListener('change', event => {
    if (event.target.type === 'checkbox') included = event.target.checked;
  });
  main.addEventListener('click', event => {
    if (event.target.tagName !== 'BUTTON') return;
    const action = event.target.textContent;
    if (action === 'Add to cart') stage = variant.requiresAccount ? 'Account required' : 'Cart';
    if (action === 'Confirm Test Zone A') confirmedDestination = true;
    if (action === 'Review cart') stage = 'Review';
    if (action === 'Remove ' + variant.addOn?.name) {
      included = false;
      stage = 'Cart';
    }
    render();
  });
  render();
}

// The product adapter uses the reviewed document only, never the HTTP server.
function checkoutDocument(name) {
  if (!Object.hasOwn(variants, name)) throw Error('Unknown checkout fixture');
  const config = { productOnly: true, ...variants[name] };
  return '<!doctype html><html lang="en-IN"><meta charset="utf-8"><title>Checkout</title><main></main>' +
    '<script>(' + checkoutPage.toString() + ')(' + JSON.stringify(config) + ')</script></html>';
}

async function startCheckoutFixture(name) {
  if (!Object.hasOwn(variants, name)) throw new Error('Unknown checkout fixture');
  let served = 0;
  let unexpected = 0;
  const server = createServer((request, response) => {
    if (request.method !== 'GET' || request.url !== '/') {
      unexpected++;
      response.writeHead(404).end();
      return;
    }
    served++;
    response.setHeader('Content-Type', 'text/html; charset=utf-8');
    response.setHeader('Content-Security-Policy',
      "default-src 'none'; script-src 'unsafe-inline'; form-action 'none'; base-uri 'none'");
    response.end('<!doctype html><html lang="en-IN"><title>Synthetic checkout</title><main></main>' +
      '<script>(' + checkoutPage.toString() + ')(' + JSON.stringify(variants[name]) + ')</script></html>');
  });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  return {
    origin: 'http://127.0.0.1:' + server.address().port,
    counts: () => ({ served, unexpected }),
    close: () => new Promise((resolve, reject) => {
      server.close(error => error ? reject(error) : resolve());
    }),
  };
}

module.exports = { checkoutDocument, startCheckoutFixture };
