# KIN Laravel application

KIN is a Laravel 12 application using PHP 8.2+, PostgreSQL on PlanetScale, and server-side sessions. The work is isolated on branch `php-migration`; the default branch and live website remain unchanged.

## Hosting requirements
- PHP 8.2 or newer
- Composer 2
- PostgreSQL-compatible database connection (PlanetScale PostgreSQL)
- PHP extensions: pdo_pgsql, mbstring, openssl, tokenizer, xml, ctype, curl, fileinfo, json, bcmath, intl
- Apache with mod_rewrite or an equivalent web-server configuration

## Database connection
The target PlanetScale database is `final` in organization `garyernest8`. Copy `.env.example` to `.env` on the server and replace the DB_HOST, DB_DATABASE, DB_USERNAME and DB_PASSWORD placeholders with the exact values from PlanetScale's Connect panel. Keep the private `.env` file on the server only. Never commit database credentials or send passwords in chat.

The repository's GitHub Actions workflow `.github/workflows/planetscale-postgres.yml` can create or verify the PostgreSQL database. It uses PlanetScale's GitHub OIDC action and must be manually started from the Actions tab. The PlanetScale OIDC trust must allow the `GaryHDSL/kin` repository on branch `php-migration`, grant organization-level database creation access for first-time provisioning, and permit database read access. The GitHub repository variable `PLANETSCALE_OIDC_TRUST_ID` must contain the trust ID. The workflow does not store a long-lived PlanetScale token.

After the database exists, create or obtain the database connection credentials in PlanetScale's Connect panel and put them in the server's private `.env`.

Install and initialise:

```bash
composer install --no-dev --optimize-autoloader
php artisan key:generate
php artisan migrate --force
php artisan config:cache
php artisan route:cache
php artisan view:cache
php artisan storage:link
```

The Laravel database migrations create users, reset tokens, sessions, properties, enquiries, agent applications, quotations, projects, documents, cache and queue tables. The `/health` endpoint checks the PHP/Laravel runtime and configured database connection.

## First administrator
Set `KIN_ADMIN_EMAIL`, `KIN_ADMIN_PASSWORD` and optionally `KIN_ADMIN_NAME` as temporary server environment variables, then run:

```bash
php artisan db:seed --class="Database\\Seeders\\KinAdminSeeder"
```

Remove the temporary admin password variable after seeding. Never enable public admin registration.

## Email and password recovery
Set MAIL_HOST, MAIL_PORT, MAIL_USERNAME, MAIL_PASSWORD, MAIL_SCHEME, MAIL_FROM_ADDRESS and MAIL_FROM_NAME in the hosting environment. For typical SMTP submission on port 587 use MAIL_SCHEME=smtp. Password reset is Laravel's built-in password broker and requires working SMTP.

## Domain deployment
Set the domain's document root to the Laravel `public/` folder, not the repository root. Keep `app/`, `bootstrap/`, `config/`, `database/`, `resources/`, `routes/`, `storage/` and `vendor/` outside the public document root. Ensure `storage/` and `bootstrap/cache/` are writable by PHP. Enable HTTPS and use APP_DEBUG=false in production.

## Implemented on this branch
- Laravel 12 project structure and Composer dependencies.
- PostgreSQL connection configuration through environment variables.
- Database migrations for users, sessions, properties, enquiries, agent applications, quotations, projects and documents.
- Registration, login, logout and password reset.
- Public property search API, property listing and detail pages.
- Agent application and property submission for moderation.
- Admin agent approval, property moderation and enquiry overview.
- Existing KIN public HTML pages moved into PHP-rendered page templates, with existing CSS and images retained.
- Health endpoint at `/health`.

This is a migration branch, not a production deployment. It must be installed on a PHP host, connected to the live PlanetScale database, and tested end-to-end before switching the live domain.
