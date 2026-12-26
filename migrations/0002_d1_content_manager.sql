-- Cloudflare D1 CMS tables. Safe, additive migration; existing account and property data is untouched.
CREATE TABLE IF NOT EXISTS content_pages (
 id TEXT PRIMARY KEY, slug TEXT NOT NULL UNIQUE, title TEXT NOT NULL, page_type TEXT NOT NULL DEFAULT 'standard',
 header_html TEXT NOT NULL DEFAULT '', body TEXT NOT NULL DEFAULT '', footer_html TEXT NOT NULL DEFAULT '',
 hero_image_url TEXT NOT NULL DEFAULT '', seo_title TEXT NOT NULL DEFAULT '', seo_description TEXT NOT NULL DEFAULT '',
 status TEXT NOT NULL DEFAULT 'draft' CHECK(status IN ('draft','published','archived')), sort_order INTEGER NOT NULL DEFAULT 0,
 template TEXT NOT NULL DEFAULT 'default', is_homepage INTEGER NOT NULL DEFAULT 0, published_at TEXT,
 created_by TEXT REFERENCES users(id) ON DELETE SET NULL, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_content_pages_status_order ON content_pages(status,sort_order);
CREATE TABLE IF NOT EXISTS site_navigation (
 id TEXT PRIMARY KEY, menu_key TEXT NOT NULL DEFAULT 'main', label TEXT NOT NULL, url TEXT NOT NULL,
 target TEXT NOT NULL DEFAULT '_self', parent_id TEXT REFERENCES site_navigation(id) ON DELETE SET NULL,
 sort_order INTEGER NOT NULL DEFAULT 0, is_active INTEGER NOT NULL DEFAULT 1,
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_site_navigation_menu ON site_navigation(menu_key,is_active,sort_order);
INSERT OR IGNORE INTO site_navigation(id,menu_key,label,url,target,sort_order,is_active) VALUES
('kin-nav-home','main','HOME','index.html','_self',10,1),
('kin-nav-buy','main','BUY','properties-sale.html','_self',20,1),
('kin-nav-rent','main','RENT','properties-rent.html','_self',30,1),
('kin-nav-sell','main','SELL','sell.html','_self',40,1),
('kin-nav-renovate','main','RENOVATE','renovations.html','_self',50,1),
('kin-nav-build','main','BUILD','construction.html','_self',60,1),
('kin-nav-modern-homes','main','MODERN HOMES','modern-homes.html','_self',70,1);
CREATE TABLE IF NOT EXISTS media_assets (
 id TEXT PRIMARY KEY, title TEXT NOT NULL, media_url TEXT NOT NULL, alt_text TEXT NOT NULL DEFAULT '',
 media_type TEXT NOT NULL DEFAULT 'image', page_slug TEXT NOT NULL DEFAULT '', sort_order INTEGER NOT NULL DEFAULT 0,
 mime_type TEXT NOT NULL DEFAULT '', storage_provider TEXT NOT NULL DEFAULT 'url', storage_key TEXT NOT NULL DEFAULT '',
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS services (
 id TEXT PRIMARY KEY, category TEXT NOT NULL DEFAULT '', title TEXT NOT NULL, description TEXT NOT NULL DEFAULT '',
 image_url TEXT NOT NULL DEFAULT '', price_from REAL, currency TEXT NOT NULL DEFAULT 'ZAR',
 status TEXT NOT NULL DEFAULT 'draft', sort_order INTEGER NOT NULL DEFAULT 0,
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS products (
 id TEXT PRIMARY KEY, category TEXT NOT NULL DEFAULT '', sku TEXT NOT NULL DEFAULT '', title TEXT NOT NULL,
 description TEXT NOT NULL DEFAULT '', image_url TEXT NOT NULL DEFAULT '', price REAL, currency TEXT NOT NULL DEFAULT 'ZAR',
 stock_quantity INTEGER NOT NULL DEFAULT 0, status TEXT NOT NULL DEFAULT 'draft',
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_services_status_order ON services(status,sort_order);
CREATE INDEX IF NOT EXISTS idx_products_status ON products(status);
