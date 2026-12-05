// GET /api/livecheck?zip=45202 — runs one real Kroger lookup to confirm the connection works.
import { krogerEnabled, krogerStores, krogerSearch } from '../lib/kroger.js';
import { runPlan } from '../lib/pipeline.js';

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (!krogerEnabled()) return res.status(200).json({ ok: false, step: 'keys', error: 'Kroger keys not found' });
  const zip = /^\d{5}$/.test(String(req.query?.zip || '')) ? req.query.zip : '45202';
  let step = 'stores';
  try {
    if (req.query?.full) {
      step = 'full search';
      const t = Date.now();
      const r = await runPlan({ budget: Number(req.query.budget || 40), zip, items: ['rice', 'lentils', 'milk', 'onions', 'eggs', 'bread'] });
      return res.status(200).json({
        ok: true, zip, seconds: (Date.now() - t) / 1000,
        steps: r.steps.map((s) => `${s.title}: ${s.detail}`),
        notes: r.notes,
        options: r.options.map((o) => ({ label: o.label, total: o.total, stores: o.stores.map((s) => s.name), lines: o.lines.map((l) => `${l.itemLabel} -> ${l.product.name} | ${l.product.size} | $${l.product.price}`) })),
        closest: r.closest && { total: r.closest.total, overBy: r.closest.overBy }
      });
    }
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
