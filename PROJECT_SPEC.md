# Core Webber Property Portal — Project Specification

## 1. Purpose
Build a property marketplace and home-improvement platform for Core Webber. Visitors can browse properties for sale or rent and explore selling, renovation and construction services.

## 2. Public website
- Property search homepage with sale/rent tabs.
- Search by suburb/city, property type, price range, bedrooms and features.
- Property cards and detail pages with approved photos, prices, location and features.
- Contact links for property and service enquiries.
- Renovations, construction, plumbing, painting, electrical services and building plans.
- Responsive desktop/mobile design, accessible navigation and search controls.
- Search-friendly titles, descriptions, sitemap and structured property data.

Use original Core Webber branding, copy, layouts and imagery.

## 3. Accounts and backend
The previous Supabase connection and authentication system has been removed. Client and agent account pages are inactive until a replacement backend is chosen and implemented.

Do not collect passwords or personal account data through static HTML. Do not add credentials or database secrets to browser code or source control.

## 4. Future backend requirements
If accounts are reintroduced, the replacement must support secure authentication, role-based access, protected client records, moderated property listings, enquiry management, backups and server-side validation.

## 5. Security and privacy
- Use HTTPS in production.
- Never store raw passwords.
- Protect personal information and private documents.
- Apply POPIA, consent and retention requirements before collecting customer data.
- Keep privileged credentials server-side only.

## 6. Development priorities
1. Finalise brand identity, domain, contact information and service coverage.
2. Maintain public property browsing and responsive layouts.
3. Choose a replacement backend only when approved by the owner.
4. Implement and test secure authentication and enquiry workflows.
5. Build trusted listing management and moderation.
6. Complete privacy, accessibility, performance, SEO and backup testing.
