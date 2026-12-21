-- Database-driven website content foundation. Safe to run repeatedly; preserves existing records.
BEGIN;

ALTER TABLE content_pages
  ADD COLUMN IF NOT EXISTS template TEXT NOT NULL DEFAULT 'default',
  ADD COLUMN IF NOT EXISTS is_homepage BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS published_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS created_by TEXT REFERENCES users(id) ON DELETE SET NULL;

CREATE TABLE IF NOT EXISTS content_page_revisions (
  id TEXT PRIMARY KEY,
  page_id TEXT NOT NULL REFERENCES content_pages(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  body TEXT NOT NULL DEFAULT '',
  header_html TEXT NOT NULL DEFAULT '',
  footer_html TEXT NOT NULL DEFAULT '',
  seo_title TEXT NOT NULL DEFAULT '',
  seo_description TEXT NOT NULL DEFAULT '',
  changed_by TEXT REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_content_page_revisions_page ON content_page_revisions(page_id, created_at DESC);

CREATE TABLE IF NOT EXISTS site_navigation (
  id TEXT PRIMARY KEY,
  menu_key TEXT NOT NULL DEFAULT 'main',
  label TEXT NOT NULL,
  url TEXT NOT NULL,
  target TEXT NOT NULL DEFAULT '_self',
  parent_id TEXT REFERENCES site_navigation(id) ON DELETE SET NULL,
  sort_order INTEGER NOT NULL DEFAULT 0,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_site_navigation_menu ON site_navigation(menu_key, is_active, sort_order);

INSERT INTO site_navigation(id,menu_key,label,url,target,sort_order,is_active) VALUES
  ('kin-nav-home','main','HOME','index.html','_self',10,TRUE),
  ('kin-nav-buy','main','BUY','properties-sale.html','_self',20,TRUE),
  ('kin-nav-rent','main','RENT','properties-rent.html','_self',30,TRUE),
  ('kin-nav-sell','main','SELL','sell.html','_self',40,TRUE),
  ('kin-nav-renovate','main','RENOVATE','renovations.html','_self',50,TRUE),
  ('kin-nav-build','main','BUILD','construction.html','_self',60,TRUE),
  ('kin-nav-modern-homes','main','MODERN HOMES','modern-homes.html','_self',70,TRUE)
ON CONFLICT(id) DO NOTHING;

ALTER TABLE media_assets
  ADD COLUMN IF NOT EXISTS mime_type TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS file_size INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS storage_provider TEXT NOT NULL DEFAULT 'url',
  ADD COLUMN IF NOT EXISTS storage_key TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS file_data BYTEA,
  ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT now();

ALTER TABLE system_settings
  ADD COLUMN IF NOT EXISTS setting_group TEXT NOT NULL DEFAULT 'general',
  ADD COLUMN IF NOT EXISTS description TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS is_public BOOLEAN NOT NULL DEFAULT FALSE;

CREATE TABLE IF NOT EXISTS property_images (
  id TEXT PRIMARY KEY,
  property_id TEXT NOT NULL REFERENCES properties(id) ON DELETE CASCADE,
  media_asset_id TEXT REFERENCES media_assets(id) ON DELETE SET NULL,
  image_url TEXT NOT NULL DEFAULT '',
  alt_text TEXT NOT NULL DEFAULT '',
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_property_images_property ON property_images(property_id, sort_order);

COMMIT;
