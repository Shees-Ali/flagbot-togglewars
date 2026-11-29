// The flags the demo shop reads. Create any that are missing in the Flagsmith dashboard; new flags start off.
export const SHOP_FLAGS = [
  {
    name: 'new_checkout',
    description: 'New checkout flow. The buggy release: while it is on, payments fail.',
    initialValue: null,
  },
  {
    name: 'holiday_banner',
    description: 'Promo banner at the top of the shop. The value is the banner text.',
    initialValue: 'Winter sale: fresh roasts at a lower price this week',
  },
  {
    name: 'discount_percent',
    description: 'Sale on coffee beans. The value is the discount in percent.',
    initialValue: '20',
  },
  {
    name: 'free_shipping',
    description: 'Free shipping on every order.',
    initialValue: null,
  },
  {
    name: 'product_reviews',
    description: 'Star ratings and review counts on products.',
    initialValue: null,
  },
  {
    name: 'maintenance_mode',
    description: 'Closes the shop with a maintenance page.',
    initialValue: null,
  },
];

// Flagsmith returns every flag in the environment; the shop keeps its own and marks missing ones.
export function toShopFlags(rawFlags) {
  const byName = new Map(rawFlags.map((flag) => [flag.feature.name, flag]));
  return Object.fromEntries(
    SHOP_FLAGS.map(({ name }) => {
      const raw = byName.get(name);
      if (!raw) return [name, { found: false, enabled: false, value: null }];
      return [
        name,
        { found: true, enabled: Boolean(raw.enabled), value: toText(raw.feature_state_value) },
      ];
    }),
  );
}

// Flagsmith sends values as strings, numbers or booleans; the shop only ever needs text.
function toText(value) {
  return value === null || value === undefined || value === '' ? null : String(value);
}
