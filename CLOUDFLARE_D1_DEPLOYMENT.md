# KIN Cloudflare Worker + D1 deployment

This branch changes the KIN runtime from Pages Functions to the existing Cloudflare Worker named `kin`.

## Architecture
- Worker entry point: `src/index.js`
- Static website output: `dist/` (created by `npm run build`)
- Static assets binding: `ASSETS`
- D1 binding: `nova8i`
- API routes: `/api/*` are handled by the Worker before static asset fallback.
- D1 database ID: `8054ddcd-d97d-47b7-89f1-530adea940e3`

## Safe preview deployment
Do not point the production `kin` Worker at this branch. A separate preview Worker configuration is included as `wrangler.preview.toml`; it deploys as `kin-preview` and uses the same D1 database binding.

For a preview build connected to `GaryHDSL/kin` on branch `cloudflare-d1`:
- Root directory: repository root
- Build command: `npm run build`
- Deploy command: `npx wrangler deploy --config wrangler.preview.toml`
- Install dependencies with `npm install` before the build/deploy commands.
- Confirm the `nova8i` D1 binding and `ASSETS` binding are present on the preview Worker.

The production configuration remains `wrangler.toml` and names the Worker `kin`. Do not change its Git deployment branch or deploy it until preview tests pass.

## Database
The nine KIN application tables were already created in D1 database `nova8i`. Do not rerun the initial SQL manually against a different database. Wrangler migrations are tracked in `migrations/`; confirm migration history before applying anything again.

## Included D1 workflows
- Client registration and login, using PBKDF2 password hashes and HttpOnly session cookies.
- Current-session lookup and sign-out.
- Public published-property retrieval.
- Agent application submission and approved-agent listing submission/list retrieval.
- Client enquiry submission and retrieval.

## Not yet migrated / not ready to cut over fully
- Password-reset email and password update.
- Leads & Jobs marketplace, including lead profiles, job posts, applications and messaging.
- Full quotation, project, document and testimonial workflows.
- Existing Supabase user accounts and records have not been imported.

Keep Supabase active for any still-used legacy pages until those features and data are migrated. Existing Supabase passwords cannot simply be copied as plaintext; account migration needs a deliberate secure process or users must reset/re-register.

## Safety
This branch is a preview candidate only. Do not merge into `main` or deploy to the production Worker until the Cloudflare preview has passed registration, login, session, logout, property search, agent application, agent listing and enquiry tests.
