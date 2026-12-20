# KIN Project Specification

## Product
KIN (Place to Find Properties) is the property discovery and development-services platform operated under Core Webber. It is maintained in its own repository, separate from Zuri Logistics Group.

## Architecture
- Static HTML/CSS/JavaScript frontend served by the Node.js application.
- Node.js HTTP API in `server.js`, deployed on Railway.
- PlanetScale PostgreSQL accessed server-side through the `pg` package and `DATABASE_URL`.
- KIN-managed authentication using PBKDF2 password hashing and secure HTTP-only session cookies.
- PostgreSQL schema maintained in `migrations/postgres/`.

## Security requirements
- Never store plaintext passwords.
- Never expose database credentials in browser JavaScript or source control.
- Use parameterized PostgreSQL queries.
- Protect account and agent routes with server-side session and role checks.
- Agent privileges must be granted only after a trusted approval process.
- Keep the database connection string in Railway Variables.

## Implemented API
Registration, login, current-user lookup, logout, public property retrieval, agent/admin property submission, public enquiries and a PostgreSQL health check.

## Remaining work
Password recovery, agent application and approval workflows, client enquiry history, quotations, projects and testimonials require further backend implementation.
