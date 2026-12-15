# KIN — Project Specification

## Purpose
KIN (Place to Find Properties), under Core Webber, is a property marketplace and development portal for property sales/rentals, modern homes, farming projects, construction and client services.

## Front end
The existing responsive HTML/CSS pages, property imagery, service pages, navigation, French/English language handling and SEO metadata are retained.

## Backend architecture
- PHP 8.1+ JSON API.
- SQLite database stored on the PHP server in `storage/kin.sqlite`, outside browser access.
- PDO_SQLITE for database connections.
- PHP server-side sessions for authentication.
- `password_hash()` / `password_verify()` for password storage and verification.
- Prepared SQL statements, foreign keys and CSRF protection for authenticated writes.

## Database entities
- profiles: clients, agents, staff and administrators.
- agent_applications: agent onboarding and approval status.
- properties: property details, sale/rental type, prices, features, image URLs and moderation status.
- enquiries: client service/property requests.
- quotations and projects: client quotation and project records.
- documents: private document metadata.
- testimonials: client feedback awaiting moderation.
- password_resets: hashed, expiring, single-use password reset tokens.

## Security requirements
- Never store raw passwords.
- Never expose the SQLite database file to the web.
- Keep the storage directory private and writable only by the PHP process.
- Use HTTPS and secure, HttpOnly, SameSite session cookies.
- Use CSRF tokens for authenticated state-changing requests.
- Public property search returns published listings only.
- Clients can view only their own records.
- Agent listings remain pending until verified by Core Webber.
- Admin permissions must be assigned only through a trusted server/database operation.
- Configure secure SMTP delivery for password reset links.
- Apply POPIA privacy, consent, retention and data-subject request processes before production use.

## Deployment
PHP hosting is required. GitHub Pages/static hosting cannot execute PHP. Enable PDO_SQLITE, HTTPS and server backups. Test registration, login, logout, password recovery, role approval, enquiry submission, agent listing moderation, property search and database restore on staging before launch.

## Outstanding work
- Finish migrating the separate Jobs & Leads workspace to the SQLite API.
- Add secure admin tools for approving agents, moderating property listings and managing quotations/projects.
- Add protected property image/document uploads and storage permissions.
- Configure SMTP and test email delivery.
- Migrate existing Supabase data, if any, before production cutover.
- Perform security, accessibility, mobile, performance and POPIA reviews.
