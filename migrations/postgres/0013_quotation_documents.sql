-- Extend existing quotation records with immutable document details and delivery metadata.
BEGIN;
ALTER TABLE quotations ADD COLUMN IF NOT EXISTS project_name TEXT NOT NULL DEFAULT '';
ALTER TABLE quotations ADD COLUMN IF NOT EXISTS project_description TEXT NOT NULL DEFAULT '';
ALTER TABLE quotations ADD COLUMN IF NOT EXISTS project_location TEXT NOT NULL DEFAULT '';
ALTER TABLE quotations ADD COLUMN IF NOT EXISTS client_name TEXT NOT NULL DEFAULT '';
ALTER TABLE quotations ADD COLUMN IF NOT EXISTS client_email TEXT NOT NULL DEFAULT '';
ALTER TABLE quotations ADD COLUMN IF NOT EXISTS client_phone TEXT NOT NULL DEFAULT '';
ALTER TABLE quotations ADD COLUMN IF NOT EXISTS engineer_name TEXT NOT NULL DEFAULT '';
ALTER TABLE quotations ADD COLUMN IF NOT EXISTS engineer_company TEXT NOT NULL DEFAULT '';
ALTER TABLE quotations ADD COLUMN IF NOT EXISTS engineer_email TEXT NOT NULL DEFAULT '';
ALTER TABLE quotations ADD COLUMN IF NOT EXISTS engineer_phone TEXT NOT NULL DEFAULT '';
ALTER TABLE quotations ADD COLUMN IF NOT EXISTS vat_registered BOOLEAN;
ALTER TABLE quotations ADD COLUMN IF NOT EXISTS vat_number TEXT NOT NULL DEFAULT '';
ALTER TABLE quotations ADD COLUMN IF NOT EXISTS vat_rate NUMERIC(5,2) NOT NULL DEFAULT 0;
ALTER TABLE quotations ADD COLUMN IF NOT EXISTS terms TEXT NOT NULL DEFAULT '';
ALTER TABLE quotations ADD COLUMN IF NOT EXISTS delivery_status TEXT NOT NULL DEFAULT 'not_sent';
ALTER TABLE quotations ADD COLUMN IF NOT EXISTS sent_at TIMESTAMPTZ;
ALTER TABLE quotations ADD COLUMN IF NOT EXISTS duplicated_from TEXT REFERENCES quotations(id) ON DELETE SET NULL;
-- Drafts may be saved before the engineer has resolved a registered client account.
ALTER TABLE quotations ALTER COLUMN user_id DROP NOT NULL;

UPDATE quotations SET status='declined' WHERE status='rejected';
ALTER TABLE quotations DROP CONSTRAINT IF EXISTS quotations_status_check;
ALTER TABLE quotations ADD CONSTRAINT quotations_status_check
  CHECK(status IN ('draft','sent','accepted','declined','expired'));
ALTER TABLE quotations DROP CONSTRAINT IF EXISTS quotations_vat_rate_check;
ALTER TABLE quotations ADD CONSTRAINT quotations_vat_rate_check
  CHECK(vat_rate >= 0 AND vat_rate <= 100 AND (vat_registered IS TRUE OR vat_rate = 0));
ALTER TABLE quotations DROP CONSTRAINT IF EXISTS quotations_delivery_status_check;
ALTER TABLE quotations ADD CONSTRAINT quotations_delivery_status_check
  CHECK(delivery_status IN ('not_sent','dashboard_sent','email_sent','email_failed'));

CREATE INDEX IF NOT EXISTS idx_quotations_engineer_status ON quotations(created_by,status,updated_at DESC);
CREATE INDEX IF NOT EXISTS idx_quotations_client_status ON quotations(user_id,status,updated_at DESC);
COMMIT;
