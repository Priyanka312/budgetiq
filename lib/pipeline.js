// The BudgetIQ workflow: read list → find stores → match products → fit budget → pick store(s).

import { resolveItems } from './essentials.js';
import { sampleStores, sampleSearch } from './catalog.js';
import { krogerEnabled, krogerStores, krogerSearch } from './kroger.js';
import { matchProducts, claudeEnabled } from './matcher.js';
import { planOptions } from './optimizer.js';

export class InputError extends Error {}

export function validate(body) {
  const budget = Number(body?.budget);
  if (!Number.isFinite(budget) || budget < 5 || budget > 1000) throw new InputError('Enter a budget between $5 and $1,000.');
  // ZIP is optional: the trial uses one fixed store area unless a ZIP is sent.
  const given = String(body?.zip ?? '').trim();
  if (given && !/^\d{5}$/.test(given)) throw new InputError('Enter a 5-digit US ZIP code.');
  const zip = given || process.env.DEFAULT_ZIP || '45202';
  const ids = Array.isArray(body?.items) ? body.items.slice(0, 30) : [];
  const extras = Array.isArray(body?.extras) ? body.extras.slice(0, 5) : [];
  const items = resolveItems(ids, extras);
  if (!items.length) throw new InputError('Pick at least one item.');
  return { budget, zip, items, allowSplit: body?.allowSplit !== false };
}

export async function runPlan(body) {
  const { budget, zip, items, allowSplit } = validate(body);
  let live = krogerEnabled();
  const steps = [];
  const t0 = Date.now();
  const step = (title, kind, detail) => steps.push({ title, kind, detail, ms: Date.now() - t0 });

  step('Reading your list', 'Plain code', `${items.length} item${items.length > 1 ? 's' : ''}, $${budget.toFixed(2)} budget, ZIP ${zip}`);

  let stores = live ? await krogerStores(zip) : sampleStores();
  let fallback = false;
  if (live && !stores.length) {
    // No Kroger-family store near this ZIP: keep the trial useful with sample prices.
    live = false;
    fallback = true;
    stores = sampleStores();
  }
  step('Finding stores near you', 'Store API', fallback
    ? `No Kroger-family store within 50 miles of ${zip}; using sample stores instead`
    : `${stores.length} store${stores.length > 1 ? 's' : ''}: ${stores.map((s) => s.name).join(', ')}`);

  const offers = {};
  let checked = 0;
  const droppedNames = [];
  let matcher = 'rules';
  await Promise.all(stores.map(async (s) => {
    offers[s.id] = {};
    await Promise.all(items.map(async (item) => {
      const found = live ? await krogerSearch(s.id, item) : sampleSearch(s.id, item);
      checked += found.length;
      const m = await matchProducts(item, found);
      if (m.by === 'claude') matcher = 'claude';
      offers[s.id][item.id] = m.kept;
      for (const p of m.dropped) if (droppedNames.length < 3 && !droppedNames.includes(p.name)) droppedNames.push(p.name);
    }));
  }));
  step('Matching real products', matcher === 'claude' ? 'AI agent' : 'Rules (AI off)',
    `${checked} products checked` + (droppedNames.length ? `; skipped ${droppedNames.join(', ')}` : ''));

  const plan = planOptions({
    stores, items, offers, budget,
    allowSplit, splitMinSaving: Number(process.env.SPLIT_MIN_SAVING || 3)
  });
  const fits = plan.options.length;
  step('Fitting your budget', 'Optimizer', fits
    ? `${fits} cart${fits > 1 ? 's' : ''} fit $${budget.toFixed(2)}`
    : `No cart fits; cheapest is $${plan.closest?.total.toFixed(2) ?? '—'}`);

  const splitNote = plan.options.some((o) => o.kind === 'split')
    ? 'Splitting across 2 stores saves enough to be worth it'
    : !plan.split ? 'One store is best'
    : plan.split.saving > 0 ? `A split would save only $${plan.split.saving.toFixed(2)}, so one store is better`
    : `A split would cost $${Math.abs(plan.split.saving ?? 0).toFixed(2)} more with 2 delivery fees, so one store is better`;
  step('Choosing single store or split', 'Optimizer', splitNote);

  return {
    mode: { prices: live ? 'live' : 'sample', fallback, matcher: claudeEnabled() ? 'claude' : 'rules' },
    request: { budget, zip, items: items.map((i) => ({ id: i.id, label: i.label })) },
    steps,
    ...plan
  };
}
