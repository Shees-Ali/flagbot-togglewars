import { findProduct } from './catalog.mjs';

export const SHIPPING_COST = 4.99;
// A typo like 200 in Flagsmith must not make the shop pay customers.
const MAX_DISCOUNT = 90;

// The sale applies only while the flag is on and its value is a sensible percent.
export function discountPercent(flags) {
  const flag = flags.discount_percent;
  if (!flag?.enabled) return 0;
  const percent = Number(flag.value);
  return Number.isFinite(percent) && percent > 0 ? Math.min(percent, MAX_DISCOUNT) : 0;
}

export function unitPrice(product, flags) {
  if (product.category !== 'beans') return product.price;
  return roundCents(product.price * (1 - discountPercent(flags) / 100));
}

// cart is a list of { id, quantity }; unknown products and empty lines are left out.
export function priceCart(cart, flags) {
  const lines = cart.flatMap(({ id, quantity }) => {
    const product = findProduct(id);
    if (!product || quantity <= 0) return [];
    const unit = unitPrice(product, flags);
    return [{ product, quantity, unit, total: roundCents(unit * quantity) }];
  });
  const listPrice = sum(lines.map((line) => line.product.price * line.quantity));
  const subtotal = sum(lines.map((line) => line.total));
  const shipping = lines.length === 0 || flags.free_shipping?.enabled ? 0 : SHIPPING_COST;
  return {
    lines,
    savings: roundCents(listPrice - subtotal),
    subtotal: roundCents(subtotal),
    shipping,
    total: roundCents(subtotal + shipping),
  };
}

function sum(values) {
  return values.reduce((total, value) => total + value, 0);
}

function roundCents(amount) {
  return Math.round(amount * 100) / 100;
}
