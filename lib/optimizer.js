// Budget optimizer and store decision. Plain code, no AI: money math must be exact.
// All amounts are handled in cents internally.

const c = (d) => Math.round(d * 100);
const d = (cents) => Math.round(cents) / 100;

function line(item, store, product, candidates) {
  return {
    itemId: item.id,
    itemLabel: item.label,
    storeId: store.id,
    product,
    alternatives: [...candidates].sort((a, b) => a.price - b.price).slice(0, 5)
  };
}

function totals(lines, stores, budgetC) {
  const used = stores.filter((s) => lines.some((l) => l.storeId === s.id));
  const itemsC = lines.reduce((t, l) => t + c(l.product.price), 0);
  const delivC = used.reduce((t, s) => t + c(s.deliveryFee), 0);
  const totalC = itemsC + delivC;
  return {
    stores: used,
    itemsTotal: d(itemsC),
    deliveryTotal: d(delivC),
    total: d(totalC),
    left: d(budgetC - totalC),
    fits: totalC <= budgetC,
    tierScore: lines.reduce((t, l) => t + (l.product.tier || 1), 0)
  };
}

// Cheapest product for every item at one store, or null if the store lacks an item.
export function valueCart(store, items, offers, budgetC) {
  const lines = [];
  const missing = [];
  for (const item of items) {
    const cands = offers[store.id]?.[item.id] || [];
    if (!cands.length) { missing.push(item.label); continue; }
    const cheapest = cands.reduce((a, b) => (b.price < a.price ? b : a));
    lines.push(line(item, store, cheapest, cands));
  }
  if (missing.length) return { store, missing };
  return { lines, ...totals(lines, [store], budgetC) };
}

// Spend leftover budget on better products, best quality gain per dollar first.
export function qualityCart(base, store, budgetC) {
  const lines = base.lines.map((l) => ({ ...l }));
  let spare = budgetC - c(base.total);
  for (;;) {
    let best = null;
    for (const l of lines) {
      for (const alt of l.alternatives) {
        const gain = (alt.tier || 1) - (l.product.tier || 1);
        const cost = c(alt.price) - c(l.product.price);
        if (gain <= 0 || cost > spare) continue;
        const score = gain / Math.max(cost, 1);
        if (!best || score > best.score) best = { l, alt, cost, score };
      }
    }
    if (!best) break;
    best.l.product = best.alt;
    spare -= best.cost;
  }
  return { lines, ...totals(lines, [store], budgetC) };
}

// Cheapest way to buy everything from exactly two stores.
export function bestSplit(stores, items, offers, budgetC) {
  let best = null;
  for (let i = 0; i < stores.length; i++) {
    for (let j = i + 1; j < stores.length; j++) {
      const pair = [stores[i], stores[j]];
      const lines = [];
      let ok = true;
      for (const item of items) {
        let pick = null;
        for (const s of pair) {
          const cands = offers[s.id]?.[item.id] || [];
          if (!cands.length) continue;
          const cheapest = cands.reduce((a, b) => (b.price < a.price ? b : a));
          if (!pick || cheapest.price < pick.product.price) pick = line(item, s, cheapest, cands);
        }
        if (!pick) { ok = false; break; }
        lines.push(pick);
      }
      if (!ok) continue;
      if (new Set(lines.map((l) => l.storeId)).size < 2) continue; // really a single-store cart
      const t = totals(lines, pair, budgetC);
      if (!best || t.total < best.total) best = { lines, ...t };
    }
  }
  return best;
}

export function planOptions({ stores, items, offers, budget, splitMinSaving = 3, allowSplit = true }) {
  const budgetC = c(budget);
  const singles = stores.map((s) => ({ s, v: valueCart(s, items, offers, budgetC) }));
  const complete = singles.filter((x) => x.v.lines);
  const fitting = complete.filter((x) => x.v.fits).sort((a, b) => a.v.total - b.v.total);
  const notes = singles.filter((x) => x.v.missing).map((x) => `${x.s.name} doesn't carry ${x.v.missing.join(', ')}`);

  const options = [];
  let bestValue = null;
  if (fitting.length) {
    bestValue = { kind: 'value', label: 'Best value', ...fitting[0].v };
    options.push(bestValue);

    let bestQ = null;
    for (const x of fitting) {
      const q = qualityCart(x.v, x.s, budgetC);
      if (!bestQ || q.tierScore > bestQ.tierScore || (q.tierScore === bestQ.tierScore && q.total < bestQ.total)) bestQ = q;
    }
    if (bestQ && bestQ.tierScore > bestValue.tierScore) {
      options.push({ kind: 'quality', label: 'Best quality within budget', ...bestQ });
    }
  }

  let split = allowSplit ? bestSplit(stores, items, offers, budgetC) : null;
  if (split) {
    const saving = bestValue ? d(c(bestValue.total) - c(split.total)) : null;
    const recommended = split.fits && (!bestValue || saving >= splitMinSaving);
    split = { kind: 'split', label: 'Split across 2 stores', ...split, saving, recommended };
    if (recommended) options.push(split);
  }

  // Nothing fits: show the cheapest possible cart so the user can see how far over it is.
  let closest = null;
  if (!options.length) {
    const cands = [...complete.map((x) => x.v), ...(split ? [split] : [])].sort((a, b) => a.total - b.total);
    if (cands[0]) closest = { kind: 'closest', label: 'Cheapest possible', ...cands[0], overBy: d(-c(cands[0].left)) };
  }

  return {
    options,
    split: split && !split.recommended ? split : null, // shown greyed-out with its reason
    closest,
    notes
  };
}
