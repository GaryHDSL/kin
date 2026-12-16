# KIN — Place to Find Properties

Single source of truth: this repository, the Cloudflare Pages project named kin, and its D1 binding DB.

Production: https://property.zurilogisticsgroup.co.za
GitHub: https://github.com/GaryHDSL/kin

Stack: static HTML/CSS/JS, Cloudflare Pages Functions, Cloudflare D1.
Apply migrations/0001_initial.sql to the DB binding before deploying.
Passwords use PBKDF2-SHA256; session tokens are hashed in D1 and stored in secure HttpOnly cookies. Never commit secrets.
