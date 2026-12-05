// Product matcher agent: decides which search hits really are the item.
// Uses Claude when ANTHROPIC_API_KEY is set, otherwise keyword rules.

export function claudeEnabled() {
  return Boolean(process.env.ANTHROPIC_API_KEY);
}

export function ruleMatch(item, products) {
  return products.filter((p) => {
    const n = `${p.name} ${p.brand || ''}`.toLowerCase();
    return !item.avoid.some((w) => n.includes(w));
  });
}

async function askClaude(item, products) {
  const list = products.map((p, i) => `${i}: ${p.name} (${p.size})`).join('\n');
  const res = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: {
      'x-api-key': process.env.ANTHROPIC_API_KEY,
      'anthropic-version': '2023-06-01',
      'content-type': 'application/json'
    },
    body: JSON.stringify({
      model: process.env.ANTHROPIC_MODEL || 'claude-haiku-5-5',
      max_tokens: 200,
      messages: [{
        role: 'user',
        content: `A shopper wants the grocery staple "${item.label}". Which of these store products are genuinely that staple (not a snack, sauce, mix or different product)?\n${list}\n\nReply with only a JSON array of the matching numbers, e.g. [0,2].`
      }]
    })
  });
  if (!res.ok) throw new Error(`Claude request failed (${res.status})`);
  const j = await res.json();
  const text = (j.content || []).map((c) => c.text || '').join('');
  const ids = JSON.parse(text.match(/\[[\d,\s]*\]/)?.[0] || '[]');
  return ids.filter((i) => Number.isInteger(i) && products[i]).map((i) => products[i]);
}

// Returns { kept, dropped, by } — `by` says which method decided.
export async function matchProducts(item, products) {
  if (!products.length) return { kept: [], dropped: [], by: 'none' };
  let kept;
  let by = 'rules';
  if (claudeEnabled()) {
    try {
      kept = await askClaude(item, products);
      by = 'claude';
    } catch {
      kept = null; // fall back to rules on any AI error
    }
  }
  if (!kept) kept = ruleMatch(item, products);
  const keptIds = new Set(kept.map((p) => p.productId));
  return { kept, dropped: products.filter((p) => !keptIds.has(p.productId)), by };
}
