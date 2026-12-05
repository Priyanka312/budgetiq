import { test } from 'node:test';
import assert from 'node:assert/strict';
import { planOptions } from '../lib/optimizer.js';
import { runPlan } from '../lib/pipeline.js';

const items = [{ id: 'a', label: 'A' }, { id: 'b', label: 'B' }];
const p = (id, price, tier = 1) => ({ productId: id, name: id, size: '1', price, tier });

test('best value picks the cheapest complete store and adds delivery', () => {
  const stores = [{ id: 's1', name: 'S1', deliveryFee: 3 }, { id: 's2', name: 'S2', deliveryFee: 3 }];
  const offers = {
    s1: { a: [p('a1', 2), p('a1x', 5, 3)], b: [p('b1', 3)] },
    s2: { a: [p('a2', 4)], b: [p('b2', 4)] }
  };
  const r = planOptions({ stores, items, offers, budget: 20 });
  const v = r.options.find((o) => o.kind === 'value');
  assert.equal(v.stores[0].id, 's1');
  assert.equal(v.total, 8); // 2 + 3 + 3 delivery
  assert.equal(v.left, 12);
});

test('quality cart upgrades only within budget', () => {
  const stores = [{ id: 's1', name: 'S1', deliveryFee: 1 }];
  const offers = { s1: { a: [p('cheap', 1), p('premium', 4, 3)], b: [p('b', 1)] } };
  const tight = planOptions({ stores, items, offers, budget: 5 });
  assert.equal(tight.options.some((o) => o.kind === 'quality'), false); // 1+1+1=3, upgrade costs +3 → 6 > 5
  const roomy = planOptions({ stores, items, offers, budget: 10 });
  const q = roomy.options.find((o) => o.kind === 'quality');
  assert.equal(q.total, 6);
  assert.ok(q.total <= 10);
});

test('split is only recommended when it saves at least the threshold', () => {
  const stores = [{ id: 's1', name: 'S1', deliveryFee: 2 }, { id: 's2', name: 'S2', deliveryFee: 2 }];
  const offers = {
    s1: { a: [p('a1', 1)], b: [p('b1', 10)] },
    s2: { a: [p('a2', 10)], b: [p('b2', 1)] }
  };
  const r = planOptions({ stores, items, offers, budget: 30, splitMinSaving: 3 });
  const s = r.options.find((o) => o.kind === 'split');
  assert.ok(s, 'split should be offered'); // single: 13, split: 1+1+4 = 6
  assert.equal(s.saving, 7);
  const off = planOptions({ stores, items, offers, budget: 30, allowSplit: false });
  assert.equal(off.options.some((o) => o.kind === 'split'), false);
});

test('over budget returns the closest cart and how far over', () => {
  const stores = [{ id: 's1', name: 'S1', deliveryFee: 2 }];
  const offers = { s1: { a: [p('a', 5)], b: [p('b', 5)] } };
  const r = planOptions({ stores, items, offers, budget: 10 });
  assert.equal(r.options.length, 0);
  assert.equal(r.closest.overBy, 2);
});

test('full sample workflow keeps every cart within budget', async () => {
  const r = await runPlan({ budget: 40, zip: '19104', items: ['rice', 'lentils', 'milk', 'onions', 'eggs', 'bread'] });
  assert.equal(r.steps.length, 5);
  for (const o of r.options) {
    assert.ok(o.total <= 40);
    const sum = Math.round(o.lines.reduce((t, l) => t + l.product.price * 100, 0)) / 100;
    assert.equal(sum, o.itemsTotal);
  }
  assert.ok(!r.options[0].lines.some((l) => /cake|chips|chocolate/i.test(l.product.name)));
});

test('bad input is rejected with a clear message', async () => {
  await assert.rejects(runPlan({ budget: 40, zip: '123', items: ['rice'] }), /ZIP/);
  await assert.rejects(runPlan({ budget: 40, zip: '19104', items: [] }), /at least one/);
});
