// GET /api/livecheck?full=1 — runs a real lookup to confirm the store connection works.
import { krogerEnabled, krogerStores, krogerSearch } from '../../../lib/kroger.js';
import { runPlan } from '../../../lib/pipeline.js';

export const dynamic = 'force-dynamic';

export async function GET(request) {
  const q = new URL(request.url).searchParams;
  const zip = /^\d{5}$/.test(q.get('zip') || '') ? q.get('zip') : (process.env.DEFAULT_ZIP || '45202');
  let step = 'keys';
  try {
    if (q.get('full')) {
      step = 'full search';
      const t = Date.now();
      const r = await runPlan({ budget: Number(q.get('budget') || 40), zip, items: ['rice', 'lentils', 'milk', 'onions', 'eggs', 'bread'] });
      return Response.json({
        ok: true, zip, seconds: (Date.now() - t) / 1000, prices: r.mode.prices,
        steps: r.steps.map((s) => `${s.title}: ${s.detail}`),
        options: r.options.map((o) => ({ label: o.label, total: o.total, stores: o.stores.map((s) => s.name) }))
      });
    }
    if (!krogerEnabled()) return Response.json({ ok: false, step, error: 'Kroger keys not found' });
    step = 'stores';
    const stores = await krogerStores(zip);
    if (!stores.length) return Response.json({ ok: false, step, zip, error: 'No stores near this ZIP' });
    step = 'products';
    const hits = await krogerSearch(stores[0].id, { id: 'milk', label: 'Milk', term: 'whole milk gallon', avoid: [] });
    return Response.json({
      ok: true, zip,
      stores: stores.map((s) => `${s.name} (${s.distance})`),
      milkAtFirstStore: hits.slice(0, 5).map((p) => `${p.name} | ${p.size} | $${p.price}`)
    });
  } catch (err) {
    return Response.json({ ok: false, step, zip, error: String(err.message || err) });
  }
}
