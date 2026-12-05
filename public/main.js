(() => {
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
  const money = (n) => '$' + Number(n).toFixed(2);
  const cents = (n) => Math.round(Number(n) * 100);

  const state = { picked: new Set(['rice', 'lentils', 'milk', 'onions', 'eggs', 'bread']), extras: [], result: null, selected: 0, mode: null };

  // ---------- views ----------
  function show(name) {
    for (const v of ['start', 'agents', 'results', 'cart']) $('view-' + v).hidden = v !== name;
    window.scrollTo(0, 0);
  }
  $('home').addEventListener('click', (e) => { e.preventDefault(); show('start'); });

  // ---------- start screen ----------
  function renderGroups(groups) {
    $('groups').innerHTML = groups.map((g) => `
      <div class="group"><h3>${esc(g.group)}</h3><div class="chips">
        ${g.items.map((it) => `<button type="button" class="chip" data-id="${esc(it.id)}" aria-pressed="${state.picked.has(it.id)}">${esc(it.label)}</button>`).join('')}
      </div></div>`).join('');
    updateCount();
  }
  $('groups').addEventListener('click', (e) => {
    const b = e.target.closest('.chip');
    if (!b) return;
    const id = b.dataset.id;
    state.picked.has(id) ? state.picked.delete(id) : state.picked.add(id);
    b.setAttribute('aria-pressed', state.picked.has(id));
    updateCount();
  });
  function renderExtras() {
    $('extras').innerHTML = state.extras.map((x, i) => `<button type="button" class="chip extra" data-i="${i}" aria-label="Remove ${esc(x)}">${esc(x)} ✕</button>`).join('');
    updateCount();
  }
  function addExtra() {
    const v = $('other').value.trim();
    if (!v) return;
    if (state.extras.length >= 5) { $('formError').textContent = 'You can add up to 5 extra items.'; return; }
    if (!state.extras.some((x) => x.toLowerCase() === v.toLowerCase())) state.extras.push(v);
    $('other').value = '';
    renderExtras();
  }
  $('addOther').addEventListener('click', addExtra);
  $('other').addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); addExtra(); } });
  $('extras').addEventListener('click', (e) => {
    const b = e.target.closest('.chip');
    if (!b) return;
    state.extras.splice(Number(b.dataset.i), 1);
    renderExtras();
  });
  function updateCount() {
    const n = state.picked.size + state.extras.length;
    $('pickCount').textContent = `${n} selected`;
    $('formError').textContent = '';
  }

  function syncQuick() {
    for (const b of $('quick').children) b.classList.toggle('on', b.dataset.v === $('budget').value.trim());
  }
  $('quick').addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    $('budget').value = b.dataset.v;
    syncQuick();
  });
  $('budget').addEventListener('input', () => { syncQuick(); $('formError').textContent = ''; });
  $('zip').addEventListener('input', () => { $('formError').textContent = ''; });

  try {
    const saved = JSON.parse(localStorage.getItem('budgetiq') || 'null');
    if (saved) {
      if (saved.budget) $('budget').value = saved.budget;
      if (saved.zip) $('zip').value = saved.zip;
      if (Array.isArray(saved.items)) state.picked = new Set(saved.items);
      if (Array.isArray(saved.extras)) state.extras = saved.extras;
    }
  } catch { /* storage unavailable */ }
  syncQuick();
  renderExtras();

  fetch('/api/essentials').then((r) => r.json()).then((j) => {
    state.mode = j.mode;
    renderGroups(j.groups);
    $('modeNote').textContent = j.mode.prices === 'live'
      ? 'No sign-up. Live prices from Kroger-family stores near your ZIP; sample prices elsewhere.'
      : 'No sign-up. Trial mode: prices are realistic samples, not live store prices.';
  }).catch(() => { $('groups').innerHTML = '<p class="error">Could not load the item list. Please refresh.</p>'; });

  // ---------- agents screen ----------
  const STEP_TITLES = ['Reading your list', 'Finding stores near you', 'Matching real products', 'Fitting your budget', 'Choosing single store or split'];
  const tagClass = (k) => (/AI/.test(k) && !/off/.test(k) ? 'tag-ai' : /API/.test(k) ? 'tag-api' : /Optim/.test(k) ? 'tag-opt' : 'tag-code');

  function renderSteps(active, real) {
    $('steps').innerHTML = STEP_TITLES.map((t, i) => {
      const r = real?.[i];
      const cls = i < active ? 'done' : i === active ? 'active' : '';
      const detail = r && i < active ? r.detail : i === active ? 'Working…' : 'Waiting';
      return `<li class="${cls}"><span class="dot" aria-hidden="true"></span><div class="step-body">
        <div class="row-between"><span class="step-title">${esc(t)}</span>${r && i < active ? `<span class="tag ${tagClass(r.kind)}">${esc(r.kind)}</span>` : ''}</div>
        <span class="step-detail">${esc(detail)}</span></div></li>`;
    }).join('');
    const n = Math.min(active + 1, STEP_TITLES.length);
    $('stepCount').textContent = active >= STEP_TITLES.length ? 'Done' : `Step ${n} of ${STEP_TITLES.length}`;
    $('progress').style.width = Math.max(4, (active / STEP_TITLES.length) * 100) + '%';
  }
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));

  $('planForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const budget = Number($('budget').value.replace(/[$,\s]/g, ''));
    const zip = $('zip').value.trim();
    if (!state.picked.size && !state.extras.length) return ($('formError').textContent = 'Pick at least one item.');
    if (!Number.isFinite(budget) || budget < 5 || budget > 1000) return ($('formError').textContent = 'Enter a budget between $5 and $1,000.');
    if (!/^\d{5}$/.test(zip)) return ($('formError').textContent = 'Enter a 5-digit US ZIP code.');

    const body = { budget, zip, items: [...state.picked], extras: state.extras, allowSplit: $('allowSplit').checked };
    try { localStorage.setItem('budgetiq', JSON.stringify({ budget, zip, items: body.items, extras: body.extras })); } catch { /* ignore */ }

    $('topNote').textContent = `${money(budget)} budget · ${body.items.length + body.extras.length} items · ZIP ${zip}`;
    $('agentError').textContent = '';
    $('backFromAgents').hidden = true;
    show('agents');

    let active = 0;
    renderSteps(0);
    const ticker = setInterval(() => { if (active < 3) renderSteps(++active); }, 900);
    const started = Date.now();
    try {
      const res = await fetch('/api/plan', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
      const j = await res.json();
      if (!res.ok) throw new Error(j.error || 'Something went wrong.');
      clearInterval(ticker);
      await wait(Math.max(0, 2400 - (Date.now() - started)));
      for (let i = 1; i <= STEP_TITLES.length; i++) { renderSteps(i, j.steps); await wait(380); }
      await wait(500);
      state.result = j;
      state.selected = 0;
      renderResults();
      show('results');
    } catch (err) {
      clearInterval(ticker);
      $('agentError').textContent = err.message || 'Something went wrong.';
      $('backFromAgents').hidden = false;
    }
  });
  $('backFromAgents').addEventListener('click', () => show('start'));

  // ---------- results screen ----------
  function cartList() {
    const r = state.result;
    return r.options.length ? r.options : r.closest ? [r.closest] : [];
  }
  function recompute(o) {
    const items = o.lines.reduce((t, l) => t + cents(l.product.price), 0);
    o.itemsTotal = items / 100;
    o.total = (items + cents(o.deliveryTotal)) / 100;
    o.left = (cents(state.result.request.budget) - cents(o.total)) / 100;
  }
  function whereText(o) {
    const names = o.stores.map((s) => s.name).join(' + ');
    return `${names} · ${o.stores.length > 1 ? '2 deliveries' : 'one delivery'}`;
  }

  function renderResults() {
    const r = state.result;
    const budget = r.request.budget;
    const list = cartList();
    const sample = r.mode.prices === 'sample';

    if (r.options.length) {
      $('resultTitle').textContent = r.options.length === 1 ? `1 cart fits your ${money(budget)}.` : `${r.options.length} carts fit your ${money(budget)}. Pick one.`;
    } else if (r.closest) {
      $('resultTitle').textContent = `Nothing fits ${money(budget)} yet.`;
    } else {
      $('resultTitle').textContent = 'No store near you carries everything on your list.';
    }
    $('resultSub').textContent = r.mode.fallback
      ? `No Kroger-family store was found near ${r.request.zip}, so these are sample prices. Try a ZIP near a Kroger, Ralphs, Fred Meyer or Harris Teeter for live prices.`
      : sample
        ? 'Trial mode: realistic sample prices from sample stores.'
        : 'Live prices from stores near you. Delivery fees are estimates.';

    const cards = list.map((o, i) => `
      <button type="button" class="opt ${esc(o.kind)}" data-i="${i}" aria-pressed="${i === state.selected}">
        <span class="kind">${esc(o.label)}</span>
        <span class="amount">${money(o.total)}</span>
        <span class="where">${esc(whereText(o))}</span>
        <span class="left">${o.left >= 0 ? money(o.left) + ' left' : money(-o.left) + ' over budget'}</span>
      </button>`);
    if (r.split) {
      const s = r.split;
      const value = list.find((o) => o.kind === 'value');
      if (value) s.saving = (cents(value.total) - cents(s.total)) / 100; // keep in step with swaps
      const why = s.saving > 0 ? `Saves only ${money(s.saving)} but needs 2 deliveries.` : `Costs ${money(-s.saving)} more with 2 delivery fees.`;
      cards.push(`<div class="opt off"><span class="kind">Split across 2 stores</span><span class="amount">${money(s.total)}</span>
        <span class="where">${esc(why)}</span><span class="left">Not recommended</span></div>`);
    }
    $('options').innerHTML = cards.join('');

    const notes = [...r.notes];
    if (!r.options.length && r.closest) notes.unshift(`The cheapest cart is ${money(r.closest.overBy)} over. Try removing an item or raising the budget.`);
    $('notes').innerHTML = notes.map((n) => `<li>${esc(n)}</li>`).join('');

    $('cartCard').hidden = !list.length;
    if (list.length) renderCart();
  }

  function renderCart() {
    const o = cartList()[state.selected];
    const budget = state.result.request.budget;
    const multi = o.stores.length > 1;
    const storeName = (id) => o.stores.find((s) => s.id === id)?.name || '';
    $('cartName').textContent = o.label === 'Cheapest possible' ? 'Cheapest possible cart' : `${o.label} cart`;
    $('cartStore').textContent = whereText(o);
    $('cartRows').innerHTML = o.lines.map((l, i) => {
      const opts = l.alternatives.map((a) => `<option value="${esc(a.productId)}" ${a.productId === l.product.productId ? 'selected' : ''}>${esc(a.name)} · ${esc(a.size)} · ${money(a.price)}</option>`).join('');
      return `<tr>
        <td>${esc(l.itemLabel)}</td>
        <td>${esc(l.product.name)}${multi ? `<span class="store">${esc(storeName(l.storeId))}</span>` : ''}</td>
        <td class="size">${esc(l.product.size)}</td>
        <td class="num">${money(l.product.price)}</td>
        <td>${l.alternatives.length > 1 ? `<select data-i="${i}" aria-label="Swap ${esc(l.itemLabel)}">${opts}</select>` : '<span class="muted small">Only option</span>'}</td>
      </tr>`;
    }).join('');
    $('budgetLine').textContent = `Items ${money(o.itemsTotal)} + delivery ${money(o.deliveryTotal)}`;
    $('budgetOf').textContent = `${money(o.total)} of ${money(budget)}`;
    const pct = Math.min(100, (o.total / budget) * 100);
    $('budgetBar').style.width = pct + '%';
    $('budgetBar').classList.toggle('over', o.left < 0);
    $('toCart').textContent = `Go to cart · ${money(o.total)}`;
  }

  $('options').addEventListener('click', (e) => {
    const b = e.target.closest('button.opt');
    if (!b) return;
    state.selected = Number(b.dataset.i);
    for (const x of $('options').querySelectorAll('button.opt')) x.setAttribute('aria-pressed', x === b);
    renderCart();
  });
  $('cartRows').addEventListener('change', (e) => {
    const sel = e.target.closest('select');
    if (!sel) return;
    const o = cartList()[state.selected];
    const l = o.lines[Number(sel.dataset.i)];
    l.product = l.alternatives.find((a) => a.productId === sel.value) || l.product;
    recompute(o);
    renderResults();
  });
  $('restart').addEventListener('click', () => show('start'));

  // ---------- cart summary ----------
  $('toCart').addEventListener('click', () => {
    const o = cartList()[state.selected];
    const multi = o.stores.length > 1;
    $('summary').innerHTML = o.lines.map((l) => `<li><span>${esc(l.product.name)}<small>${esc(l.product.size)}${multi ? ' · ' + esc(o.stores.find((s) => s.id === l.storeId)?.name) : ''}</small></span><span>${money(l.product.price)}</span></li>`).join('');
    $('sumItems').textContent = money(o.itemsTotal);
    $('sumDelivery').textContent = money(o.deliveryTotal);
    $('sumTotal').textContent = money(o.total);
    $('sumLeft').textContent = o.left >= 0 ? `${money(o.left)} left of your ${money(state.result.request.budget)} budget.` : `${money(-o.left)} over your budget.`;
    show('cart');
  });
  $('backToOptions').addEventListener('click', () => show('results'));
  $('startOver').addEventListener('click', () => show('start'));
})();
