// What the shop sells. Beans are the category the discount_percent flag puts on sale.
export const PRODUCTS = [
  {
    id: 'house-blend',
    name: 'House Blend',
    detail: 'Medium roast · 250 g',
    category: 'beans',
    price: 14,
    rating: 4.7,
    reviews: 312,
    art: '☕',
  },
  {
    id: 'ethiopia',
    name: 'Ethiopia Yirgacheffe',
    detail: 'Light roast · 250 g',
    category: 'beans',
    price: 18.5,
    rating: 4.9,
    reviews: 128,
    art: '🌸',
  },
  {
    id: 'espresso',
    name: 'Midnight Espresso',
    detail: 'Dark roast · 500 g',
    category: 'beans',
    price: 22,
    rating: 4.6,
    reviews: 204,
    art: '🌙',
  },
  {
    id: 'mug',
    name: 'Stoneware Mug',
    detail: '350 ml · handmade',
    category: 'gear',
    price: 12,
    rating: 4.8,
    reviews: 89,
    art: '🍵',
  },
  {
    id: 'grinder',
    name: 'Hand Grinder',
    detail: 'Ceramic burrs · adjustable',
    category: 'gear',
    price: 45,
    rating: 4.5,
    reviews: 57,
    art: '⚙️',
  },
  {
    id: 'pour-over',
    name: 'Pour-over Kit',
    detail: 'Dripper, filters, carafe',
    category: 'gear',
    price: 36,
    rating: 4.7,
    reviews: 73,
    art: '💧',
  },
];

export function findProduct(id) {
  return PRODUCTS.find((product) => product.id === id) ?? null;
}
