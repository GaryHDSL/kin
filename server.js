// Node server: serves the static site and runs functions/api/* against Postgres.
// The route handlers were written for Cloudflare Pages ({request, env}); db.js gives them env.DB on top of pg.
import http from 'node:http';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createDb, migrate } from './db.js';

const root = path.dirname(fileURLToPath(import.meta.url));
const port = Number(process.env.PORT || 8080);
const DB = process.env.DATABASE_URL ? createDb(process.env.DATABASE_URL) : null;
if (DB) {
  // A database problem must not take the whole site down: log it and keep serving pages.
  try { await migrate(DB, path.join(root, 'migrations/postgres/0001_initial.sql')); }
  catch (e) { console.error('Database setup failed; account features will not work until this is fixed:', e.message); }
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
  const chunks = [];
  for await (const c of req) chunks.push(c);
  const request = new Request(url, { method: req.method, headers: req.headers,
    body: ['GET', 'HEAD'].includes(req.method) ? undefined : Buffer.concat(chunks) });
  const response = await handler({ request, env: { DB } });
  const headers = [];
  for (const [k, v] of response.headers) if (k !== 'set-cookie') headers.push([k, v]);
  for (const c of response.headers.getSetCookie()) headers.push(['set-cookie', c]);
  res.writeHead(response.status, headers.flat());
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
    const data = await fs.readFile(file);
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
