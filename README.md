# BudgetIQ

**AI agents build the best grocery cart within your budget.**

Pick your grocery essentials, set a budget, and BudgetIQ compares real store prices and hands you the best carts that fit: **best value**, **best quality within budget**, and a **2-store split** only when it really saves money after delivery fees.

**Live demo:** https://budgetiq-dynamite24.vercel.app/ · no sign-up, no login.

---

## What a visitor does

1. **Pick essentials**: tap items in 5 groups (grains, protein, dairy, produce, pantry) and optionally add up to 5 of your own.
2. **Set a budget**: type an amount or tap $25 / $40 / $60 / $100.
3. **Find best options**: watch the agents work through 5 steps.
4. **Choose a cart**: compare the options, swap any item for an alternative, and see the total against the budget.
5. **Go to cart**: see the final order summary. This is a prototype, so no order is placed.

## How it works

```
Browser (Next.js page)
   │  POST /api/plan  { budget, items }
   ▼
n8n workflow  ── Shopper request → Read the list → Run BudgetIQ agents → Label as n8n run → Send carts back
   │  (calls the app back to run the agents)
   ▼
BudgetIQ agents (Next.js API, lib/)
   1. Reading your list ........ plain code
   2. Finding stores ............ Kroger Locations API
   3. Matching real products .... matcher agent (Claude when enabled, keyword rules otherwise)
   4. Fitting your budget ....... optimizer (exact math in cents)
   5. Single store or split ..... optimizer
   │
   ▼
Carts back to the browser
```

- **n8n** orchestrates every search and keeps a record of each run under *Executions*.
  If n8n is off or unreachable, the app runs the same workflow by itself, so the site never breaks.
- **Real prices** come from the **Kroger Public API**, using Kroger-family stores around `DEFAULT_ZIP` (45202, Cincinnati).
  Visitors don't enter a ZIP code.
- **Matcher agent**: decides which search results really are the item (e.g. milk, not chocolate milk).
  It uses Claude when `ANTHROPIC_API_KEY` is set, and keyword rules otherwise.
- **Optimizer**: cheapest complete store = *Best value*; spends leftover budget on upgrades = *Best quality*;
  cheapest 2-store combination = *Split*, recommended only if it saves at least `SPLIT_MIN_SAVING` after both delivery fees.
- If the store connection is unavailable, the app falls back to built-in sample prices and says so on screen.

## Tech stack

| Layer | Technology |
|---|---|
| Frontend | Next.js 16 (App Router), React 19, Plus Jakarta Sans |
| Backend | Next.js API routes on Vercel (serverless) |
| Workflow automation | n8n (optional, with automatic fallback) |
| Store data | Kroger Public API (locations + product prices) |
| AI agent | Anthropic Claude API for product matching (optional) |
| Hosting | Vercel (free Hobby plan) |
| Tests | Node.js built-in test runner |

## Data sources

| Source | Used? | Why |
|---|---|---|
| **Kroger Public API** | ✅ Live | Free, instant developer keys; real store-by-store prices; no shopper login needed |
| Built-in sample catalog | ✅ Fallback | Keeps the demo working if the store connection is unavailable |
| Instacart Developer Platform | Planned | Requires approval; public API hands checkout to Instacart's page |
| Walmart | Planned | Requires developer registration and approval |
| Costco | ✗ | No public API |

## Environment variables (Vercel → Settings → Environment Variables)

| Key | Type | Required | Purpose |
|---|---|---|---|
| `KROGER_CLIENT_ID` | Config | For live prices | Kroger app ID (developer.kroger.com) |
| `KROGER_CLIENT_SECRET` | Secret | For live prices | Kroger app secret |
| `N8N_WEBHOOK_URL` | Config | For n8n | Production webhook URL of the n8n workflow |
| `N8N_SHARED_SECRET` | Secret | For n8n | Same secret word as in the n8n *Run BudgetIQ agents* header |
| `DEFAULT_ZIP` | Config | No (45202) | Area whose Kroger stores supply prices |
| `KROGER_API_BASE` | Config | No | Only for a Kroger *Certification* app: `https://api-ce.kroger.com/v1` |
| `ANTHROPIC_API_KEY` | Secret | No | Turns on Claude as the matcher agent |
| `ANTHROPIC_MODEL` | Config | No (`claude-haiku-5-5`) | Claude model for the matcher |
| `DELIVERY_FEE_ESTIMATE` | Config | No (9.95) | Delivery fee per store for live prices |
| `SPLIT_MIN_SAVING` | Config | No (3) | Minimum saving in dollars before a 2-store split is offered |
| `RATE_LIMIT_PER_HOUR` | Config | No (30) | Searches per visitor per hour |

After changing any variable, **redeploy** in Vercel. Never commit keys; `.env` is git-ignored.

## Health checks

| URL | Shows |
|---|---|
| `/api/status` | Which settings the app can see (found / missing only, never the values) |
| `/api/livecheck` | One real Kroger store + product lookup |
| `/api/livecheck?full=1` | A full 6-item search with live prices |
| `/api/livecheck?n8n=1` | A test search through the n8n workflow (`orchestrator: "n8n"` when working) |

## n8n setup

See [`n8n/README.md`](n8n/README.md). In short: import `n8n/budgetiq-workflow.json`, set your secret word in the *Run BudgetIQ agents* header, publish, then add `N8N_WEBHOOK_URL` and `N8N_SHARED_SECRET` in Vercel and redeploy.

n8n Cloud is a 14-day trial. When it ends, remove `N8N_WEBHOOK_URL` in Vercel and redeploy. The app keeps working without n8n.

## Run locally

Requires Node 20+.

```bash
npm install
npm run dev         # http://localhost:3000
npm test            # optimizer + workflow tests
```

Add keys in a local `.env` file (see `.env.example`). Without keys, the app uses sample prices.

## Project layout

```
app/page.js               the web app (start, agents, options, cart screens)
app/layout.js             page shell and font
app/globals.css           styles
app/api/plan/route.js     POST – runs the workflow (via n8n when set, otherwise directly)
app/api/essentials/       GET  – item list + data mode
app/api/status/           GET  – which settings are found
app/api/livecheck/        GET  – live store / full search / n8n tests
lib/essentials.js         pickable items and search terms
lib/kroger.js             Kroger API client
lib/matcher.js            product matcher agent (Claude or rules)
lib/optimizer.js          budget optimizer and store decision
lib/pipeline.js           the 5-step workflow
lib/catalog.js            sample prices (fallback)
n8n/                      importable n8n workflow + setup guide
test/                     tests
```

## Known limits (prototype)

- Prices come from one fixed area (Cincinnati), not the visitor's own location.
- The cheapest *package* wins, so a smaller size can be picked (e.g. 6 eggs instead of 12).
- Delivery fees are estimates, not quotes.
- No real checkout: the cart summary is the end of the flow.

## Roadmap

- Price per unit (per lb / per egg) instead of per package
- More chains (Walmart, Instacart) once API access is approved
- Send the chosen cart to the store or an Instacart shopping list
