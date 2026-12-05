# BudgetIQ

**AI agents build the best grocery cart within your budget.**

Pick your essentials, enter a budget and ZIP code, and BudgetIQ's agents compare nearby store prices and return the best carts that fit: best value, best quality within budget, and a 2-store split only when it really saves money.

No sign-up for users. No dependencies to install.

---

## How it works

```
User picks items + budget + ZIP
        │
        ▼
1. Reading your list ............ plain code   (lib/pipeline.js)
2. Finding stores near you ...... store API    (lib/kroger.js or lib/catalog.js)
3. Matching real products ....... AI agent     (lib/matcher.js – Claude, or keyword rules)
4. Fitting your budget .......... optimizer    (lib/optimizer.js)
5. Single store or split ........ optimizer    (lib/optimizer.js)
        │
        ▼
Options screen → swap items → cart summary
```

- **Matcher agent**: for each item, it decides which search results really are that item (e.g. rice, not rice cakes). It uses Claude when `ANTHROPIC_API_KEY` is set; otherwise keyword rules.
- **Optimizer**: exact money math in cents.
  - *Best value*: the cheapest store that carries everything.
  - *Best quality within budget*: spends leftover budget on upgrades.
  - *Split*: the cheapest two-store combination, recommended only if it saves at least `SPLIT_MIN_SAVING` after both delivery fees.

## Modes

| | Trial mode (default) | Live mode |
|---|---|---|
| Prices | Built-in realistic sample stores | Kroger Public API, stores near the ZIP |
| Matching | Keyword rules | Claude |
| Keys needed | None | Kroger + Anthropic |

Each part switches on by itself as soon as its keys are added.

## Run locally

Requires Node 20+.

```bash
node dev-server.js  # http://localhost:3000
npm test            # optimizer + workflow tests
```

## Deploy on Vercel (free)

1. Sign in at vercel.com with GitHub, then click **Add New → Project** and import `budgetiq`.
2. Leave the framework as **Other** and click **Deploy**. Your trial link is ready (trial mode).
3. To go live, open **Settings → Environment Variables**, add the keys from `.env.example`, then click **Redeploy**.

### Getting the keys
- **Kroger**: developer.kroger.com → *Create App* → scopes **Product** and **Location** (production environment) → copy the Client ID and Secret.
- **Anthropic**: console.anthropic.com → *API Keys* → create a key. Set a **monthly spend limit** under *Limits* before sharing the link.

Never commit keys. `.env` is git-ignored.

## Project layout

```
public/         web app (index.html, styles.css, app.js)
api/plan.js     POST /api/plan – runs the workflow
api/essentials.js  GET /api/essentials – item list + mode
lib/            essentials, sample catalog, Kroger client, matcher agent, optimizer, pipeline
test/           node:test tests
dev-server.js   local dev server (mirrors Vercel)
```

## Roadmap

- n8n workflow version of the pipeline for visual orchestration
- Compare by price per unit (e.g. per lb), not just price per package
- More store chains beyond the Kroger family
- Send the chosen cart to the store or an Instacart shopping list
