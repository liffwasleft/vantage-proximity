# Vantage by SPORA EV

Product site for the Vantage Final Beta motorcycle proximity kit. Includes a hardware tour, an interactive simulator, and a Make-to-Order request and tracking flow. Product photos and graphics come from the Vantage site.

## Run locally

Use Node.js 22 or newer. To preview the pages at http://localhost:8080, run:

```sh
python3 -m http.server 8080 --directory public
```

Run `npx wrangler dev` to preview the Cloudflare Worker and API. The simulator and hardware pages work without a database.

## Enable live orders on Cloudflare

1. Run `npx wrangler d1 create vantage-orders`.
2. Add the following top-level key to `wrangler.jsonc` and paste the generated database ID.

   ```json
   "d1_databases": [
     {
       "binding": "ORDERS",
       "database_name": "vantage-orders",
       "database_id": "REPLACE_WITH_YOUR_DATABASE_ID"
     }
   ]
   ```

3. Initialize the schema with `npx wrangler d1 migrations apply vantage-orders --remote`. For local testing, use `--local` instead.
4. To set up the admin dashboard, store a randomly generated token with `npx wrangler secret put ORDER_ADMIN_TOKEN`. Use `.dev.vars` for a local token.
5. Deploy to the `vantage-proximity` Worker with `npx wrangler deploy`. Open `/internal/orders/` to review requests and update their status.

Orders in this build use D1. Existing Supabase records, if present, need a separate migration before switching an existing deployment.

The public pages live under `public/`, the order API is in `src/worker.js`, and the schema is in `migrations/`.
