// Sample price data, used when no Kroger keys are configured.
// Three made-up stores with realistic US grocery prices (late 2026).
// tier: 1 = basic/store brand, 2 = mid/name brand, 3 = premium/organic.

export const SAMPLE_STORES = [
  { id: 'freshmart', name: 'FreshMart (sample)', distance: '1.2 mi', deliveryFee: 3.99, factor: 1.0, missing: [] },
  { id: 'valuegrocer', name: 'ValueGrocer (sample)', distance: '2.6 mi', deliveryFee: 2.99, factor: 0.93, missing: ['yogurt', 'tea'] },
  { id: 'greenleaf', name: 'GreenLeaf Market (sample)', distance: '3.4 mi', deliveryFee: 4.99, factor: 1.12, missing: [] }
];

// [name, size, basePrice, tier]
const P = {
  rice: [['Store-brand long grain white rice', '5 lb', 5.99, 1], ['Long grain enriched rice', '2 lb', 3.29, 2], ['Basmati rice', '5 lb', 9.99, 3], ['Brown rice cakes', '4.5 oz', 2.99, 1]],
  flour: [['Store-brand all purpose flour', '5 lb', 3.19, 1], ['Unbleached all purpose flour', '5 lb', 4.49, 2], ['Organic all purpose flour', '5 lb', 6.99, 3]],
  pasta: [['Store-brand spaghetti', '1 lb', 1.29, 1], ['Spaghetti pasta', '1 lb', 1.99, 2], ['Bronze-cut spaghetti', '1 lb', 3.99, 3]],
  bread: [['White sandwich bread', '20 oz', 2.49, 1], ['Wheat sandwich bread', '20 oz', 3.29, 2], ['Whole grain bread', '24 oz', 4.99, 3]],
  oats: [['Store-brand old fashioned oats', '42 oz', 4.29, 1], ['Old fashioned oats', '18 oz', 3.99, 2], ['Organic rolled oats', '32 oz', 6.49, 3]],
  lentils: [['Store-brand brown lentils', '2 lb', 3.49, 1], ['Red lentils', '1 lb', 2.79, 2], ['Organic brown lentils', '2 lb', 5.49, 3], ['Lentil chips', '4 oz', 3.49, 2]],
  eggs: [['Large white eggs', '18 ct', 4.49, 1], ['Large brown eggs', '12 ct', 3.99, 2], ['Free-range large eggs', '12 ct', 5.29, 3]],
  chickpeas: [['Store-brand chickpeas', '15.5 oz', 0.99, 1], ['Garbanzo beans', '15.5 oz', 1.49, 2], ['Organic chickpeas', '15 oz', 2.29, 3], ['Classic hummus', '10 oz', 3.99, 2]],
  chicken: [['Chicken breast, family pack', '3 lb', 8.97, 1], ['Boneless chicken breast', '1.5 lb', 6.49, 2], ['Organic chicken breast', '1.25 lb', 9.99, 3]],
  beans: [['Store-brand black beans', '15 oz', 0.89, 1], ['Black beans', '15 oz', 1.39, 2], ['Organic black beans', '15 oz', 2.19, 3]],
  milk: [['Store-brand whole milk', '1 gal', 3.29, 1], ['Whole milk', '1 gal', 4.29, 2], ['Organic whole milk', '1 gal', 6.49, 3], ['Chocolate milk', '1/2 gal', 3.49, 2]],
  yogurt: [['Store-brand plain yogurt', '32 oz', 2.99, 1], ['Plain Greek yogurt', '32 oz', 5.49, 2], ['Organic plain yogurt', '32 oz', 5.99, 3]],
  butter: [['Store-brand salted butter', '1 lb', 3.99, 1], ['Salted butter', '1 lb', 4.99, 2], ['Grass-fed salted butter', '8 oz', 4.49, 3], ['Peanut butter', '16 oz', 2.99, 1]],
  cheese: [['Store-brand cheddar block', '8 oz', 2.49, 1], ['Sharp cheddar block', '8 oz', 3.49, 2], ['Aged white cheddar', '7 oz', 5.99, 3]],
  onions: [['Yellow onions, bagged', '3 lb', 2.99, 1], ['Sweet onions', '2 lb', 3.49, 2], ['Organic yellow onions', '2 lb', 3.99, 3]],
  potatoes: [['Russet potatoes, bagged', '5 lb', 3.99, 1], ['Yukon gold potatoes', '3 lb', 4.29, 2], ['Organic russet potatoes', '5 lb', 6.99, 3]],
  tomatoes: [['Roma tomatoes', '1 lb', 1.49, 1], ['Tomatoes on the vine', '1 lb', 2.49, 2], ['Organic heirloom tomatoes', '1 lb', 4.99, 3], ['Tomato paste', '6 oz', 0.89, 1]],
  bananas: [['Bananas', '2 lb', 1.18, 1], ['Organic bananas', '2 lb', 1.78, 3]],
  garlic: [['Fresh garlic', '3 ct', 1.49, 1], ['Peeled garlic cloves', '6 oz', 2.99, 2], ['Organic garlic', '2 ct', 1.99, 3]],
  oil: [['Store-brand vegetable oil', '48 oz', 3.99, 1], ['Canola oil', '48 oz', 4.99, 2], ['Extra virgin olive oil', '17 oz', 8.99, 3]],
  sugar: [['Store-brand granulated sugar', '4 lb', 3.49, 1], ['Pure cane sugar', '4 lb', 4.29, 2], ['Organic cane sugar', '2 lb', 4.99, 3]],
  salt: [['Iodized table salt', '26 oz', 0.99, 1], ['Kosher salt', '3 lb', 3.49, 2], ['Sea salt grinder', '4 oz', 3.99, 3]],
  tea: [['Store-brand black tea bags', '100 ct', 3.49, 1], ['Black tea bags', '100 ct', 4.99, 2], ['Organic English breakfast tea', '20 ct', 4.79, 3]],
  spices: [['Store-brand ground cumin', '2.5 oz', 1.99, 1], ['Ground cumin', '1.5 oz', 3.49, 2], ['Organic ground cumin', '1.9 oz', 5.49, 3]]
};

// Small deterministic price wobble so stores differ item by item.
function wobble(storeId, itemId, i) {
  let h = 0;
  for (const c of storeId + itemId + i) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return 0.92 + (h % 17) / 100; // 0.92 – 1.08
}

const round = (n) => Math.round(n * 100) / 100;

export function sampleStores() {
  return SAMPLE_STORES.map(({ factor, missing, ...s }) => s);
}

// Search one sample store for one item. Free-text items get a generic hit.
export function sampleSearch(storeId, item) {
  const store = SAMPLE_STORES.find((s) => s.id === storeId);
  if (!store || store.missing.includes(item.id)) return [];
  const rows = P[item.id] || [[`${item.label} (store brand)`, '1 ct', 2.99, 1], [`${item.label} (name brand)`, '1 ct', 4.49, 2]];
  return rows.map(([name, size, base, tier], i) => ({
    productId: `${storeId}-${item.id}-${i}`,
    name, size, tier,
    price: round(base * store.factor * wobble(storeId, item.id, i))
  }));
}
