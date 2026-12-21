// Node server: serves the static site and runs functions/api/* against PlanetScale Postgres.
import http from 'node:http';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createDb, migrate } from './db.js';

const root = path.dirname(fileURLToPath(import.meta.url));
const port = Number(process.env.PORT || 8080);
const DB = process.env.DATABASE_URL ? createDb(process.env.DATABASE_URL) : null;
if (DB) {
  await migrate(DB, path.join(root, 'migrations/postgres/0001_initial.sql'));
  await migrate(DB, path.join(root, 'migrations/postgres/0002_platform_expansion.sql'));
  await migrate(DB, path.join(root, 'migrations/postgres/0003_private_documents.sql'));
  await migrate(DB, path.join(root, 'migrations/postgres/0004_google_oauth.sql'));
  await migrate(DB, path.join(root, 'migrations/postgres/0005_global_page_chrome.sql'));
  // Import existing public page content once so the CMS starts with the current site.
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
  console.log('KIN website pages imported into the CMS.');
} else console.error('DATABASE_URL is not set: account features will return 503.');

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
  const response = await handler({ request, env: { DB } });
  const headers = {};
  for (const [k, v] of response.headers) headers[k] = v;
  res.writeHead(response.status, headers);
  res.end(Buffer.from(await response.arrayBuffer()));
}
async function handleStatic(req, res, url) {
  let p = decodeURIComponent(url.pathname);
  if (p.endsWith('/')) p += 'index.html';
  const file = path.join(root, p);
  if (!file.startsWith(root + path.sep) || blocked.test(p) || p.split('/').some(s => s.startsWith('.'))) return notFound(res);
  const type = types[path.extname(file).toLowerCase()];
  if (!type) return notFound(res);
  try {
    let data = await fs.readFile(file);
    if (DB && path.extname(file).toLowerCase() === '.html') {
      const slug = path.basename(file, '.html') === 'index' ? 'home' : path.basename(file, '.html');
      const page = await DB.pool.query("SELECT title,seo_title,seo_description,body,header_html,footer_html FROM content_pages WHERE slug=$1 AND status='published' LIMIT 1", [slug]);
      if (page.rows[0]?.body) {
        let html = data.toString('utf8');
        html = html.replace(/<title[^>]*>[\s\S]*?<\/title>/i, () => '<title>' + (page.rows[0].seo_title || page.rows[0].title) + '</title>');
        if (page.rows[0].seo_description) {
          const meta = '<meta name="description" content="' + String(page.rows[0].seo_description).replace(/[&"<>]/g, '') + '">';
          if (/<meta\\s+name=["']description["']/i.test(html)) html = html.replace(/<meta\\s+name=["']description["'][^>]*>/i, meta);
          else html = html.replace(/<\\/head>/i, meta + '</head>');
        }
        html = html.replace(/<main\b([^>]*)>[\s\S]*?<\/main>/i, (_match, attrs) => '<main' + attrs + '>' + page.rows[0].body + '</main>');
        if (page.rows[0].header_html) html = html.replace(/<header\b[^>]*>[\s\S]*?<\/header>/i, () => page.rows[0].header_html);
        if (page.rows[0].footer_html) html = html.replace(/<footer\b[^>]*>[\s\S]*?<\/footer>/i, () => page.rows[0].footer_html);
        data = Buffer.from(html);
      }
    }
    res.writeHead(200, { 'content-type': type });
    res.end(req.method === 'HEAD' ? undefined : data);
  } catch { notFound(res); }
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
}).listen(port, '0.0.0.0', () => console.log('KIN listening on ' + port));
