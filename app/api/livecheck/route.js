// GET /api/livecheck?full=1 — runs a real lookup to confirm the store connection works.
import { krogerEnabled, krogerStores, krogerSearch } from '../../../lib/kroger.js';
import { runPlan } from '../../../lib/pipeline.js';

export const dynamic = 'force-dynamic';

export async function GET(request) {
  const q = new URL(request.url).searchParams;
  const zip = /^\d{5}$/.test(q.get('zip') || '') ? q.get('zip') : (process.env.DEFAULT_ZIP || '45202');
  let step = 'keys';
  try {
    if (q.get('n8n')) {
      // Sends one test search to the n8n workflow and reports whether n8n answered.
      step = 'n8n';
      if (!process.env.N8N_WEBHOOK_URL) return Response.json({ ok: false, step, error: 'N8N_WEBHOOK_URL not set' });
      const t = Date.now();
      const res = await fetch(process.env.N8N_WEBHOOK_URL, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ budget: 40, items: ['rice', 'milk', 'eggs'] }),
        signal: AbortSignal.timeout(25_000)
      });
      const text = await res.text();
      let j = null; try { j = JSON.parse(text); } catch { /* not JSON */ }
      const d = Array.isArray(j) ? j[0] : j;
      return Response.json({
        ok: res.ok && Boolean(d?.steps), n8nStatus: res.status, seconds: (Date.now() - t) / 1000,
        orchestrator: d?.orchestrator ?? null, prices: d?.mode?.prices ?? null,
        options: (d?.options || []).map((o) => `${o.label}: $${o.total}`),
        error: res.ok ? (d?.error || null) : text.slice(0, 300)
      });
    }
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
