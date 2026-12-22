-- Two-way KIN opportunity marketplace. Existing records and tables are preserved.
BEGIN;
CREATE TABLE IF NOT EXISTS marketplace_profiles (
  user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  company_name TEXT NOT NULL DEFAULT '',
  contact_person TEXT NOT NULL DEFAULT '',
  phone TEXT NOT NULL DEFAULT '',
  industry TEXT NOT NULL DEFAULT '',
  services TEXT NOT NULL DEFAULT '',
  location TEXT NOT NULL DEFAULT '',
  service_areas TEXT NOT NULL DEFAULT '',
  target_customers TEXT NOT NULL DEFAULT '',
  bio TEXT NOT NULL DEFAULT '',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS marketplace_opportunities (
  id TEXT PRIMARY KEY,
  posted_by TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  industry TEXT NOT NULL DEFAULT 'General',
  category TEXT NOT NULL DEFAULT '',
  description TEXT NOT NULL,
  skills TEXT NOT NULL DEFAULT '',
  location TEXT NOT NULL DEFAULT '',
  contract_type TEXT NOT NULL DEFAULT 'Contract',
  budget TEXT NOT NULL DEFAULT '',
  application_deadline DATE,
  status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','approved','rejected','closed')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_marketplace_opportunities_status ON marketplace_opportunities(status,created_at DESC);
CREATE INDEX IF NOT EXISTS idx_marketplace_opportunities_owner ON marketplace_opportunities(posted_by,created_at DESC);
CREATE TABLE IF NOT EXISTS opportunity_applications (
  id TEXT PRIMARY KEY,
  opportunity_id TEXT NOT NULL REFERENCES marketplace_opportunities(id) ON DELETE CASCADE,
  applicant_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  message TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'submitted' CHECK(status IN ('submitted','reviewing','shortlisted','rejected','accepted','withdrawn')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(opportunity_id,applicant_id)
);
CREATE INDEX IF NOT EXISTS idx_opportunity_applications_applicant ON opportunity_applications(applicant_id,created_at DESC);
CREATE TABLE IF NOT EXISTS lead_requests (
  id TEXT PRIMARY KEY,
  requested_by TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  company_name TEXT NOT NULL,
  contact_person TEXT NOT NULL,
  email TEXT NOT NULL,
  phone TEXT NOT NULL DEFAULT '',
  industry TEXT NOT NULL,
  services TEXT NOT NULL,
  location TEXT NOT NULL,
  service_areas TEXT NOT NULL DEFAULT '',
  target_customers TEXT NOT NULL,
  opportunity_types TEXT NOT NULL DEFAULT '',
  description TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','approved','rejected','closed')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_lead_requests_owner ON lead_requests(requested_by,created_at DESC);
CREATE TABLE IF NOT EXISTS company_leads (
  id TEXT PRIMARY KEY,
  lead_request_id TEXT NOT NULL REFERENCES lead_requests(id) ON DELETE CASCADE,
  subject TEXT NOT NULL,
  details TEXT NOT NULL DEFAULT '',
  contact_name TEXT NOT NULL DEFAULT '',
  contact_email TEXT NOT NULL DEFAULT '',
  contact_phone TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'New' CHECK(status IN ('New','Contacted','In Discussion','Won','Lost')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_company_leads_request ON company_leads(lead_request_id,status,created_at DESC);
CREATE TABLE IF NOT EXISTS marketplace_reports (
  id TEXT PRIMARY KEY,
  opportunity_id TEXT NOT NULL REFERENCES marketplace_opportunities(id) ON DELETE CASCADE,
  reported_by TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  reason TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'new' CHECK(status IN ('new','reviewed','actioned')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  reviewed_by TEXT REFERENCES users(id) ON DELETE SET NULL,
  reviewed_at TIMESTAMPTZ,
  UNIQUE(opportunity_id,reported_by)
);
COMMIT;
