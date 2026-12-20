# KIN — Place to Find Properties

KIN is the property and development platform operated under Core Webber.

## Current application architecture
- Frontend: static HTML, CSS and JavaScript.
- API: Cloudflare Pages Functions under `functions/api/`.
- Authentication: KIN-owned API using secure password hashing and HTTP-only session cookies.
- Database: the API currently expects a Cloudflare D1 binding named `DB`.
- Database schema: `migrations/0001_initial.sql`.

## Deployment
Deploy this repository as a Cloudflare Pages project with Functions enabled. Configure the D1 database binding as `DB` and apply the SQL migration before enabling account features.

## API routes currently present
- `POST /api/auth/register`
- `POST /api/auth/login`
- `GET /api/auth/me`
- `POST /api/auth/logout`
- `GET /api/properties`
- `POST /api/properties` (approved agents or administrators)
- `POST /api/enquiries`

Some portal features, including password recovery, agent onboarding/approval, enquiry history, quotations, projects and testimonials, still require API implementation. Do not configure external browser database credentials; database access belongs on the server.
