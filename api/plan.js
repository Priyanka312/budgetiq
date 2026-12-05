// POST /api/plan — runs the BudgetIQ workflow and returns cart options.
import { runPlan, InputError } from '../lib/pipeline.js';

// Best-effort limit per visitor so a public trial can't run up API costs.
const hits = new Map();
const LIMIT = Number(process.env.RATE_LIMIT_PER_HOUR || 30);

function limited(ip) {
  const now = Date.now();
  const recent = (hits.get(ip) || []).filter((t) => now - t < 3_600_000);
  recent.push(now);
  hits.set(ip, recent);
  return recent.length > LIMIT;
}

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ error: 'Use POST.' });
  }
  const ip = String(req.headers['x-forwarded-for'] || req.socket?.remoteAddress || 'local').split(',')[0].trim();
  if (limited(ip)) return res.status(429).json({ error: 'Too many searches for now. Please try again in an hour.' });

  try {
    const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {});
    const result = await runPlan(body);
    return res.status(200).json(result);
  } catch (err) {
    if (err instanceof InputError) return res.status(400).json({ error: err.message });
    console.error('plan failed:', err);
    return res.status(502).json({ error: 'Our agents could not reach the store right now. Please try again.' });
  }
}
