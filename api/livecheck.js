// GET /api/livecheck?zip=45202 — runs one real Kroger lookup to confirm the connection works.
import { krogerEnabled, krogerStores, krogerSearch } from '../lib/kroger.js';

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (!krogerEnabled()) return res.status(200).json({ ok: false, step: 'keys', error: 'Kroger keys not found' });
  const zip = /^\d{5}$/.test(String(req.query?.zip || '')) ? req.query.zip : '45202';
  let step = 'stores';
  try {
    const stores = await krogerStores(zip);
    if (!stores.length) return res.status(200).json({ ok: false, step, zip, error: 'No stores near this ZIP' });
    step = 'products';
    const hits = await krogerSearch(stores[0].id, { id: 'milk', label: 'Milk', term: 'whole milk gallon', avoid: [] });
    return res.status(200).json({
      ok: true, zip,
      stores: stores.map((s) => `${s.name} (${s.distance})`),
      milkAtFirstStore: hits.slice(0, 5).map((p) => `${p.name} | ${p.size} | $${p.price}`)
    });
  } catch (err) {
    return res.status(200).json({ ok: false, step, zip, error: String(err.message || err) });
  }
}
