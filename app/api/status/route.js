// GET /api/status — shows which settings the app can see (found/missing only, never the values).
export const dynamic = 'force-dynamic';

const has = (k) => Boolean(process.env[k] && String(process.env[k]).trim());

export function GET() {
  return Response.json({
    framework: 'Next.js',
    KROGER_CLIENT_ID: has('KROGER_CLIENT_ID') ? 'found' : 'missing',
    KROGER_CLIENT_SECRET: has('KROGER_CLIENT_SECRET') ? 'found' : 'missing',
    KROGER_API_BASE: process.env.KROGER_API_BASE || 'default (production)',
    DEFAULT_ZIP: process.env.DEFAULT_ZIP || '45202',
    ANTHROPIC_API_KEY: has('ANTHROPIC_API_KEY') ? 'found' : 'missing (rules matcher in use)',
    N8N_WEBHOOK_URL: has('N8N_WEBHOOK_URL') ? 'found (workflow runs through n8n)' : 'missing (workflow runs in the app)',
    prices: has('KROGER_CLIENT_ID') && has('KROGER_CLIENT_SECRET') ? 'live' : 'sample'
  }, { headers: { 'Cache-Control': 'no-store' } });
}
