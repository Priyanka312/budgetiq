// GET /api/essentials — the pickable item list and which data mode is active.
import { ESSENTIALS } from '../lib/essentials.js';
import { krogerEnabled } from '../lib/kroger.js';
import { claudeEnabled } from '../lib/matcher.js';

export default function handler(req, res) {
  res.setHeader('Cache-Control', 's-maxage=3600');
  res.status(200).json({
    groups: ESSENTIALS.map((g) => ({ group: g.group, items: g.items.map(({ id, label }) => ({ id, label })) })),
    mode: { prices: krogerEnabled() ? 'live' : 'sample', matcher: claudeEnabled() ? 'claude' : 'rules' }
  });
}
