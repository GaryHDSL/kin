# KIN — Cloudflare Pages + D1 setup

This keeps the existing static KIN website on Cloudflare Pages. Cloudflare Pages Functions run on the Workers runtime and connect to D1; a separate server or PHP hosting is not required.

## 1. Create the D1 database
1. Open Cloudflare Dashboard → Storage & databases → D1 SQL database.
2. Create a database named `kin-database`.
3. Copy its database ID into `wrangler.toml`, replacing `REPLACE_WITH_CLOUDFLARE_D1_DATABASE_ID`.

## 2. Bind D1 to the existing Pages project
1. Open Workers & Pages → select the existing KIN Pages project.
2. Open Settings → Functions → D1 database bindings.
3. Add a binding with variable name `DB` and select `kin-database`.
4. Add the same binding to both Production and Preview environments if both are used.
5. Save and redeploy the Pages project.

## 3. Apply the schema
From a terminal with Wrangler authenticated to the correct Cloudflare account, run:

```bash
npx wrangler d1 migrations apply kin-database --remote
```

For local development:

```bash
npx wrangler d1 migrations apply kin-database --local
```

## 4. Verify
After deployment, open `https://YOUR-KIN-DOMAIN/api/me`. It should return JSON with `user: null` when signed out. `/api/properties` should return a JSON properties collection.

## Important migration notes
- This adds the D1 schema and Pages Functions API foundation. It does not automatically copy existing Supabase records or switch every existing page script to the new API.
- Keep the existing Supabase project active until data has been exported, imported into D1, and all account, dashboard, listing, and enquiry flows have been tested.
- Do not put service-role keys or database credentials in browser JavaScript.
- Configure backups and test recovery before collecting live customer data.
- The Pages project must deploy from the branch containing the `functions/`, `migrations/`, and `wrangler.toml` files.
