-- KIN Cloudflare D1 compatibility additions. Safe for existing tables.
ALTER TABLE testimonials ADD COLUMN project_title TEXT NOT NULL DEFAULT '';
ALTER TABLE testimonials ADD COLUMN project_url TEXT;
CREATE INDEX IF NOT EXISTS sessions_token_hash_idx ON sessions(token_hash);
CREATE INDEX IF NOT EXISTS sessions_expiry_idx ON sessions(expires_at);
CREATE INDEX IF NOT EXISTS properties_public_idx ON properties(status, listing_type, created_at);
CREATE INDEX IF NOT EXISTS properties_agent_idx ON properties(agent_id, created_at);
CREATE INDEX IF NOT EXISTS enquiries_client_idx ON enquiries(client_id, created_at);
