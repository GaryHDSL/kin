-- PostgreSQL (PlanetScale Postgres) port of ../0001_initial.sql
BEGIN;

CREATE TABLE IF NOT EXISTS users (
  id            TEXT PRIMARY KEY,
  full_name     TEXT NOT NULL,
  email         TEXT NOT NULL,
  phone         TEXT NOT NULL DEFAULT '',
  password_hash TEXT NOT NULL,
  role          TEXT NOT NULL DEFAULT 'client' CHECK (role IN ('client','agent','admin')),
  status        TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active','pending','disabled')),
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);
-- case-insensitive unique email (replaces SQLite COLLATE NOCASE)
CREATE UNIQUE INDEX IF NOT EXISTS idx_users_email_lower ON users (lower(email));

CREATE TABLE IF NOT EXISTS sessions (
  id         TEXT PRIMARY KEY,
  user_id    TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token_hash TEXT NOT NULL UNIQUE,
  csrf_token TEXT NOT NULL,
  expires_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_sessions_user ON sessions (user_id);

CREATE TABLE IF NOT EXISTS properties (
  id            TEXT PRIMARY KEY,
  owner_id      TEXT REFERENCES users(id) ON DELETE SET NULL,
  title         TEXT NOT NULL,
  description   TEXT NOT NULL DEFAULT '',
  listing_type  TEXT NOT NULL CHECK (listing_type IN ('sale','rent')),
  property_type TEXT NOT NULL DEFAULT 'house',
  price         NUMERIC(14,2),
  currency      TEXT NOT NULL DEFAULT 'ZAR',
  suburb        TEXT NOT NULL DEFAULT '',
  city          TEXT NOT NULL DEFAULT '',
  bedrooms      INTEGER NOT NULL DEFAULT 0,
  bathrooms     NUMERIC(4,1) NOT NULL DEFAULT 0,
  image_url     TEXT NOT NULL DEFAULT '',
  status        TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','pending','published','sold','rented','archived')),
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE properties ADD COLUMN IF NOT EXISTS address TEXT NOT NULL DEFAULT '';\nALTER TABLE properties ADD COLUMN IF NOT EXISTS features TEXT NOT NULL DEFAULT '';\nALTER TABLE properties ADD COLUMN IF NOT EXISTS image_urls TEXT NOT NULL DEFAULT '';\nCREATE INDEX IF NOT EXISTS idx_properties_public ON properties (status, listing_type);

CREATE TABLE IF NOT EXISTS enquiries (
  id          TEXT PRIMARY KEY,
  user_id     TEXT REFERENCES users(id) ON DELETE SET NULL,
  property_id TEXT REFERENCES properties(id) ON DELETE SET NULL,
  full_name   TEXT NOT NULL,
  email       TEXT NOT NULL,
  phone       TEXT NOT NULL DEFAULT '',
  subject     TEXT NOT NULL,
  message     TEXT NOT NULL,
  status      TEXT NOT NULL DEFAULT 'new' CHECK (status IN ('new','reviewing','responded','closed')),
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_enquiries_status ON enquiries (status);

CREATE TABLE IF NOT EXISTS agent_applications (
  id                 TEXT PRIMARY KEY,
  user_id            TEXT NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
  agency_name        TEXT NOT NULL DEFAULT '',
  application_status TEXT NOT NULL DEFAULT 'pending' CHECK (application_status IN ('pending','approved','rejected')),
  created_at         TIMESTAMPTZ NOT NULL DEFAULT now()
);

COMMIT;
