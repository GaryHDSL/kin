-- One-time administrator bootstrap lock for Cloudflare D1.
-- The first statement in the bootstrap D1 batch inserts this row only when
-- no administrator exists. D1 batch transactions make the lock and account
-- creation atomic.
CREATE TABLE IF NOT EXISTS admin_bootstrap (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
