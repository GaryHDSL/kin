# KIN — Place to Find Properties

KIN is the property and development platform operated under Core Webber.

## Current application architecture
- Server: `server.js` (Node) serves the static site and runs the handlers in `functions/api/`.
- Database: PostgreSQL via `DATABASE_URL`; `db.js` adapts the handlers' `env.DB` calls to `pg`. The schema in `migrations/postgres/0001_initial.sql` is applied on first start.
- Authentication: KIN-owned API using secure password hashing and HTTP-only session cookies.

## Run locally
`DATABASE_URL=postgres://... npm start` (listens on `PORT`, default 8080).

## API routes currently present
- `POST /api/auth/register`
- `POST /api/auth/login`
- `GET /api/auth/me`
- `POST /api/auth/logout`
- `GET /api/properties`
- `POST /api/properties` (approved agents or administrators)
- `POST /api/enquiries`

Some portal features, including password recovery, agent onboarding/approval, enquiry history, quotations, projects and testimonials, still require API implementation. Do not configure external browser database credentials; database access belongs on the server.
