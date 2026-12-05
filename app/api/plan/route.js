// POST /api/plan — runs the BudgetIQ workflow and returns cart options.
// If N8N_WEBHOOK_URL is set, the request is routed through the n8n workflow,
// which calls back here with the x-budgetiq-direct header. If n8n fails, we run directly.
import { runPlan, InputError } from '../../../lib/pipeline.js';

export const dynamic = 'force-dynamic';
export const maxDuration = 30;

const hits = new Map();
const LIMIT = Number(process.env.RATE_LIMIT_PER_HOUR || 30);
function limited(ip) {
  const now = Date.now();
  const recent = (hits.get(ip) || []).filter((t) => now - t < 3_600_000);
  recent.push(now);
  hits.set(ip, recent);
  return recent.length > LIMIT;
}

async function viaN8n(body) {
  const res = await fetch(process.env.N8N_WEBHOOK_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(20_000)
  });
  if (!res.ok) throw new Error(`n8n returned ${res.status}`);
  const j = await res.json();
  const data = Array.isArray(j) ? j[0] : j; // n8n sometimes wraps the body in an array
  if (!data?.steps || !data?.request) throw new Error('n8n returned an unexpected shape');
  return { ...data, orchestrator: 'n8n' };
}

export async function POST(request) {
  const direct = request.headers.get('x-budgetiq-direct') === '1';
  const ip = (request.headers.get('x-forwarded-for') || 'local').split(',')[0].trim();
  if (!direct && limited(ip)) {
    return Response.json({ error: 'Too many searches for now. Please try again in an hour.' }, { status: 429 });
  }

  let body;
  try { body = await request.json(); } catch { body = {}; }

  try {
    if (!direct && process.env.N8N_WEBHOOK_URL) {
      try {
        return Response.json(await viaN8n(body));
      } catch (err) {
        console.error('n8n route failed, running directly:', err.message);
      }
    }
    return Response.json({ ...(await runPlan(body)), orchestrator: 'app' });
  } catch (err) {
    if (err instanceof InputError) return Response.json({ error: err.message }, { status: 400 });
    console.error('plan failed:', err);
    return Response.json({ error: 'Our agents could not reach the store right now. Please try again.' }, { status: 502 });
  }
}
