// POST /api/plan — runs the BudgetIQ workflow and returns cart options.
// If N8N_WEBHOOK_URL is set, the request is routed through the n8n workflow,
// which calls back here with the x-budgetiq-direct header (value: N8N_SHARED_SECRET, or 1).
// If n8n fails or times out, we run the workflow directly so the site keeps working.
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
  // n8n calls back with this header so the request isn't sent to n8n again.
  // With N8N_SHARED_SECRET set, only n8n (which knows the secret) can skip the rate limit.
  const secret = process.env.N8N_SHARED_SECRET;
  const hdr = request.headers.get('x-budgetiq-direct');
  const direct = Boolean(hdr) && (secret ? hdr === secret : hdr === '1');
  const trusted = direct && Boolean(secret);
  const ip = (request.headers.get('x-forwarded-for') || 'local').split(',')[0].trim();
  if (!trusted && limited(ip)) {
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
