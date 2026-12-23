# KIN technical audit and verification

Audit date: 2026-12-23  
Repository: `GaryHDSL/kin`  
Branch: `main`
Production deployment: not performed (separate approval required)

## Scope and result

Integrated the latest fetched `origin/main` with the local KIN commits and preserved the existing quotation/VAT work. Completed source-level repairs for the shared navigation, farming submenu, public listing display, property enquiries, agent enquiry follow-ups, appointments, and admin management. Existing remote additions for authenticated dashboards, property approval, engineering job reports, invoice details, and secure image handling were retained.

The local checkout has no configured database connection or production OAuth credentials. As a result, database migrations and writes, authenticated production journeys, Google OAuth, live image rendering, and production API/browser-console checks could not be exercised here. No production records or configuration were changed.

## Findings and disposition

| Severity | Area | Finding | Disposition / evidence |
|---|---|---|---|
| High | Agent CRM and viewings | No appointment model or agent-owned enquiry workflow existed locally. | Added migration `0018_agent_viewings.sql`, agent enquiry and appointment endpoints, agent dashboard controls, and admin appointment management. APIs require active agent or admin roles and scope agent updates to their own assignments. Automated unit tests do not connect to PostgreSQL; migration execution remains unverified. |
| High | Property listings | Sale/rental pages contained illustrative cards rather than records from the properties table. | Added listing and detail page fetches against `/api/properties`; the API now supports published listing ID lookup. Listings link to their own details and enquiries include the property ID. Database-backed browser behavior remains unverified without a DB. |
| High | Property forms and uploads | Client rental enquiries supported reference images, while property listing submissions and approval needed full journey verification. | Retained existing listing submission, private document upload, attachment linking and admin approval paths. Existing upload tests verify ownership, image type/size checks, and record linking. No end-to-end live database submission was possible. |
| High | Admin enquiry management | Enquiries needed assignment, status and follow-up management. | Admin API validates active agent assignment, records status/assignment/follow-up, and audits changes. Agent follow-up API updates only assigned enquiries. |
| High | Admin dashboard access | Administrative data/actions must remain private. | Admin workspace and admin appointment/enquiry endpoints check the authenticated admin role. Agent API operations check active agent status and record ownership. Role behavior is source-reviewed; production session checks remain unverified. |
| Medium | Shared navigation | Pages using different header markup risked inconsistent account controls and duplicated navigation. | Retained the shared site chrome and authenticated header behavior from the fetched branch; added Farming submenu links for poultry, livestock, fishing dams and agricultural machinery. Browser/mobile visual inspection was unavailable. |
| Medium | Quotations and VAT | Existing quotation changes required a valid SA VAT number before VAT could be charged. | Preserved and completed the VAT number form/API/migration validation. Quotation workflow tests now cover valid and invalid VAT cases. |
| Medium | Google sign-in | OAuth depends on environment-provided client credentials and callback configuration. | Checked source for `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` and redirect URI handling. Values were not printed or available for verification; sign-in remains untested. |
| Medium | Farming pages and images | Farming pages need valid navigation and visible imagery across devices. | Farming submenu links were retained/added. Static image reachability and mobile browser rendering were not verified because browser access was unavailable. |
| High | Production database and API | Application persistence depends on PostgreSQL and migrations. | No local DB connection was configured. Existing records were not accessed or modified, and migrations `0014`–`0018` were not run. |

## Files changed

- Navigation and dashboard pages/scripts: `index.html`, `admin.html`, `agent-dashboard.html`, `engineer-dashboard.html`, `js/site-chrome.js`, `js/auth-nav.js`, `js/admin-workspace.js`, `js/agent-dashboard.js`, `js/engineer-dashboard.js`.
- APIs: admin workspace, enquiries and appointments; agent enquiries, appointments and engineer clients; property enquiries, properties, enquiry image access, finance invoices and engineer jobs.
- Database migrations: `0014_farming_navigation.sql` through `0018_agent_viewings.sql`.
- Property pages: sale, rent and detail pages, plus `js/property-listings.js` and `js/property-detail.js`.
- Tests: admin enquiry expectations and dashboard upload mapping.
- Repository support files from the fetched branch: `robots.txt`, `sitemap.xml`, `server.js`.

## Verification

- `node --test`: 27 passed, 0 failed.
- `node --check` for every repository JavaScript file outside `node_modules`: passed.
- `git diff --check`: passed.
- Google OAuth configuration values/callback: not verified (credentials unavailable).
- Database migration execution, actual enquiry/listing writes, dashboard/API journeys, and production records: not verified (no database connection).
- Live site browser rendering, mobile behavior, console errors and remote images: not verified (browser access unavailable).

## Outstanding risks

1. Apply migrations in a configured test database and run end-to-end submission, assignment, viewing, approval and upload journeys before production release.
2. Verify OAuth credentials and callback URL in the provider and deployment environment without exposing secret values.
3. Inspect live desktop/mobile navigation, farming images and production API behavior after a separately approved deployment.

## Deployment

No deployment to Railway, Cloudflare or the live website was performed.
