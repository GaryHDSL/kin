# KIN — SQLite / PHP backend

KIN is a Core Webber property marketplace and client portal. Public pages remain HTML/CSS/JavaScript; account and database operations run through a PHP JSON API backed by SQLite.

## Requirements
- PHP 8.1+ with PDO and PDO_SQLITE enabled.
- Apache hosting with PHP support (for example, compatible cPanel hosting).
- HTTPS for production and a writable server-side `storage/` directory.

GitHub Pages and static-only hosting cannot execute this PHP backend. Deploy to PHP hosting. The database is created automatically at `storage/kin.sqlite` on the first API request. Keep this directory private and back it up; never commit the database to Git.

## Database
The API creates profiles, agent_applications, properties, enquiries, quotations, projects, documents, testimonials and password_resets. Passwords use PHP `password_hash`; SQL uses prepared statements; sessions are server-side; SQLite foreign keys and WAL mode are enabled.

## Deployment
1. Upload the repository to your PHP hosting document root.
2. Confirm PHP 8.1+ and the `pdo_sqlite` extension are enabled.
3. Make `storage/` writable by PHP (permissions depend on hosting; use the least permissive setting that works).
4. Keep `storage/` blocked from web access using the included Apache `.htaccess`.
5. Enable HTTPS and configure server email/SMTP for password reset delivery.
6. Test `/api/?action=me`, client registration/login, agent application, enquiry submission and public property search.
7. Back up `storage/kin.sqlite` regularly. Do not overwrite it when deploying website updates.

## Roles and listings
Agent applications create a regular account and a pending application. An administrator must approve an applicant by changing the matching `profiles.role` to `agent` and `agent_applications.status` to `approved` using a trusted SQLite administration tool. Agents can submit listings as `pending_review`; staff must verify and publish listings. Public search returns only `published` properties.

Quotation, project and document tables are prepared for future staff workflows. Add protected admin tooling, POPIA privacy/retention controls, rate limiting, automated backups and live-host security testing before production customer data is collected.

## Migration status
This SQLite conversion is being prepared on the `sqlite-backend` branch. It is not live until deployed to PHP hosting and tested there. Existing Supabase data is not automatically copied; export and migrate any records before switching production traffic.
