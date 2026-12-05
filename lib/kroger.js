// Kroger Public API client (product + location search, no user login).
// Needs KROGER_CLIENT_ID and KROGER_CLIENT_SECRET from developer.kroger.com.

// Production by default; set KROGER_API_BASE=https://api-ce.kroger.com/v1 for a certification-environment app.
const BASE = process.env.KROGER_API_BASE || 'https://api.kroger.com/v1';
let cached = { token: null, expires: 0 };

export function krogerEnabled() {
  return Boolean(process.env.KROGER_CLIENT_ID && process.env.KROGER_CLIENT_SECRET);
}

async function token() {
  if (cached.token && Date.now() < cached.expires - 60_000) return cached.token;
  const basic = Buffer.from(`${process.env.KROGER_CLIENT_ID}:${process.env.KROGER_CLIENT_SECRET}`).toString('base64');
  const res = await fetch(`${BASE}/connect/oauth2/token`, {
    method: 'POST',
    headers: { Authorization: `Basic ${basic}`, 'Content-Type': 'application/x-www-form-urlencoded' },
    body: 'grant_type=client_credentials&scope=product.compact'
  });
  if (!res.ok) throw new Error(`Kroger sign-in failed (${res.status})`);
  const j = await res.json();
  cached = { token: j.access_token, expires: Date.now() + j.expires_in * 1000 };
  return cached.token;
}

async function get(path) {
  const res = await fetch(BASE + path, { headers: { Authorization: `Bearer ${await token()}`, Accept: 'application/json' } });
  if (!res.ok) throw new Error(`Kroger request failed (${res.status})`);
  return res.json();
}

// Kroger's location list includes internal sites (warehouses, "spokes", forecast sheds); skip them.
const NOT_A_STORE = /shed|spoke|unused|trans\b|fulfil|warehouse|distribution|pickup only|test|office/i;

export async function krogerStores(zip, limit = 3) {
  const fee = Number(process.env.DELIVERY_FEE_ESTIMATE || 9.95);
  const j = await get(`/locations?filter.zipCode.near=${encodeURIComponent(zip)}&filter.radiusInMiles=50&filter.limit=15`);
  return (j.data || [])
    .filter((l) => !NOT_A_STORE.test(l.name || ''))
    .slice(0, limit)
    .map((l) => ({
      id: l.locationId,
      name: `${l.name}`,
      distance: [l.address?.addressLine1, l.address?.city].filter(Boolean).join(', '),
      deliveryFee: fee
    }));
}

export async function krogerSearch(locationId, item, limit = 12) {
  const j = await get(`/products?filter.term=${encodeURIComponent(item.term)}&filter.locationId=${locationId}&filter.limit=${limit}`);
  const rows = [];
  for (const p of j.data || []) {
    const it = (p.items || [])[0];
    const price = it?.price ? (it.price.promo > 0 ? it.price.promo : it.price.regular) : null;
    if (!price) continue; // not sold at this store
    rows.push({ productId: p.productId, name: p.description, brand: p.brand, size: it.size || '', price });
  }
  // No quality label from Kroger: rank by price within the item (cheapest = tier 1).
  const sorted = [...rows].sort((a, b) => a.price - b.price);
  sorted.forEach((r, i) => { r.tier = 1 + Math.floor((i / Math.max(1, sorted.length - 1)) * 2); });
  return rows;
}
