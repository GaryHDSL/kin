# KIN — Place to Find Properties

## Platform
Laravel 12, PHP 8.2+, MySQL 8.0+/MariaDB 10.6+, server-side sessions, Laravel password broker and PDO/Eloquent database access.

## Public website
- Property search homepage and published sale/rental listings.
- Filters for location, property type, price and bedrooms.
- Property detail pages and property enquiries.
- Existing KIN content pages for modern homes, construction, renovations, farming, livestock, fish farming and agricultural machinery.
- Contact and property-selling enquiry forms.
- Responsive existing KIN design, existing logo and imagery.

## Accounts and portals
- Client registration, login, logout and password reset.
- Client dashboard with own enquiries and agent application status.
- Agent applications reviewed by an administrator.
- Approved agents submit property listings for moderation.
- Administrator dashboard reviews agent applications, publishes or archives listings, and reviews enquiries.
- Leads directory, job postings, applications and messaging endpoints.

## Database
Laravel migrations create users, password reset tokens, sessions, properties, enquiries, agent applications, quotations, projects, documents, cache, queue, lead accounts, job posts, job applications and messages.

## Security
- Password hashing through Laravel's hashed model cast.
- CSRF protection on web forms and same-origin authenticated requests.
- Server-side role checks; public registration cannot select admin or agent roles.
- Published-only public property visibility.
- Agent listings require moderation before public publication.
- Database credentials are server environment variables and must never be committed.
- Production requires HTTPS, APP_DEBUG=false, secure session cookies, SMTP and a documented POPIA/privacy process.

## Deployment gate
The migration branch must pass GitHub Actions installation and SQLite migration checks, then be configured with the real MySQL credentials on the PHP host. Test registration, login, reset email, client/agent/admin permissions, property search, enquiries, leads/jobs and database backups before production cutover.
