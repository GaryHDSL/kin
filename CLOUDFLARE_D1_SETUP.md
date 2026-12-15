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

## 5. Agent approval
Agent applications are stored with `status = 'pending'`. After verifying the agent, an authorized administrator can approve them in the D1 SQL console:

```sql
UPDATE profiles
SET role = 'agent', updated_at = CURRENT_TIMESTAMP
WHERE id = (
  SELECT user_id FROM agent_applications
  WHERE id = 'APPLICATION_ID' AND status = 'pending'
);

UPDATE agent_applications
SET status = 'approved'
WHERE id = 'APPLICATION_ID' AND status = 'pending';
```

Use the actual application ID from the D1 database. Do not expose administrator access or SQL console credentials to agents.

## 6. Current feature coverage and remaining work
The branch now connects the homepage's published-property search, client registration/login, agent applications/login, agent listing submissions, client enquiry submissions, and sign-out to the D1 API.

These features are not yet implemented against D1: password-reset email delivery, testimonial submissions, quotation/project management, and the Leads & Jobs page (which still uses the previous Supabase integration). Do not remove or disable the existing Supabase project until those remaining flows and any existing records have been migrated and tested.

## 7. Deploy safely
The pull request is a review branch. Once reviewed, merge it to the branch configured as the Pages production branch, or configure a Pages preview deployment for this branch first. Verify the preview before changing production traffic. Confirm the D1 binding is present in both Preview and Production.
