# KIN PHP migration foundation

This is the isolated PHP backend foundation for **KIN – Place to Find Properties**.
The current public HTML site is intentionally preserved while the PHP version is built and tested.

## Runtime
- PHP 8.2+
- PDO MySQL extension
- MySQL 8.0+ or MariaDB 10.6+
- HTTPS in production

## Database setup
1. Create a dedicated MySQL database and database user in the hosting control panel.
2. Grant that user access only to the KIN database.
3. Run `database/schema.mysql.sql` in phpMyAdmin or the host SQL console.
4. Set `KIN_DB_HOST`, `KIN_DB_PORT`, `KIN_DB_NAME`, `KIN_DB_USER`, and `KIN_DB_PASSWORD` as server environment variables.
5. Never commit credentials or expose them in browser JavaScript.

## Health check
Point the PHP site's document root at `php/public`, then request `/api/health.php`.
A successful response confirms PHP execution and a live MySQL connection. A 503 response is intentionally generic; details go only to the server error log.

## Deployment
GitHub stores and versions this code; it does not execute PHP or provide a MySQL database. Deploy this directory to a PHP-capable host and point the KIN domain/subdomain document root at `php/public`. Do not switch the live domain until the new site and database pass testing.

## Scope of this first commit
This is the database connection and schema foundation only. Existing HTML pages, Cloudflare Functions endpoints and Supabase migration files are preserved. Next: secure PHP registration/login/session/logout/password recovery; then property search and enquiry APIs; then client, agent and admin dashboards.
