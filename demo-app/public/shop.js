import { PRODUCTS } from './catalog.mjs';
import { discountPercent, priceCart, unitPrice } from './pricing.mjs';
import { SHOP_FLAGS } from './shop-flags.mjs';

const POLL_MS = 2000;
// Other shoppers check out every few seconds, so an incident shows up as failing orders.
const SHOPPER_MS = 3000;
// A short window, so the shop looks healthy again within seconds of a kill switch.
const HEALTH_WINDOW_MS = 15_000;
const ORDERS_SHOWN = 8;
const CHANGES_SHOWN = 8;
const DEFAULT_BANNER = 'Winter sale on fresh roasts';
// Opening index.html straight from disk or a static server (like Live Server) has no /state to read.
const SERVER_DOWN =
  'The demo shop server is not running. Start it with npm run demo, then open http://localhost:3000.';

const money = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });
const clock = new Intl.DateTimeFormat('en-GB', { timeStyle: 'medium' });

const shop = {
  flags: null,
  error: null,
  checkedAt: null,
  cart: [
    { id: 'house-blend', quantity: 1 },
    { id: 'mug', quantity: 1 },
  ],
  orders: [],
  changes: [],
  changedNow: new Set(),
};

const byId = (id) => document.getElementById(id);

// Builds an element; strings become text, never HTML, because flag values come from outside.
function el(tag, props = {}, ...children) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(props)) {
    if (key === 'class') node.className = value;
    else if (key.startsWith('on')) node.addEventListener(key.slice(2), value);
    else node.setAttribute(key, value);
  }
  for (const child of children.flat()) {
    if (child === null || child === undefined || child === false) continue;
    node.append(child instanceof Node ? child : String(child));
  }
  return node;
}

const isOn = (name) => Boolean(shop.flags?.[name]?.enabled);

function render() {
  const closed = isOn('maintenance_mode');
  byId('setup').hidden = !shop.error;
  byId('setup-detail').textContent = shop.error ?? '';
  byId('maintenance').hidden = !closed;
  byId('shop').hidden = closed;
  renderBanner();
  renderProducts();
  renderCart();
  renderHealth();
  renderFlags();
  renderChanges();
}

function renderBanner() {
  const banner = byId('banner');
  banner.hidden = !isOn('holiday_banner');
  banner.textContent = shop.flags?.holiday_banner?.value ?? DEFAULT_BANNER;
}

function renderProducts() {
  const flags = shop.flags ?? {};
  const percent = discountPercent(flags);
  byId('products').replaceChildren(
    ...PRODUCTS.map((product) => {
      const price = unitPrice(product, flags);
      const onSale = price < product.price;
      return el(
        'article',
        { class: 'product' },
        el('div', { class: 'product-art', 'aria-hidden': 'true' }, product.art),
        el('div', { class: 'product-name' }, product.name),
        el('div', { class: 'muted' }, product.detail),
        isOn('product_reviews') &&
          el(
            'div',
            { class: 'reviews' },
            `${stars(product.rating)} ${product.rating} (${product.reviews} reviews)`,
          ),
        el(
          'div',
          { class: 'price' },
          money.format(price),
          onSale && el('span', { class: 'was' }, money.format(product.price)),
          onSale && el('span', { class: 'sale' }, `-${percent}%`),
        ),
        el('button', { type: 'button', onclick: () => addToCart(product.id) }, 'Add to cart'),
      );
    }),
  );
}

function stars(rating) {
  const full = Math.round(rating);
  return '★'.repeat(full) + '☆'.repeat(5 - full);
}

function renderCart() {
  const priced = priceCart(shop.cart, shop.flags ?? {});
  const count = shop.cart.reduce((total, line) => total + line.quantity, 0);
  byId('cart-count').textContent = String(count);
  byId('cart-lines').replaceChildren(
    ...(priced.lines.length === 0
      ? [el('li', { class: 'muted' }, 'Your cart is empty.')]
      : priced.lines.map((line) =>
          el(
            'li',
            {},
            el('span', { class: 'line-name' }, `${line.quantity} × ${line.product.name}`),
            el('span', {}, money.format(line.total)),
            el(
              'button',
              {
                type: 'button',
                'aria-label': `Remove one ${line.product.name}`,
                onclick: () => removeFromCart(line.product.id),
              },
              '−',
            ),
          ),
        )),
  );
  const rows = [
    ['Subtotal', money.format(priced.subtotal)],
    priced.savings > 0 && ['Sale savings', `−${money.format(priced.savings)}`],
    [
      'Shipping',
      priced.shipping === 0 && priced.lines.length > 0 ? 'Free' : money.format(priced.shipping),
    ],
    ['Total', money.format(priced.total), 'grand'],
  ].filter(Boolean);
  byId('cart-totals').replaceChildren(
    ...rows.flatMap(([label, value, extra]) => [
      el('dt', { class: extra ?? '' }, label),
      el('dd', { class: extra ?? '' }, value),
    ]),
  );
  byId('place-order').disabled = priced.lines.length === 0 || !shop.flags;
}

function renderHealth() {
  const recent = shop.orders.filter((order) => Date.now() - order.at < HEALTH_WINDOW_MS);
  const failed = recent.filter((order) => !order.ok).length;
  const health = byId('health');
  if (recent.length === 0) {
    health.className = 'health unknown';
    health.textContent = 'Waiting for orders';
    byId('health-detail').textContent = '';
  } else if (failed === 0) {
    health.className = 'health ok';
    health.textContent = 'Checkout healthy';
    byId('health-detail').textContent =
      `Last 15 seconds: ${recent.length} orders paid, none failed.`;
  } else {
    health.className = 'health bad';
    health.textContent = `Checkout failing: ${Math.round((failed / recent.length) * 100)}% of orders`;
    byId('health-detail').textContent =
      `Last 15 seconds: ${recent.length - failed} paid, ${failed} failed.`;
  }
  byId('orders').replaceChildren(
    ...shop.orders
      .slice(0, ORDERS_SHOWN)
      .map((order) =>
        el(
          'li',
          {},
          el('span', {}, `${clock.format(order.at)} · ${order.who}`),
          el(
            'span',
            { class: order.ok ? 'ok' : 'bad' },
            order.ok ? `Paid ${order.order}` : 'Failed',
          ),
        ),
      ),
  );
}

function renderFlags() {
  byId('flag-rows').replaceChildren(
    ...SHOP_FLAGS.map(({ name, description }) => {
      const flag = shop.flags?.[name];
      const state = !flag ? '?' : !flag.found ? 'missing' : flag.enabled ? 'on' : 'off';
      return el(
        'tr',
        { class: shop.changedNow.has(name) ? 'changed' : '' },
        el('td', {}, el('code', {}, name)),
        el('td', {}, el('span', { class: `pill ${state === '?' ? 'off' : state}` }, state)),
        el('td', {}, flag?.value ?? ''),
        el(
          'td',
          { class: 'muted' },
          flag && !flag.found ? 'Not in Flagsmith yet. Create it in the dashboard.' : description,
        ),
      );
    }),
  );
  byId('checked').textContent = shop.checkedAt
    ? `Last read from Flagsmith at ${clock.format(new Date(shop.checkedAt))}.`
    : '';
}

function renderChanges() {
  byId('changes').replaceChildren(
    ...(shop.changes.length === 0
      ? [el('li', { class: 'muted' }, 'No changes yet. Try /flag on new_checkout development.')]
      : shop.changes
          .slice(0, CHANGES_SHOWN)
          .map((change) =>
            el(
              'li',
              {},
              el('span', {}, change.text),
              el('span', { class: 'muted' }, clock.format(change.at)),
            ),
          )),
  );
}

// Compares two readings, so a change made from chat shows up here as it happens.
function describeChanges(before, after) {
  if (!before || !after) return [];
  return SHOP_FLAGS.flatMap(({ name }) => {
    const was = before[name];
    const now = after[name];
    if (!was || !now) return [];
    if (was.enabled !== now.enabled)
      return [{ name, text: `${name} turned ${now.enabled ? 'on' : 'off'}` }];
    if (was.value !== now.value) return [{ name, text: `${name} value: ${now.value ?? '(none)'}` }];
    return [];
  });
}

async function poll() {
  try {
    const state = await (await fetch('/state')).json();
    const changes = describeChanges(shop.flags, state.flags);
    shop.error = state.error ?? null;
    shop.checkedAt = state.checkedAt ?? null;
    if (state.flags) shop.flags = state.flags;
    shop.changedNow = new Set(changes.map((change) => change.name));
    shop.changes.unshift(...changes.map((change) => ({ ...change, at: new Date() })));
    if (changes.length > 0) toast(changes.map((change) => change.text).join(' · '));
  } catch {
    shop.error = SERVER_DOWN;
  }
  render();
}

async function placeOrder(who) {
  try {
    const response = await fetch('/checkout', { method: 'POST' });
    const result = await response.json();
    return {
      at: new Date(),
      who,
      ok: Boolean(result.ok),
      order: result.order,
      error: result.error,
    };
  } catch {
    return { at: new Date(), who, ok: false, error: SERVER_DOWN };
  }
}

async function customerCheckout() {
  const button = byId('place-order');
  button.disabled = true;
  const total = priceCart(shop.cart, shop.flags ?? {}).total;
  const order = await placeOrder('you');
  recordOrder(order);
  const result = byId('order-result');
  result.hidden = false;
  result.className = `order-result ${order.ok ? 'ok' : 'bad'}`;
  result.textContent = order.ok
    ? `Order ${order.order} confirmed. ${money.format(total)} charged. Thank you!`
    : order.error;
  render();
}

const SHOPPERS = ['Amara', 'Bilal', 'Chen', 'Dana', 'Elif', 'Farah', 'Gus', 'Hina', 'Ivan', 'Jo'];

async function simulatedShopper() {
  if (!byId('traffic-toggle').checked || !shop.flags) return;
  const who = SHOPPERS[Math.floor(Math.random() * SHOPPERS.length)];
  recordOrder(await placeOrder(who));
  renderHealth();
}

function recordOrder(order) {
  shop.orders.unshift(order);
  shop.orders.length = Math.min(shop.orders.length, 100);
}

function addToCart(id) {
  const line = shop.cart.find((item) => item.id === id);
  if (line) line.quantity += 1;
  else shop.cart.push({ id, quantity: 1 });
  renderCart();
}

function removeFromCart(id) {
  const line = shop.cart.find((item) => item.id === id);
  if (line) line.quantity -= 1;
  shop.cart = shop.cart.filter((item) => item.quantity > 0);
  renderCart();
}

let toastTimer = null;
function toast(text) {
  const node = byId('toast');
  node.textContent = `Flagsmith: ${text}`;
  node.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    node.hidden = true;
  }, 4000);
}

byId('place-order').addEventListener('click', customerCheckout);
byId('traffic-toggle').addEventListener('change', renderHealth);
poll();
setInterval(poll, POLL_MS);
setInterval(simulatedShopper, SHOPPER_MS);
