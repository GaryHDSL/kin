# KIN — Place to Find Properties

KIN is the property and development platform operated under Core Webber.

## Production architecture
- Runtime: Node.js server on Railway.
- Database: PlanetScale PostgreSQL, configured through the server-only `DATABASE_URL` variable.
- API handlers: `functions/api/`.
- Authentication: KIN-managed password hashing and HTTP-only session cookies.

## Run locally
Set `DATABASE_URL` in the server environment, then run `npm start`. The server listens on `PORT` (default 8080).

## API routes
- `POST /api/auth/register`
- `POST /api/auth/login`
- `GET /api/auth/me`
- `POST /api/auth/logout`
- `GET /api/properties` — published listings
- `GET /api/properties?mine=1` — authenticated user's listings
- `POST /api/properties` — approved agents or administrators
- `GET /api/enquiries` — authenticated user's enquiries
- `POST /api/enquiries` — public enquiry submission
- `GET /api/agent-applications` — current user's application status
- `POST /api/agent-applications` — submit an application
- `GET /api/admin/agent-applications` and `PUT /api/admin/agent-applications` — administrator-only agent review

Never place database credentials in frontend JavaScript. Do not configure Supabase or Cloudflare D1 for the Railway/PlanetScale production architecture.
