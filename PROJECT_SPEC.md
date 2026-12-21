# PLACE 2 FIND PROPERTIES — Project Specification

## Product
PLACE 2 FIND PROPERTIES is the property discovery, farming and engineering services platform operated under Core Webber. All implementation belongs in this repository only.

## Architecture
- Node.js HTTP server on Railway.
- PlanetScale PostgreSQL through server-only `DATABASE_URL`.
- Static HTML/CSS/browser JavaScript with server-side API handlers in `functions/api/`.
- Platform-managed PBKDF2 passwords, HTTP-only sessions and optional Google OAuth.
- Database-backed CMS for public page title, header/navigation, main body and footer.
- Private document files stored in PostgreSQL with a 5 MB per-file limit.
- No Supabase or Cloudflare D1 in this architecture.

## Roles
- Client: account profile, enquiries, renovation, moving, materials-credit requests, documents and website assistant.
- Agent: client services, agent application, admin approval, property listings, private documents and listing review.
- Engineer: client services, job board, atomic job acceptance, assigned-job lock, completion, quotations, invoices and earnings target calculator.
- Admin: CMS, user roles/status, properties, agent approvals, client service requests, services/products, jobs, documents, enquiries, finance records, testimonials, notifications and audit history.

## Security requirements
- Never store plaintext passwords.
- Keep database and provider credentials server-side.
- Require an admin-only, one-time secret to bootstrap the first admin account.
- Do not allow public role escalation.
- Require admin approval before agent listing privileges.
- Public property search returns published listings only.
- User documents are private and downloadable only by their owner or an administrator.
- Job acceptance must be an atomic database update so two engineers cannot accept the same job.
- Reassignment is administrator-only and recorded in the assignment history.
- Client data must be scoped to the authenticated account.

## Current implementation scope
The platform expansion adds PostgreSQL tables and APIs for CMS pages, services, products, documents, client requests, engineering jobs and assignments, quotations, invoices, testimonials, notifications, audit logs and Google OAuth. Existing public page main content, header and footer are imported into the CMS on first server startup.

## External configuration still required
- Railway `ADMIN_SETUP_TOKEN` for the first administrator bootstrap.
- Google OAuth client ID, client secret and registered callback URI to activate Google sign-in.
- OpenAI API key to activate the website AI assistant.
- A WhatsApp Business API provider and credentials for automated outbound WhatsApp messages. The admin UI currently provides in-app notifications and click-to-chat links.
- Production migration and full end-to-end validation require owner approval before deployment.
