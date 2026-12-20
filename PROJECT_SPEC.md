# KIN Project Specification

## Product
KIN (Place to Find Properties) is a property discovery and development-services platform operated under Core Webber.

## Architecture
- Static HTML/CSS/JavaScript frontend.
- Server-side API implemented with Cloudflare Pages Functions.
- KIN-managed authentication with PBKDF2 password hashing and secure HTTP-only session cookies.
- Database access through a server-side Cloudflare D1 binding named `DB`.
- SQL schema and migrations are maintained in the `migrations/` directory.

## Security requirements
- Never store plaintext passwords.
- Never expose database credentials in browser JavaScript.
- Protect account and agent routes with server-side session and role checks.
- Agent privileges must be granted only after a trusted approval process.

## Current implementation status
Authentication, basic property retrieval, property submission and public enquiries have API routes. Password recovery, agent application and approval workflows, client enquiry history, quotations, projects and testimonials require further backend implementation.
