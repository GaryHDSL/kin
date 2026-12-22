# PLACE 2 FIND PROPERTIES

PLACE 2 FIND PROPERTIES is the property discovery, farming and engineering services platform operated under Core Webber. All application code and data workflows live in this repository.

## Production architecture
- Runtime: Node.js HTTP server on Railway.
- Database: PlanetScale PostgreSQL, accessed server-side through the private `DATABASE_URL` variable.
- Frontend: HTML, CSS and browser JavaScript served by the PLACE 2 FIND PROPERTIES application.
- API handlers: `functions/api/`.
- Authentication: PBKDF2 password hashing, HTTP-only sessions and optional Google OAuth.
- CMS: public page title, navigation/header, main content and footer are imported into PostgreSQL on first start and rendered from the database.
- Dashboard uploads: one shared multi-file component stores PDFs, DOCX files and raster images in the existing PostgreSQL `documents` table (5 MB per file; 30 MB per form). `document_links` associates files with dashboard records while private files remain owner/admin-only. Published property photos and CMS media use the same database storage.

## Railway variables

Keep all secrets in Railway Variables, never in the repository or browser code.

| Variable | Purpose |
|---|---|
| `DATABASE_URL` | PlanetScale PostgreSQL runtime connection string; used by application APIs for normal data operations. |
| `DATABASE_ADMIN_URL` | Optional separate PlanetScale PostgreSQL connection string for startup migrations. Its database role must be allowed to create/alter tables, columns, indexes and constraints. It takes precedence over the legacy `MIGRATION_DATABASE_URL`. If omitted, `DATABASE_URL` itself must have those schema privileges. |
| `ADMIN_EMAIL` | First administrator email; defaults to the agreed administrator email |
| `ADMIN_SETUP_TOKEN` | One-time secret for creating the first administrator; generate a random 32-byte token |
| `GOOGLE_CLIENT_ID` | Google OAuth client ID |
| `GOOGLE_CLIENT_SECRET` | Google OAuth client secret |
| `GOOGLE_REDIRECT_URI` | Exact OAuth callback URL ending in `/api/auth/google/callback` |
| `OPENAI_API_KEY` | Optional key to activate the website's knowledge-grounded AI assistant |
| `OPENAI_MODEL` | Optional Responses API model; defaults to `gpt-4.1-mini` |
| `RESEND_API_KEY` | Resend API key used to deliver KIN enquiry and application notifications. |
| `KIN_EMAIL_FROM` | Sender identity verified in Resend, e.g. `PLACE 2 FIND PROPERTIES <notifications@your-verified-domain>`; use your own verified domain. |

Generate a one-time administrator token on a computer with Node.js:
```powershell
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```
Copy the output directly into Railway as `ADMIN_SETUP_TOKEN`. Do not paste the token or any password into ChatGPT or GitHub.

After the first deployment with these variables:
1. Open `/admin-setup.html`.
2. Confirm the administrator email, paste the one-time token and create a strong password (at least 12 characters).
3. The token can no longer be used after the first administrator has been created.
4. Sign in at `/admin.html`.

For Google sign-in, create a Google OAuth Web application and register the exact redirect URI configured in Railway. The client ID and secret belong only in Railway Variables.

## Main platform areas
- Public property pages and property search.
- Database-managed website pages, navigation and footer.
- Client portal: enquiries, renovations, materials-credit requests, moving requests, private CV/profile documents and website AI assistant.
- Agent portal: agent application, administrator approval, property submissions, listing review and private documents.
- Engineer portal: open job board, atomic one-click job acceptance, assigned-job locking, completion, quotation and invoice generation, and a R25,000 earnings target calculator.
- Administrator portal: CMS, users and roles, properties, agent approvals, client requests, services, farm parts/products, engineering jobs, documents, enquiries, quotes, invoices, testimonials and notifications.

## API routes
- `POST /api/auth/register`, `POST /api/auth/login`, `GET /api/auth/me`, `POST /api/auth/logout`
- `GET /api/auth/google`, `GET /api/auth/google/callback`
- `POST /api/admin/bootstrap` — one-time protected first-admin creation
- `GET/POST/PUT /api/admin/workspace` — administrator CMS and central workspace
- `PUT /api/admin/users`, `PUT /api/admin/service-requests`, `PUT /api/admin/testimonials`
- `GET/POST/PUT /api/properties` — public listings, agent submission and admin approval
- `GET/POST /api/agent-applications`, `GET/PUT /api/admin/agent-applications`
- `GET/POST /api/enquiries`, `GET/POST /api/service-requests`
- `GET/POST /api/documents` — private upload/list/download
- `GET/POST /api/attachments` — permission-checked references from stored documents to dashboard records
- `GET/POST/PATCH /api/engineer/jobs`
- `GET/POST /api/finance/quotations`, `GET/POST /api/finance/invoices`
- `POST /api/assistant/chat` — requires `OPENAI_API_KEY`

## Local development
Set `DATABASE_URL` in the server environment. For separate least-privilege runtime and schema-management roles, also set `DATABASE_ADMIN_URL` to the admin-capable connection string, then run:
```bash
npm install
npm start
```
The server listens on `PORT` (default 8080). At startup, an idempotent schema-repair migration first fills missing columns on existing tables, the base migrations create missing tables, and the repair migration runs again to complete the schema. These migrations use `DATABASE_ADMIN_URL` (or `DATABASE_URL` when no separate admin URL is configured). If the migration connection cannot create or alter the required schema, the server exits rather than starting with broken account features. Normal API requests continue to use `DATABASE_URL`. Existing public HTML main content, header and footer are imported once; subsequent admin edits are served from PostgreSQL.

## Safety and deployment
- Do not configure Supabase or Cloudflare D1 for this Railway/PlanetScale application.
- Never commit database credentials, OAuth secrets, AI keys or administrator setup tokens.
- Do not run production migrations or deploy until the owner approves the release.
- KIN enquiry, client service-request, agent/engineer registration, agent application, property listing and testimonial notifications are sent to `susugorger@gmail.com` through Resend when `RESEND_API_KEY` and `KIN_EMAIL_FROM` are configured. Public website enquiry forms submit to the central enquiry API and are saved in the database. If the mail variables are missing, the enquiry is still saved and the API reports `email_sent: false`. The current admin notification centre also creates in-app alerts and WhatsApp click-to-chat links. Automated outbound WhatsApp delivery still requires a WhatsApp Business API provider and credentials.
- The earnings calculator is illustrative, not a promise of work or income.
- Run the GitHub syntax-check workflow and staging end-to-end tests before merging or deploying.
