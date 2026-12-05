'use client';

import { useEffect, useRef, useState } from 'react';

const STEP_TITLES = ['Reading your list', 'Finding stores near you', 'Matching real products', 'Fitting your budget', 'Choosing single store or split'];
const DEFAULT_PICKS = ['rice', 'lentils', 'milk', 'onions', 'eggs', 'bread'];
const money = (n) => '$' + Number(n).toFixed(2);
const cents = (n) => Math.round(Number(n) * 100);
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const tagClass = (k = '') => (/AI/.test(k) && !/off/.test(k) ? 'tag-ai' : /API/.test(k) ? 'tag-api' : /Optim/.test(k) ? 'tag-opt' : 'tag-code');

function Arrow() {
  return (
    <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true">
      <path d="M3 9h11M10 4.5L14.5 9 10 13.5" stroke="currentColor" strokeWidth="2" fill="none" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function HeroArt() {
  return (
    <svg className="hero-art" width="300" height="200" viewBox="0 0 300 200" role="img" aria-label="Grocery bag of essentials with a price tag">
      <ellipse cx="150" cy="186" rx="118" ry="10" fill="#175536" />
      <rect x="196" y="60" width="26" height="70" rx="6" fill="#fff" />
      <rect x="196" y="52" width="26" height="14" rx="3" fill="#3FBF7F" />
      <rect x="200" y="84" width="18" height="18" rx="3" fill="#E6F2EA" />
      <path d="M150 46c12-22 30-24 38-18-8 4-16 14-22 26z" fill="#3FBF7F" />
      <path d="M150 46c-8-20-24-26-34-22 8 6 16 16 20 28z" fill="#2E8A5C" />
      <circle cx="112" cy="78" r="20" fill="#E8772E" />
      <circle cx="146" cy="70" r="22" fill="#C9632A" />
      <path d="M146 48c2-8 8-12 14-12" stroke="#3FBF7F" strokeWidth="3" fill="none" strokeLinecap="round" />
      <rect x="78" y="88" width="156" height="92" rx="10" fill="#F2E3C8" />
      <rect x="78" y="88" width="156" height="16" rx="6" fill="#E2CDA6" />
      <path d="M116 128h80" stroke="#C9AF80" strokeWidth="3" strokeLinecap="round" />
      <g transform="rotate(-12 252 120)">
        <rect x="228" y="100" width="62" height="38" rx="8" fill="#E8772E" />
        <circle cx="238" cy="119" r="4" fill="#1F6B45" />
        <text x="266" y="127" textAnchor="middle" fontWeight="700" fontSize="24" fill="#1E1006">$</text>
      </g>
    </svg>
  );
}

export default function Home() {
  const [view, setView] = useState('start');
  const [groups, setGroups] = useState(null);
  const [mode, setMode] = useState(null);
  const [picked, setPicked] = useState(new Set(DEFAULT_PICKS));
  const [extras, setExtras] = useState([]);
  const [other, setOther] = useState('');
  const [budgetText, setBudgetText] = useState('40');
  const [allowSplit, setAllowSplit] = useState(true);
  const [formError, setFormError] = useState('');
  const [active, setActive] = useState(0);
  const [realSteps, setRealSteps] = useState(null);
  const [agentError, setAgentError] = useState('');
  const [result, setResult] = useState(null);
  const [selected, setSelected] = useState(0);
  const loaded = useRef(false);

  // Load the item list and any saved picks.
  useEffect(() => {
    fetch('/api/essentials').then((r) => r.json()).then((j) => { setGroups(j.groups); setMode(j.mode); }).catch(() => setGroups([]));
    try {
      const saved = JSON.parse(localStorage.getItem('budgetiq') || 'null');
      if (saved?.budget) setBudgetText(String(saved.budget));
      if (Array.isArray(saved?.items)) setPicked(new Set(saved.items));
      if (Array.isArray(saved?.extras)) setExtras(saved.extras);
    } catch { /* storage unavailable */ }
    loaded.current = true;
  }, []);

  useEffect(() => { window.scrollTo(0, 0); }, [view]);

  const count = picked.size + extras.length;
  const budgetNum = Number(budgetText.replace(/[$,\s]/g, ''));

  function toggle(id) {
    setPicked((p) => { const n = new Set(p); n.has(id) ? n.delete(id) : n.add(id); return n; });
    setFormError('');
  }
  function addExtra() {
    const v = other.trim();
    if (!v) return;
    if (extras.length >= 5) return setFormError('You can add up to 5 extra items.');
    if (!extras.some((x) => x.toLowerCase() === v.toLowerCase())) setExtras([...extras, v]);
    setOther('');
    setFormError('');
  }

  async function submit(e) {
    e.preventDefault();
    if (!count) return setFormError('Pick at least one item.');
    if (!Number.isFinite(budgetNum) || budgetNum < 5 || budgetNum > 1000) return setFormError('Enter a budget between $5 and $1,000.');
    const body = { budget: budgetNum, items: [...picked], extras, allowSplit };
    try { localStorage.setItem('budgetiq', JSON.stringify({ budget: budgetNum, items: body.items, extras })); } catch { /* ignore */ }

    setAgentError('');
    setRealSteps(null);
    setActive(0);
    setView('agents');
    let step = 0;
    const ticker = setInterval(() => { if (step < 3) setActive(++step); }, 900);
    const started = Date.now();
    try {
      const res = await fetch('/api/plan', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
      const j = await res.json();
      if (!res.ok) throw new Error(j.error || 'Something went wrong.');
      clearInterval(ticker);
      await wait(Math.max(0, 2400 - (Date.now() - started)));
      setRealSteps(j.steps);
      for (let i = 1; i <= STEP_TITLES.length; i++) { setActive(i); await wait(380); }
      await wait(500);
      setResult(j);
      setSelected(0);
      setView('results');
    } catch (err) {
      clearInterval(ticker);
      setAgentError(err.message || 'Something went wrong.');
    }
  }

  // ----- results helpers -----
  const carts = result ? (result.options.length ? result.options : result.closest ? [result.closest] : []) : [];
  const cart = carts[selected];
  const budget = result?.request.budget ?? budgetNum;

  function whereText(o) {
    return `${o.stores.map((s) => s.name).join(' + ')} · ${o.stores.length > 1 ? '2 deliveries' : 'one delivery'}`;
  }
  function storeList(r) {
    const names = [...new Set([...r.options, ...(r.closest ? [r.closest] : [])].flatMap((o) => o.stores.map((s) => s.name)))];
    return names.length ? names.join(', ') : 'nearby Kroger stores';
  }
  function swap(lineIndex, productId) {
    setResult((r) => {
      const next = structuredClone(r);
      const list = next.options.length ? next.options : [next.closest];
      const o = list[selected];
      const l = o.lines[lineIndex];
      l.product = l.alternatives.find((a) => a.productId === productId) || l.product;
      const items = o.lines.reduce((t, x) => t + cents(x.product.price), 0);
      o.itemsTotal = items / 100;
      o.total = (items + cents(o.deliveryTotal)) / 100;
      o.left = (cents(next.request.budget) - cents(o.total)) / 100;
      return next;
    });
  }

  let title = '';
  let sub = '';
  let notes = [];
  let split = null;
  if (result) {
    title = result.options.length
      ? (result.options.length === 1 ? `1 cart fits your ${money(budget)}.` : `${result.options.length} carts fit your ${money(budget)}. Pick one.`)
      : result.closest ? `Nothing fits ${money(budget)} yet.` : 'No store carries everything on your list.';
    sub = result.mode.fallback
      ? 'The store connection is unavailable right now, so these are sample prices.'
      : result.mode.prices === 'sample'
        ? 'Trial mode: realistic sample prices from sample stores.'
        : `Real prices from ${storeList(result)}. Delivery fees are estimates.`;
    notes = [...result.notes];
    if (!result.options.length && result.closest) notes.unshift(`The cheapest cart is ${money(result.closest.overBy)} over. Try removing an item or raising the budget.`);
    if (result.split) {
      const value = result.options.find((o) => o.kind === 'value');
      const saving = value ? (cents(value.total) - cents(result.split.total)) / 100 : result.split.saving;
      split = { total: result.split.total, why: saving > 0 ? `Saves only ${money(saving)} but needs 2 deliveries.` : `Costs ${money(-saving)} more with 2 delivery fees.` };
    }
  }

  const topNote = view === 'start' ? 'AI agents shop within your budget' : `${money(budgetNum || 0)} budget · ${count} items`;

  return (
    <>
      <header className="top">
        <a className="brand" href="/" onClick={(e) => { e.preventDefault(); setView('start'); }} aria-label="BudgetIQ home">
          <img src="/logo.svg" width="28" height="28" alt="" />
          <span>BudgetIQ</span>
        </a>
        <span className="top-note">{topNote}</span>
      </header>

      {view === 'start' && (
        <section className="view">
          <div className="hero">
            <div className="hero-in">
              <div className="hero-text">
                <span className="pill">Groceries · Budget · AI agents</span>
                <h1>Your essentials, under budget.</h1>
                <p>Set a budget and tick what you need. Our agents compare real store prices and hand you the best cart.</p>
              </div>
              <HeroArt />
            </div>
          </div>

          <form className="wrap two-col" noValidate onSubmit={submit}>
            <section className="card grow">
              <div className="row-between">
                <h2>Pick your essentials</h2>
                <span className="muted">{count} selected</span>
              </div>
              <div className="groups">
                {!groups && <p className="muted">Loading items…</p>}
                {groups && !groups.length && <p className="error">Could not load the item list. Please refresh.</p>}
                {groups?.map((g) => (
                  <div className="group" key={g.group}>
                    <h3>{g.group}</h3>
                    <div className="chips">
                      {g.items.map((it) => (
                        <button type="button" key={it.id} className="chip" aria-pressed={picked.has(it.id)} onClick={() => toggle(it.id)}>{it.label}</button>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
              <div className="field">
                <label htmlFor="other">Something else? (optional)</label>
                <div className="inline">
                  <input id="other" type="text" maxLength={40} placeholder="e.g. basmati rice, ghee" autoComplete="off" value={other}
                    onChange={(e) => setOther(e.target.value)}
                    onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); addExtra(); } }} />
                  <button type="button" className="btn-outline" onClick={addExtra}>Add item</button>
                </div>
                {extras.length > 0 && (
                  <div className="chips">
                    {extras.map((x, i) => (
                      <button type="button" key={x} className="chip extra" aria-label={`Remove ${x}`} onClick={() => setExtras(extras.filter((_, j) => j !== i))}>{x} ✕</button>
                    ))}
                  </div>
                )}
              </div>
            </section>

            <aside className="card side">
              <h2>Your limits</h2>
              <div className="field">
                <label htmlFor="budget">Budget</label>
                <div className="money"><span>$</span>
                  <input id="budget" type="text" inputMode="decimal" autoComplete="off" value={budgetText} onChange={(e) => { setBudgetText(e.target.value); setFormError(''); }} />
                </div>
                <div className="quick">
                  {['25', '40', '60', '100'].map((v) => (
                    <button type="button" key={v} className={budgetText.trim() === v ? 'on' : ''} onClick={() => setBudgetText(v)}>${v}</button>
                  ))}
                </div>
              </div>
              <div className="field">
                <span className="label">Stores</span>
                <label className="check"><input type="checkbox" checked={allowSplit} onChange={(e) => setAllowSplit(e.target.checked)} /> Offer a 2-store split if it saves money</label>
              </div>
              {formError && <p className="error" role="alert">{formError}</p>}
              <button type="submit" className="btn-main">Find best options <Arrow /></button>
              <p className="muted small">
                {!mode ? 'No sign-up needed.' : mode.prices === 'live' ? 'No sign-up. Real prices from nearby Kroger stores.' : 'No sign-up. Trial mode: prices are realistic samples, not live store prices.'}
              </p>
            </aside>
          </form>
        </section>
      )}

      {view === 'agents' && (
        <section className="view">
          <div className="wrap narrow stack">
            <div>
              <h1 className="title">Our agents are shopping for you</h1>
              <p className="lead">You can watch each step as it finishes.</p>
            </div>
            <ol className="card steps" aria-live="polite">
              {STEP_TITLES.map((t, i) => {
                const r = realSteps?.[i];
                const cls = i < active ? 'done' : i === active ? 'active' : '';
                const detail = r && i < active ? r.detail : i === active ? 'Working…' : 'Waiting';
                return (
                  <li key={t} className={cls}>
                    <span className="dot" aria-hidden="true" />
                    <div className="step-body">
                      <div className="row-between">
                        <span className="step-title">{t}</span>
                        {r && i < active && <span className={`tag ${tagClass(r.kind)}`}>{r.kind}</span>}
                      </div>
                      <span className="step-detail">{detail}</span>
                    </div>
                  </li>
                );
              })}
            </ol>
            <div className="progress-wrap">
              <div className="row-between muted small">
                <span>Progress</span>
                <span>{active >= STEP_TITLES.length ? 'Done' : `Step ${active + 1} of ${STEP_TITLES.length}`}</span>
              </div>
              <div className="bar"><div style={{ width: `${Math.max(4, (active / STEP_TITLES.length) * 100)}%` }} /></div>
            </div>
            {agentError && (
              <>
                <p className="error" role="alert">{agentError}</p>
                <button type="button" className="btn-link" onClick={() => setView('start')}>Change my list</button>
              </>
            )}
          </div>
        </section>
      )}

      {view === 'results' && result && (
        <section className="view">
          <div className="wrap stack">
            <div>
              <h1 className="title">{title}</h1>
              <p className="lead small">{sub}</p>
            </div>
            <div className="options">
              {carts.map((o, i) => (
                <button type="button" key={o.kind + i} className={`opt ${o.kind}`} aria-pressed={i === selected} onClick={() => setSelected(i)}>
                  <span className="kind">{o.label}</span>
                  <span className="amount">{money(o.total)}</span>
                  <span className="where">{whereText(o)}</span>
                  <span className="left">{o.left >= 0 ? `${money(o.left)} left` : `${money(-o.left)} over budget`}</span>
                </button>
              ))}
              {split && (
                <div className="opt off">
                  <span className="kind">Split across 2 stores</span>
                  <span className="amount">{money(split.total)}</span>
                  <span className="where">{split.why}</span>
                  <span className="left">Not recommended</span>
                </div>
              )}
            </div>
            {notes.length > 0 && <ul className="notes">{notes.map((n) => <li key={n}>{n}</li>)}</ul>}

            {cart && (
              <section className="card">
                <div className="row-between">
                  <h2>{cart.kind === 'closest' ? 'Cheapest possible cart' : `${cart.label} cart`}</h2>
                  <span className="muted">{whereText(cart)}</span>
                </div>
                <div className="table-scroll">
                  <table className="cart">
                    <thead><tr><th>You asked for</th><th>Agent picked</th><th>Size</th><th className="num">Price</th><th>Swap</th></tr></thead>
                    <tbody>
                      {cart.lines.map((l, i) => (
                        <tr key={l.itemId}>
                          <td>{l.itemLabel}</td>
                          <td>{l.product.name}{cart.stores.length > 1 && <span className="store">{cart.stores.find((s) => s.id === l.storeId)?.name}</span>}</td>
                          <td className="size">{l.product.size}</td>
                          <td className="num">{money(l.product.price)}</td>
                          <td>
                            {l.alternatives.length > 1
                              ? (
                                <select aria-label={`Swap ${l.itemLabel}`} value={l.product.productId} onChange={(e) => swap(i, e.target.value)}>
                                  {l.alternatives.map((a) => <option key={a.productId} value={a.productId}>{`${a.name} · ${a.size} · ${money(a.price)}`}</option>)}
                                </select>
                              )
                              : <span className="muted small">Only option</span>}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <div className="cart-foot">
                  <div className="budget">
                    <div className="row-between muted small">
                      <span>Items {money(cart.itemsTotal)} + delivery {money(cart.deliveryTotal)}</span>
                      <span>{money(cart.total)} of {money(budget)}</span>
                    </div>
                    <div className="bar"><div className={cart.left < 0 ? 'over' : ''} style={{ width: `${Math.min(100, (cart.total / budget) * 100)}%` }} /></div>
                  </div>
                  <button type="button" className="btn-main" onClick={() => setView('cart')}>Go to cart · {money(cart.total)}</button>
                </div>
              </section>
            )}
            <button type="button" className="btn-link" onClick={() => setView('start')}>Change budget or items</button>
          </div>
        </section>
      )}

      {view === 'cart' && cart && (
        <section className="view">
          <div className="wrap narrow stack">
            <h1 className="title">Your cart is ready</h1>
            <section className="card">
              <ul className="summary">
                {cart.lines.map((l) => (
                  <li key={l.itemId}>
                    <span>{l.product.name}<small>{l.product.size}{cart.stores.length > 1 ? ` · ${cart.stores.find((s) => s.id === l.storeId)?.name}` : ''}</small></span>
                    <span>{money(l.product.price)}</span>
                  </li>
                ))}
              </ul>
              <div className="sum-line"><span>Items</span><span>{money(cart.itemsTotal)}</span></div>
              <div className="sum-line"><span>Delivery (estimate)</span><span>{money(cart.deliveryTotal)}</span></div>
              <div className="sum-line total"><span>Total</span><span>{money(cart.total)}</span></div>
              <p className="muted small">{cart.left >= 0 ? `${money(cart.left)} left of your ${money(budget)} budget.` : `${money(-cart.left)} over your budget.`}</p>
            </section>
            <p className="notice">This is a trial: no order is placed and nothing is charged. Sending the cart to the store&apos;s checkout is the next step on our roadmap.</p>
            <div className="inline">
              <button type="button" className="btn-outline" onClick={() => setView('results')}>Back to options</button>
              <button type="button" className="btn-link" onClick={() => setView('start')}>Start a new list</button>
            </div>
          </div>
        </section>
      )}
    </>
  );
}
