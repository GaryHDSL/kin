# KIN — Place to Find Properties

KIN is the property and development platform operated under Core Webber. This repository is separate from Zuri Logistics.

## Application architecture

- Frontend: static HTML, CSS and browser JavaScript.
- Runtime/API: Node.js 20+ using the built-in HTTP server in `server.js`.
- Hosting: Railway.
- Database: PlanetScale PostgreSQL.
- PostgreSQL driver: `pg`.
- Authentication: KIN-managed PBKDF2 password hashing and HTTP-only session cookies.
- Schema: `migrations/postgres/0001_initial.sql`.

The old Cloudflare Pages Functions and SQLite/D1 implementation are not used by this Railway deployment.

## Railway configuration

Set the KIN Railway service to deploy this repository and use:

- Build command: `npm install`
- Start command: `npm start`
- Health check path: `/health`
- Required variable: `DATABASE_URL` — the PlanetScale PostgreSQL connection URI for the KIN runtime role, with SSL verification enabled.
- Railway supplies `PORT`; the server listens on it automatically.

Do not put database credentials in frontend JavaScript or commit them to this repository. The current server reads `DATABASE_URL`; do not create separate `DB_HOST`, `DB_USER` or `DB_PASSWORD` variables.

## Database setup

Apply `migrations/postgres/0001_initial.sql` once to the intended PlanetScale PostgreSQL database before enabling account features. It creates the KIN tables: `users`, `sessions`, `properties`, `enquiries` and `agent_applications`.

For a PostgreSQL CLI connection, use the connection URI stored in your local environment and run:

```sh
psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f migrations/postgres/0001_initial.sql
```

Do not run the SQLite migration in the old `migrations/0001_initial.sql` path. Do not drop or recreate an existing database to apply this schema.

## API routes

- `GET /health` and `GET /api/health`
- `POST /api/auth/register`
- `POST /api/auth/login`
- `GET /api/auth/me`
- `POST /api/auth/logout`
- `GET /api/properties`
- `POST /api/properties` (approved agents or administrators)
- `POST /api/enquiries`

Password recovery, agent application and approval workflows, client enquiry history, quotations, projects and testimonials still need dedicated API implementation.

## Local development

Use Node.js 20 or later, set `DATABASE_URL` in your local environment, install dependencies with `npm install`, then run `npm start`. Never commit a real connection string or password.
