// Node server: serves the static site and runs functions/api/* against PlanetScale Postgres.
import http from 'node:http';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createDb, migrate } from './db.js';

const root = path.dirname(fileURLToPath(import.meta.url));
const port = Number(process.env.PORT || 8080);
const runtimeDatabaseUrl = process.env.DATABASE_URL || '';
const migrationDatabaseUrl = process.env.DATABASE_ADMIN_URL || process.env.MIGRATION_DATABASE_URL || runtimeDatabaseUrl;
const DB = runtimeDatabaseUrl ? createDb(runtimeDatabaseUrl) : null;

if (!DB) {
  console.error('DATABASE_URL is not set: account features will return 503.');
} else {
  // Migrations need a PostgreSQL role with schema DDL privileges. Keep that
  // elevated connection separate from the least-privilege runtime connection.
  const migrationDB = migrationDatabaseUrl === runtimeDatabaseUrl
    ? DB
    : createDb(migrationDatabaseUrl);
  try {
    // First repair columns on any existing partial tables, then create missing tables.
    // The repair migration uses ALTER TABLE IF EXISTS, so a brand-new database is safe.
    await migrationDB.pool.query(await fs.readFile(path.join(root, 'migrations/postgres/0006_schema_repair.sql'), 'utf8'));
    await migrate(migrationDB, path.join(root, 'migrations/postgres/0001_initial.sql'));
    await migrate(migrationDB, path.join(root, 'migrations/postgres/0002_platform_expansion.sql'));
    await migrate(migrationDB, path.join(root, 'migrations/postgres/0003_private_documents.sql'));
    await migrate(migrationDB, path.join(root, 'migrations/postgres/0004_google_oauth.sql'));
    await migrate(migrationDB, path.join(root, 'migrations/postgres/0005_global_page_chrome.sql'));
    await migrate(migrationDB, path.join(root, 'migrations/postgres/0007_password_reset_tokens.sql'));
    await migrate(migrationDB, path.join(root, 'migrations/postgres/0008_database_cms_foundation.sql'));
    await migrate(migrationDB, path.join(root, 'migrations/postgres/0009_file_attachments.sql'));
    await migrate(migrationDB, path.join(root, 'migrations/postgres/0010_finance_workflow.sql'));
    await migrate(migrationDB, path.join(root, 'migrations/postgres/0011_engineer_verification.sql'));
    await migrate(migrationDB, path.join(root, 'migrations/postgres/0012_leads_jobs_marketplace.sql'));
    await migrate(migrationDB, path.join(root, 'migrations/postgres/0013_quotation_documents.sql'));
    await migrate(migrationDB, path.join(root, 'migrations/postgres/0014_farming_navigation.sql'));
    await migrate(migrationDB, path.join(root, 'migrations/postgres/0015_invoice_document_details.sql'));
    await migrate(migrationDB, path.join(root, 'migrations/postgres/0016_engineering_job_reporting.sql'));
    await migrate(migrationDB, path.join(root, 'migrations/postgres/0017_enquiry_images.sql'));
    await migrate(migrationDB, path.join(root, 'migrations/postgres/0018_agent_viewings.sql'));
    await migrate(migrationDB, path.join(root, 'migrations/postgres/0019_direct_messages.sql'));
    await migrate(migrationDB, path.join(root, 'migrations/postgres/0020_engineer_account_role.sql'));
    // Run once more to fill columns on tables created by the base migrations.
    await migrate(migrationDB, path.join(root, 'migrations/postgres/0006_schema_repair.sql'));

    // The application uses DATABASE_URL at runtime. If migrations ran with a
    // separate admin role, explicitly grant the runtime role access to the
    // migrated tables and future tables so registration and sign-in can write.
    // PlanetScale connection usernames include a branch suffix (role.branch-id),
    // but GRANT statements must target the SQL role name without that suffix.
    const runtimeUsername = decodeURIComponent(new URL(runtimeDatabaseUrl).username);
    const runtimeRole = runtimeUsername.split('.')[0];
    if (!runtimeRole) throw new Error('Could not determine the PlanetScale runtime database role.');
    const quotedRuntimeRole = '"' + runtimeRole.replace(/"/g, '""') + '"';
    await migrationDB.pool.query('GRANT USAGE ON SCHEMA public TO ' + quotedRuntimeRole);
    await migrationDB.pool.query('GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO ' + quotedRuntimeRole);
    await migrationDB.pool.query('GRANT USAGE, SELECT, UPDATE ON ALL SEQUENCES IN SCHEMA public TO ' + quotedRuntimeRole);
    await migrationDB.pool.query('ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO ' + quotedRuntimeRole);
    await migrationDB.pool.query('ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT USAGE, SELECT, UPDATE ON SEQUENCES TO ' + quotedRuntimeRole);
    console.log('KIN database migrations completed, schema verified, and runtime permissions granted.');
  } catch (e) {
    // Keep serving the site: exiting here turns a database permission problem into a full outage (502).
    // Pages load; account features may error until MIGRATION_DATABASE_URL / DATABASE_ADMIN_URL (or the role's privileges) is fixed.
    console.error('Required KIN database migrations failed. Check MIGRATION_DATABASE_URL / DATABASE_ADMIN_URL permissions:', e?.message || e);
  }
  if (migrationDB !== DB) await migrationDB.pool.end().catch(() => {});

  // Import existing public page content once. This uses the runtime connection,
  // not the elevated migration connection.
  try {
    const privatePages = new Set(['admin','admin-setup','engineer-dashboard','client-dashboard','agent-dashboard','client-login','client-register','agent-register','reset-password','update-password']);
    for (const entry of await fs.readdir(root, { withFileTypes: true })) {
      if (!entry.isFile() || !entry.name.endsWith('.html')) continue;
      const slug = entry.name === 'index.html' ? 'home' : entry.name.slice(0, -5);
      if (privatePages.has(slug)) continue;
      const html = await fs.readFile(path.join(root, entry.name), 'utf8');
      const title = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1]?.replace(/<[^>]+>/g, '').trim() || slug;
      const body = html.match(/<main\b[^>]*>([\s\S]*?)<\/main>/i)?.[1] || '';
      const header = html.match(/<header\b[^>]*>[\s\S]*?<\/header>/i)?.[0] || '';
      const footer = html.match(/<footer\b[^>]*>[\s\S]*?<\/footer>/i)?.[0] || '';
      if (!body.trim()) continue;
      await DB.pool.query(
        "INSERT INTO content_pages(id,slug,title,page_type,body,header_html,footer_html,status) VALUES($1,$2,$3,'website',$4,$5,$6,'published') ON CONFLICT(slug) DO NOTHING",
        [crypto.randomUUID(), slug, title, body, header, footer]
      );
    }
    console.log('PLACE 2 FIND PROPERTIES website pages imported into the CMS.');

    // Keep the database-rendered header in step with the new Farming menu.
    // The static HTML is not enough because published CMS rows override it.
    const farmingMenu = '<details class="farm-nav"><summary>FARMING</summary><div class="farm-dropdown"><a href="chicken-nesting-houses.html">Chicken nesting houses</a><a href="livestock-farming.html">Livestock farming</a><a href="fishing-dams.html">Fishing dams &amp; fish farming</a><a href="agricultural-machinery.html">Agricultural machinery</a></div></details>';
    const savedHeaders = await DB.pool.query("SELECT id,header_html FROM content_pages WHERE status='published' AND COALESCE(header_html,'') <> '' AND header_html NOT LIKE '%farm-nav%'");
    let farmingHeadersUpdated = 0;
    for (const page of savedHeaders.rows) {
      const updatedHeader = page.header_html.replace(
        /<a\b(?=[^>]*href=["'][^"']*modern-homes\.html(?:[?#][^"']*)?["'])[^>]*>[\s\S]*?<\/a>/i,
        link => link + farmingMenu
      );
      if (updatedHeader !== page.header_html) {
        await DB.pool.query('UPDATE content_pages SET header_html=$1,updated_at=now() WHERE id=$2', [updatedHeader, page.id]);
        farmingHeadersUpdated++;
      }
    }
    console.log('Farming menu synchronized to ' + farmingHeadersUpdated + ' published CMS page headers.');
  } catch (e) {
    console.error('Website page import or Farming navigation sync failed:', e?.message || e);
  }
}
const types = { '.html':'text/html; charset=utf-8', '.css':'text/css; charset=utf-8', '.js':'text/javascript; charset=utf-8',
  '.json':'application/json', '.svg':'image/svg+xml', '.png':'image/png', '.jpg':'image/jpeg', '.jpeg':'image/jpeg',
  '.webp':'image/webp', '.gif':'image/gif', '.ico':'image/x-icon', '.txt':'text/plain; charset=utf-8',
  '.xml':'application/xml', '.woff2':'font/woff2', '.woff':'font/woff', '.mp4':'video/mp4' };
const blocked = /^\/(functions|migrations|node_modules|\.git)(\/|$)|^\/(server|db)\.js$|^\/package(-lock)?\.json$/;
const routes = new Map();
async function loadRoute(p) {
  if (!routes.has(p)) {
    let mod = null;
    for (const f of [`functions${p}.js`, `functions${p}/index.js`]) {
      try { await fs.access(path.join(root, f)); mod = await import(path.join(root, f)); break; } catch {}
    }
    routes.set(p, mod);
  }
  return routes.get(p);
}
async function handleApi(req, res, url) {
  const mod = await loadRoute(url.pathname.replace(/\/+$/, ''));
  const handler = mod?.[`onRequest${req.method[0] + req.method.slice(1).toLowerCase()}`];
  if (!handler) {
    res.writeHead(mod ? 405 : 404, { 'content-type': 'application/json' });
    return res.end(JSON.stringify({ error: mod ? 'Method not allowed.' : 'Not found.' }));
  }
  const chunks = []; let bodySize = 0;
  for await (const chunk of req) {
    bodySize += chunk.length;
    if (bodySize > 8 * 1024 * 1024) {
      res.writeHead(413, { 'content-type': 'application/json' });
      return res.end(JSON.stringify({ error: 'Request body is too large. Document uploads are limited to 5 MB.' }));
    }
    chunks.push(chunk);
  }
  const request = new Request(url, { method: req.method, headers: req.headers,
    body: ['GET', 'HEAD'].includes(req.method) ? undefined : Buffer.concat(chunks) });
  let response;
  try {
    response = await handler({ request, env: { DB } });
  } catch (error) {
    console.error('KIN API handler failed:', url.pathname, error?.code || error?.message || 'unknown server error');
    response = new Response(JSON.stringify({ error: 'The request could not be completed. Please try again.' }), {
      status: 500,
      headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' }
    });
  }
  const headers = [];
  for (const [k, v] of response.headers) if (k !== 'set-cookie') headers.push([k, v]);
  for (const cookie of response.headers.getSetCookie()) headers.push(['set-cookie', cookie]);
  res.writeHead(response.status, headers.flat());
  res.end(Buffer.from(await response.arrayBuffer()));
}
async function handleStatic(req, res, url) {
  let p = decodeURIComponent(url.pathname);

  // Keep one permanent public URL per page. Existing .html URLs remain the
  // canonical addresses; clean URLs and /index.html permanently redirect.
  if (p === '/index.html') {
    res.writeHead(301, { location: '/' });
    return res.end();
  }
  if (p !== '/' && p.endsWith('/')) {
    const candidate = path.join(root, p.slice(1, -1) + '.html');
    try {
      await fs.access(candidate);
      res.writeHead(301, { location: p.slice(0, -1) + '.html' + url.search });
      return res.end();
    } catch {}
  }
  if (!path.extname(p) && p !== '/') {
    const candidate = path.join(root, p.slice(1) + '.html');
    try {
      await fs.access(candidate);
      res.writeHead(301, { location: p + '.html' + url.search });
      return res.end();
    } catch {}
  }
  if (p.endsWith('/')) p += 'index.html';
  const file = path.join(root, p);
  if (!file.startsWith(root + path.sep) || blocked.test(p) || p.split('/').some(s => s.startsWith('.'))) return notFound(res);
  const type = types[path.extname(file).toLowerCase()];
  if (!type) return notFound(res);
  try {
    let data = await fs.readFile(file);
    if (DB && path.extname(file).toLowerCase() === '.html') try {
      const slug = path.basename(file, '.html') === 'index' ? 'home' : path.basename(file, '.html');
      const page = await DB.pool.query("SELECT title,seo_title,seo_description,body,header_html,footer_html FROM content_pages WHERE slug=$1 AND status='published' LIMIT 1", [slug]);
      if (page.rows[0]?.body) {
        let html = data.toString('utf8');
        html = html.replace(/<title[^>]*>[\s\S]*?<\/title>/i, () => '<title>' + (page.rows[0].seo_title || page.rows[0].title) + '</title>');
        if (page.rows[0].seo_description) {
          const meta = '<meta name="description" content="' + String(page.rows[0].seo_description).replace(/[&"<>]/g, '') + '">';
          if (/<meta\s+name=["']description["']/i.test(html)) html = html.replace(/<meta\s+name=["']description["'][^>]*>/i, meta);
          else html = html.replace(/<\/head>/i, meta + '</head>');
        }
        html = html.replace(/<main\b([^>]*)>[\s\S]*?<\/main>/i, (_match, attrs) => '<main' + attrs + '>' + page.rows[0].body + '</main>');
        if (page.rows[0].header_html) html = html.replace(/<header\b[^>]*>[\s\S]*?<\/header>/i, () => page.rows[0].header_html);
        if (page.rows[0].footer_html) html = html.replace(/<footer\b[^>]*>[\s\S]*?<\/footer>/i, () => page.rows[0].footer_html);
        if (slug === 'agricultural-machinery') {
          const [serviceRows, productRows] = await Promise.all([
            DB.pool.query("SELECT title,description,image_url,price_from,currency FROM services WHERE status='active' AND (category ILIKE '%farm%' OR category ILIKE '%agri%' OR category ILIKE '%engineering%') ORDER BY sort_order,title LIMIT 30"),
            DB.pool.query("SELECT title,description,image_url,price,currency,stock_quantity FROM products WHERE status='active' AND (category ILIKE '%farm%' OR category ILIKE '%agri%') ORDER BY title LIMIT 60")
          ]);
          const services = serviceRows.rows.map(item => '<article style="background:#fff;padding:18px;border:1px solid #e0e9e2;border-radius:12px">' +
            (item.image_url && /^https:\/\//i.test(item.image_url) ? '<img src="' + escapeHtml(item.image_url) + '" alt="" loading="lazy" style="width:100%;height:150px;object-fit:cover;border-radius:8px">' : '') +
            '<h3>' + escapeHtml(item.title) + '</h3><p>' + escapeHtml(item.description) + '</p>' +
            (item.price_from != null ? '<strong>From ' + escapeHtml(item.currency || 'ZAR') + ' ' + Number(item.price_from).toLocaleString('en-ZA') + '</strong>' : '') +
            '<p><a href="contact.html?enquiry=' + encodeURIComponent(item.title) + '">Request a quotation ↗</a></p></article>').join('');
          const products = productRows.rows.map(item => '<article style="background:#fff;padding:18px;border:1px solid #e0e9e2;border-radius:12px">' +
            (item.image_url && /^https:\/\//i.test(item.image_url) ? '<img src="' + escapeHtml(item.image_url) + '" alt="" loading="lazy" style="width:100%;height:150px;object-fit:cover;border-radius:8px">' : '') +
            '<h3>' + escapeHtml(item.title) + '</h3><p>' + escapeHtml(item.description) + '</p>' +
            (item.price != null ? '<strong>' + escapeHtml(item.currency || 'ZAR') + ' ' + Number(item.price).toLocaleString('en-ZA') + '</strong>' : '<strong>Price on request</strong>') +
            '<p>' + (Number(item.stock_quantity) > 0 ? 'Stock recorded: ' + Number(item.stock_quantity) : 'Availability confirmed on request') + '</p>' +
            '<p><a href="contact.html?enquiry=' + encodeURIComponent(item.title) + '">Enquire about this part ↗</a></p></article>').join('');
          let catalogue = '';
          if (services) catalogue += '<section style="max-width:1180px;margin:36px auto;padding:28px"><h2>Farm engineering services</h2><div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:16px">' + services + '</div></section>';
          if (products) catalogue += '<section style="max-width:1180px;margin:36px auto;padding:28px"><h2>Farm spare parts & products</h2><div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:16px">' + products + '</div></section>';
          if (catalogue) html = html.replace(/<\/main>/i, catalogue + '</main>');
        }
        data = Buffer.from(html);
      }
    } catch (e) { console.error('CMS page lookup failed, serving the static file:', e.message); }
    if (path.extname(file).toLowerCase() === '.html' && req.method !== 'HEAD') {
      let html = data.toString('utf8');
      if (!html.includes('js/site-chrome.js')) {
        const bodyEnd = html.toLowerCase().lastIndexOf('</body>');
        html = bodyEnd >= 0 ? html.slice(0, bodyEnd) + '<script src="js/site-chrome.js" defer></script>' + html.slice(bodyEnd) : html + '<script src="js/site-chrome.js" defer></script>';
      }
      if (!html.includes('js/public-enquiry.js')) {
        const enquiryScript = '<script src="js/public-enquiry.js" defer></script>';
        const enquiryBodyEnd = html.toLowerCase().lastIndexOf('</body>');
        html = enquiryBodyEnd >= 0 ? html.slice(0, enquiryBodyEnd) + enquiryScript + html.slice(enquiryBodyEnd) : html + enquiryScript;
      }

      // Emit a consistent canonical URL for every HTML page. Tracking and
      // form query strings are excluded; property detail IDs remain distinct.
      const pageName = path.basename(file, '.html');
      const privatePages = new Set([
        'admin', 'admin-login', 'admin-setup', 'client-login', 'client-register',
        'client-dashboard', 'agent-dashboard', 'agent-register',
        'engineer-dashboard', 'reset-password', 'update-password'
      ]);
      if (!privatePages.has(pageName)) {
        let canonicalPath = pageName === 'index' ? '/' : '/' + pageName + '.html';
        if (pageName === 'property-detail' && url.searchParams.has('id')) {
          canonicalPath += '?id=' + encodeURIComponent(url.searchParams.get('id'));
        }
        const canonical = '<link rel="canonical" href="https://property.zurilogisticsgroup.co.za' + canonicalPath + '">';
        if (/<link\b[^>]*rel=["']canonical["'][^>]*>/i.test(html)) {
          html = html.replace(/<link\b[^>]*rel=["']canonical["'][^>]*>/i, canonical);
        } else {
          html = html.replace(/<\/head>/i, canonical + '</head>');
        }
      }
      data = Buffer.from(html);
    }
    res.writeHead(200, { 'content-type': type });
    res.end(req.method === 'HEAD' ? undefined : data);
  } catch { notFound(res); }
}
function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, char => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
}
function notFound(res) { res.writeHead(404, { 'content-type': 'text/plain' }); res.end('Not found'); }
http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
    if (url.pathname.startsWith('/api/')) await handleApi(req, res, url);
    else await handleStatic(req, res, url);
  } catch (e) {
    console.error(e);
    if (!res.headersSent) res.writeHead(500, { 'content-type': 'application/json' });
    res.end(JSON.stringify({ error: 'Server error.' }));
  }
}).listen(port, '0.0.0.0', () => console.log('PLACE 2 FIND PROPERTIES server listening on ' + port));
