# KIN technical audit

Audit date: 2026-12-23  
Repository: `GaryHDSL/kin`  
Checkout: `main` (local checkout; remote ref refresh was blocked by `.git/FETCH_HEAD` permissions)

## Summary

The application is a Node.js HTTP server with static HTML/CSS/JavaScript, API handlers in `functions/api/`, and PostgreSQL migrations under `migrations/postgres/`. The working tree had pre-existing uncommitted edits in the quotation API and migration; this audit leaves them untouched.

The audit repaired dashboard and enquiry defects, expanded the existing shared navigation to cover the second header type, and added regression tests. The audit cannot certify production operation: `DATABASE_URL` is not configured, the live-site browser host was unavailable, and the README says production migration/deployment requires owner approval.

## Findings and disposition

| Severity | Area and location | Finding | Disposition |
|---|---|---|---|
| High | `server.js`, runtime configuration | API and persistent database journeys cannot run locally without `DATABASE_URL`. Production database state and stored records were not inspected. | Blocked by missing runtime configuration; no database mutations attempted. |
| High | `client-dashboard.html`, `agent-dashboard.html`, `properties-sale.html`, `properties-rent.html`, `property-detail.html`, `sell.html` | Property pages use illustrative/sample listings. Dedicated client rental requirements and direct client property submission workflows are not implemented as structured property records. | Outstanding product work; existing pages and data model retained. |
| High | `agent-dashboard.html`, `js/agent-dashboard.js`, database/API inventory | Agent CRM features for buyer/tenant management, appointments, and assigned property enquiries are absent. Existing agent features cover listing submission, review, upload, and ownership-scoped listing edits. | Outstanding; no appointment or CRM schema/API exists to safely extend without product design. |
| High | `functions/api/admin/workspace.js`, `js/admin-workspace.js` | Enquiries were displayed with truncated message text and had no management action. | Fixed: administrators can expand full enquiry details and update status; status changes are admin-only and audit-logged. |
| High | `js/dashboard.js` | Pending accounts created an empty results array, then the dashboard read `results[0..2].status`, which could throw before pending account messaging completed. | Fixed with safe optional checks; regression test added. |
| High | `construction.html`, `properties-rent.html`, `properties-sale.html`, `property-detail.html`, `sell.html` | Enquiry forms used registration/detail links as their only action and did not load the shared public-enquiry handler. | Fixed by wiring the existing forms to `js/public-enquiry.js` and using submit controls. The shared handler validates name/email/message and posts to `/api/enquiries`. |
| Medium | `js/site-chrome.js`, `js/auth-nav.js`, pages using `.inner-nav` | The shared farming menu and authenticated header behavior only targeted `.nav-links`, leaving inner pages without those controls. | Fixed: inject the Farming submenu and shared account control into `.inner-nav` pages, with mobile dropdown styling. |
| Medium | `functions/api/enquiries.js` | Public enquiry persistence is present and inserts into the existing `enquiries` table, but a real database transaction could not be verified in this environment. | Mocked route test confirms field validation and the insert call; live database verification remains blocked. |
| Medium | `functions/api/health.js` | Health endpoint checks a subset of required tables only; it is not a full migration or capability check for every dashboard workflow. | Existing endpoint reviewed; broader live readiness remains unverified. |
| Medium | `admin.html`, `js/admin-workspace.js`, `functions/api/admin/workspace.js` | Admin workspace exposes CMS, users, property approvals, service requests, uploads, finance, and enquiries, but no appointment management exists. | Existing admin-only protections retained. Appointment management remains outstanding because no underlying appointment model exists. |
| Medium | `functions/api/properties.js`, `functions/api/attachments.js`, `functions/api/documents/index.js` | Agent property uploads are stored as private documents and linked into property image records/URLs. Browser-visible property gallery rendering for live listings was not end-to-end verified. | Upload authorization, document ownership and attachment workflows are covered by existing tests; live gallery rendering remains unverified. |
| Medium | `functions/api/auth/*`, `js/login.js`, `js/register.js`, `js/agent-register.js` | Client registration/login and role-based redirects are implemented; agent/engineer accounts require approval; Google OAuth depends on production credentials. Password reset and session behavior require a live database/provider for end-to-end verification. | Source and existing tests reviewed; live account journeys not run. |
| Medium | `tests/quotation-workflow.test.js` | Two existing quotation tests fail against uncommitted VAT-number validation edits in `functions/api/finance/quotations.js`. | Preserved the pre-existing changes. Failures and exact output are recorded below; not attributed to this audit's files. |
| Low | 27 HTML files | Static relative-reference scan reported only four `/api/auth/google` references, which are server API routes rather than missing files. | No broken static local file references found by the scan. |
| Low | Farming pages/images and third-party image URLs | Farming page markup and image descriptions exist, but remote image reachability/rendering could not be inspected in a browser. | Link reachability and visual rendering remain unverified. |

## Changes made in this audit

- `js/dashboard.js`: avoid indexing absent data results for pending users.
- `functions/api/admin/workspace.js`: admin-only enquiry status update with audit log.
- `js/admin-workspace.js`: full enquiry detail disclosure and status controls.
- `js/site-chrome.js`, `js/auth-nav.js`: support the existing `.inner-nav` header with shared Farming/account controls.
- `construction.html`, `properties-rent.html`, `properties-sale.html`, `property-detail.html`, `sell.html`: wire enquiry forms to the shared API submission handler and submit buttons.
- `tests/admin-enquiries.test.js`: cover admin status authorization/validation, pending dashboard handling, enquiry validation/database insert invocation, and page handler wiring.

No database schema or production configuration was changed by this audit. The unrelated pre-existing quotation migration edit remains in the worktree.

## Tests and checks

- `node --test tests/admin-enquiries.test.js`: 6 passed, 0 failed.
- `node --check` on the changed JavaScript files: passed.
- `git diff --check`: passed.
- Static relative-reference scan across 27 HTML pages: no missing local files; 4 valid API-route references were reported as expected.
- Full `npm.cmd test`: 23 passed, 2 failed. Both failures are in `tests/quotation-workflow.test.js`: existing dirty API edits now require a VAT number in cases where the tests omit it, producing a 400 instead of the asserted 201.
- Live site, browser console, remote image loading, database queries, and production API responses: not verified because the browser access host was unavailable and `DATABASE_URL` is unset.

## Deployment

No production changes were deployed. `README.md` explicitly says not to deploy or run production migrations until the owner approves the release. Local changes and this report are ready for review, but production smoke tests still need a configured staging/production session and authorized deployment.
