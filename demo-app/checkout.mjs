// The new checkout is the buggy release, so while it is on every payment fails, like a real incident.
export function checkoutResult(flags, orderNumber) {
  if (flags.maintenance_mode?.enabled) {
    return { status: 503, body: { ok: false, error: 'The shop is closed for maintenance.' } };
  }
  if (flags.new_checkout?.enabled) {
    return {
      status: 500,
      body: {
        ok: false,
        error: 'Payment failed: checkout-v2 could not reach the payment provider (HTTP 500).',
      },
    };
  }
  return { status: 200, body: { ok: true, order: `#${orderNumber}` } };
}
