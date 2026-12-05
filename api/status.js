// GET /api/status — shows which settings the app can see (yes/no only, never the values).
export default function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  const has = (k) => Boolean(process.env[k] && String(process.env[k]).trim());
  res.status(200).json({
    KROGER_CLIENT_ID: has('KROGER_CLIENT_ID') ? 'found' : 'missing',
    KROGER_CLIENT_SECRET: has('KROGER_CLIENT_SECRET') ? 'found' : 'missing',
    KROGER_API_BASE: process.env.KROGER_API_BASE || 'default (production)',
    ANTHROPIC_API_KEY: has('ANTHROPIC_API_KEY') ? 'found' : 'missing (rules matcher in use)',
    prices: has('KROGER_CLIENT_ID') && has('KROGER_CLIENT_SECRET') ? 'live' : 'sample'
  });
}
