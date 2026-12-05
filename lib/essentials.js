// The essentials users can pick on the start screen.
// `term` is what we search for in a store; `avoid` lists words that mean a
// search hit is NOT the item (e.g. "rice cakes" when the user wants rice).

export const ESSENTIALS = [
  { group: 'Grains', items: [
    { id: 'rice', label: 'Rice', term: 'long grain rice', avoid: ['cake', 'cracker', 'krispies', 'cereal', 'pudding', 'vinegar', 'noodle', 'chips', 'side'] },
    { id: 'flour', label: 'Flour', term: 'all purpose flour', avoid: ['tortilla', 'mix', 'cake'] },
    { id: 'pasta', label: 'Pasta', term: 'spaghetti pasta', avoid: ['sauce', 'salad', 'meal', 'kit'] },
    { id: 'bread', label: 'Bread', term: 'sandwich bread', avoid: ['crumbs', 'stuffing', 'mix', 'pudding'] },
    { id: 'oats', label: 'Oats', term: 'old fashioned oats', avoid: ['bar', 'cookie', 'milk', 'cereal'] }
  ]},
  { group: 'Protein', items: [
    { id: 'lentils', label: 'Lentils', term: 'dry lentils', avoid: ['chips', 'soup', 'pasta', 'snack'] },
    { id: 'eggs', label: 'Eggs', term: 'large eggs', avoid: ['noodle', 'roll', 'substitute', 'salad'] },
    { id: 'chickpeas', label: 'Chickpeas', term: 'chickpeas garbanzo beans', avoid: ['hummus', 'snack', 'pasta', 'chips'] },
    { id: 'chicken', label: 'Chicken', term: 'chicken breast', avoid: ['broth', 'soup', 'nuggets', 'seasoning', 'dog', 'cat'] },
    { id: 'beans', label: 'Beans', term: 'black beans', avoid: ['chips', 'dip', 'coffee', 'jelly'] }
  ]},
  { group: 'Dairy', items: [
    { id: 'milk', label: 'Milk', term: 'whole milk gallon', avoid: ['chocolate', 'condensed', 'evaporated', 'powder', 'coconut', 'almond', 'oat'] },
    { id: 'yogurt', label: 'Yogurt', term: 'plain yogurt', avoid: ['bar', 'pretzel', 'raisin', 'dog'] },
    { id: 'butter', label: 'Butter', term: 'salted butter', avoid: ['peanut', 'almond', 'cookie', 'popcorn', 'cracker'] },
    { id: 'cheese', label: 'Cheese', term: 'cheddar cheese', avoid: ['cracker', 'snack', 'macaroni', 'puffs', 'dip'] }
  ]},
  { group: 'Produce', items: [
    { id: 'onions', label: 'Onions', term: 'yellow onions', avoid: ['rings', 'soup', 'powder', 'dip', 'fried'] },
    { id: 'potatoes', label: 'Potatoes', term: 'russet potatoes', avoid: ['chips', 'fries', 'mashed', 'salad', 'tots'] },
    { id: 'tomatoes', label: 'Tomatoes', term: 'tomatoes', avoid: ['sauce', 'paste', 'ketchup', 'soup', 'juice', 'dried'] },
    { id: 'bananas', label: 'Bananas', term: 'bananas', avoid: ['chips', 'bread', 'pudding', 'dried'] },
    { id: 'garlic', label: 'Garlic', term: 'fresh garlic', avoid: ['powder', 'salt', 'bread', 'sauce', 'butter'] }
  ]},
  { group: 'Pantry', items: [
    { id: 'oil', label: 'Cooking oil', term: 'vegetable oil', avoid: ['spray', 'motor', 'essential'] },
    { id: 'sugar', label: 'Sugar', term: 'granulated sugar', avoid: ['free', 'cookie', 'substitute'] },
    { id: 'salt', label: 'Salt', term: 'table salt', avoid: ['garlic', 'seasoned', 'bath', 'water softener'] },
    { id: 'tea', label: 'Tea', term: 'black tea bags', avoid: ['iced tea drink', 'bottle', 'kettle'] },
    { id: 'spices', label: 'Spices', term: 'ground cumin', avoid: ['rack'] }
  ]}
];

export const ESSENTIALS_BY_ID = Object.fromEntries(
  ESSENTIALS.flatMap((g) => g.items.map((i) => [i.id, i]))
);

// Turn the user's picks (+ free-text extras) into searchable items.
export function resolveItems(ids = [], extras = []) {
  const out = [];
  const seen = new Set();
  for (const id of ids) {
    const e = ESSENTIALS_BY_ID[id];
    if (e && !seen.has(e.id)) { seen.add(e.id); out.push({ ...e, custom: false }); }
  }
  for (const raw of extras) {
    const label = String(raw || '').trim().slice(0, 40);
    if (!label) continue;
    const id = 'x-' + label.toLowerCase().replace(/[^a-z0-9]+/g, '-');
    if (seen.has(id)) continue;
    seen.add(id);
    out.push({ id, label, term: label, avoid: [], custom: true });
  }
  return out;
}
