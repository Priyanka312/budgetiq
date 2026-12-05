# BudgetIQ on n8n (optional)

With this, every search runs through an n8n workflow you can watch step by step in n8n:

```
Shopper request (webhook) → Read the list → Run BudgetIQ agents → Label as n8n run → Send carts back
```

The site works without n8n. If n8n is off or slow, the app runs the same workflow by itself.

## Setup (about 5 minutes)

1. **Create an n8n account** at n8n.io (n8n Cloud), or use your own n8n.
2. **Import the workflow:** in n8n, go to *Workflows → Create → ⋯ → Import from file* and choose `budgetiq-workflow.json`.
3. **Pick a shared secret:** any long random word, e.g. `budgetiq-7f3k9q2m`. Keep it private.
   - In n8n, open the **Run BudgetIQ agents** node and replace `REPLACE_WITH_N8N_SHARED_SECRET` with your secret.
4. **Turn the workflow on:** toggle **Active** (top right) and save.
5. **Copy the production webhook URL:** open the **Shopper request** node and copy the *Production URL*, for example `https://<you>.app.n8n.cloud/webhook/budgetiq`.
6. **In Vercel → Settings → Environment Variables**, add:
   - `N8N_WEBHOOK_URL` = the production URL from step 5
   - `N8N_SHARED_SECRET` = your secret from step 3 (type: Secret)
7. **Redeploy** in Vercel.

Check at `/api/status`: `N8N_WEBHOOK_URL` should say *found (workflow runs through n8n)*.
Each search then shows up under **Executions** in n8n.

To turn n8n off again, delete `N8N_WEBHOOK_URL` in Vercel and redeploy.
