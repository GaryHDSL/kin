-- Reusable links between existing private document storage and dashboard records.
-- File bytes stay in documents; this table stores only ownership and record references.
BEGIN;

CREATE TABLE IF NOT EXISTS document_links (
  id TEXT PRIMARY KEY,
  document_id TEXT NOT NULL REFERENCES documents(id) ON DELETE CASCADE,
  entity_type TEXT NOT NULL,
  entity_id TEXT NOT NULL,
  created_by TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(document_id, entity_type, entity_id)
);
CREATE INDEX IF NOT EXISTS idx_document_links_entity ON document_links(entity_type, entity_id, created_at);

COMMIT;
