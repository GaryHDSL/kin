# KIN Project Specification

## Product
KIN (Place to Find Properties) is a property discovery and development-services platform operated under Core Webber. The KIN application is maintained in this repository only.

## Production architecture
- Frontend: static HTML, CSS and browser JavaScript served by the KIN Node.js application.
- Runtime: Node.js HTTP server started with `npm start` on Railway.
- Database: PlanetScale PostgreSQL, accessed only by the server through `DATABASE_URL`.
- Data access: `db.js` adapts the API handlers to node-postgres.
- Authentication: KIN-managed password hashing and server-side sessions with HTTP-only, Secure, SameSite cookies.
- API: server-side route handlers under `functions/api/`.

## Security requirements
- Never store plaintext passwords.
- Never expose database credentials in browser JavaScript or public files.
- Protect account and agent routes with server-side session and role checks.
- Agent privileges must be granted only after an explicit administrator approval.
- Public property queries must return published listings only.
- Client data must be scoped to the authenticated account.

## Current API surface
- Client registration, login, session lookup and logout.
- Agent application submission and application status lookup.
- Public property search and authenticated agent property submission.
- Authenticated client enquiry history and public enquiry submission.

## Work still required
Password-reset delivery, administrator approval tools, quotations, project tracking, document uploads, testimonial moderation and the complete Leads & Jobs workspace require further implementation and production testing. Do not configure Supabase, Cloudflare D1 or browser-side database credentials for this architecture.
