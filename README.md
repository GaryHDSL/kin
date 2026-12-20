# KIN — Place to Find Properties

KIN is the property and development platform operated under Core Webber. This repository is separate from the Zuri Logistics Group website.

## Railway application architecture

- Frontend: static HTML, CSS and JavaScript served by the Node.js application.
- API: Node.js HTTP server in `server.js`.
- Authentication: KIN-managed PBKDF2 password hashing and secure, HTTP-only session cookies.
- Database: PlanetScale PostgreSQL through the server-side `pg` connection pool.
- Schema: `migrations/postgres/0001_initial.sql`.

The old `functions/` directory contains the former Cloudflare Pages Functions implementation. Railway runs `server.js`; it does not execute Cloudflare Pages Functions or use a D1 binding.

## Railway configuration

Set `DATABASE_URL` in the KIN Railway service to the full PlanetScale PostgreSQL connection URI copied from the PlanetScale Connect panel for the KIN database role. Keep the SSL mode supplied by PlanetScale (prefer `sslmode=verify-full`). Never put the database password in source control or browser JavaScript.

Railway supplies `PORT`. The server listens on `0.0.0.0` and that port. Railway runs `npm install` and then `npm start`. The health-check endpoint `/health` verifies PostgreSQL with `SELECT 1`.

## Apply the database schema

Before testing registration or login, execute `migrations/postgres/0001_initial.sql` against the PlanetScale PostgreSQL database. It creates the five KIN tables: `users`, `sessions`, `properties`, `enquiries`, and `agent_applications`.

This migration is intended for an empty database. Do not run destructive reset commands against a database containing data.

## API routes

- `POST /api/auth/register`
- `POST /api/auth/login`
- `GET /api/auth/me`
- `POST /api/auth/logout`
- `GET /api/properties`
- `POST /api/properties` (agents or administrators)
- `POST /api/enquiries`
- `GET /health` and `GET /api/health`

Password recovery, agent application/approval, client enquiry history, quotations, projects and testimonials still need implementation.
