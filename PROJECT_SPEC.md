# KIN Project Specification

## Product
KIN (Place to Find Properties) is a property discovery and development-services platform operated under Core Webber. It is maintained in its own repository, separate from Zuri Logistics.

## Architecture
- Static HTML/CSS/JavaScript frontend.
- Node.js 20+ API and static-file server in `server.js`.
- Railway hosting.
- PlanetScale PostgreSQL database accessed server-side with the `pg` package and `DATABASE_URL`.
- KIN-managed authentication using PBKDF2 password hashing and secure HTTP-only session cookies.
- PostgreSQL schema: `migrations/postgres/0001_initial.sql`.

The legacy Cloudflare Pages Functions and SQLite/D1 code are not part of the Railway runtime.

## Security requirements
- Never store plaintext passwords.
- Never expose database credentials in browser JavaScript.
- Use the Railway `DATABASE_URL` variable; do not commit secrets.
- Require HTTPS for session cookies in production.
- Protect account and agent routes with server-side session and role checks.
- Agent privileges must be granted only through a trusted approval process.

## Current API implementation
- Registration, login, session lookup and logout.
- Public property retrieval and agent/admin property submission.
- Public property and service enquiries.
- Database health check.

Password recovery, agent application and approval workflows, client enquiry history, quotations, projects and testimonials require further backend implementation.
