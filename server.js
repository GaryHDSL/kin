import http from 'node:http';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { randomBytes, randomUUID, pbkdf2Sync, createHash, timingSafeEqual } from 'node:crypto';
import pg from 'pg';

const { Pool } = pg;
const root = path.dirname(fileURLToPath(import.meta.url));
const port = Number(process.env.PORT || 3000);
const databaseUrl = process.env.DATABASE_URL;

if (!databaseUrl) {
  console.error('DATABASE_URL is required. Add the PlanetScale PostgreSQL connection string in Railway Variables.');
  process.exit(1);
}

const pool = new Pool({ connectionString: databaseUrl, ssl: { rejectUnauthorized: true }, max: 10, idleTimeoutMillis: 30000 });
pool.on('error', (error) => console.error('PostgreSQL pool error:', error));

const mime = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8', '.json': 'application/json; charset=utf-8',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg',
  '.webp': 'image/webp', '.svg': 'image/svg+xml', '.ico': 'image/x-icon',
  '.txt': 'text/plain; charset=utf-8', '.xml': 'application/xml; charset=utf-8'
};

function send(res, status, data, headers = {}) {
  res.writeHead(status, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...headers });
  res.end(JSON.stringify(data));
}
function token() { return randomBytes(32).toString('base64url'); }
function digest(value) { return createHash('sha256').update(value).digest('base64url'); }
function hashPassword(password) {
  const salt = randomBytes(16);
  const hash = pbkdf2Sync(password, salt, 210000, 32, 'sha256');
  return 'pbkdf2$' + salt.toString('base64url') + '$' + hash.toString('base64url');
}
function verifyPassword(password, stored) {
  try {
    const [scheme, saltText, hashText] = String(stored || '').split('$');
    if (scheme !== 'pbkdf2' || !saltText || !hashText) return false;
    const expected = Buffer.from(hashText, 'base64url');
    const actual = pbkdf2Sync(password, Buffer.from(saltText, 'base64url'), 210000, expected.length, 'sha256');
    return actual.length === expected.length && timingSafeEqual(actual, expected);
  } catch { return false; }
}
function cookieToken(req) {
  const raw = req.headers.cookie || '';
  const entry = raw.split(';').map(v => v.trim()).find(v => v.startsWith('kin_session='));
  return entry ? decodeURIComponent(entry.slice('kin_session='.length)) : null;
}
const sessionCookie = value => 'kin_session=' + encodeURIComponent(value) + '; Path=/; Max-Age=604800; HttpOnly; Secure; SameSite=Lax';
const expiredCookie = 'kin_session=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=Lax';

async function body(req) {
  let raw = '';
  for await (const chunk of req) {
    raw += chunk;
    if (raw.length > 1_000_000) throw new Error('Request body too large');
  }
  return raw ? JSON.parse(raw) : {};
}
async function currentUser(req) {
  const value = cookieToken(req);
  if (!value) return null;
  const result = await pool.query(
    "SELECT u.id, u.full_name, u.email, u.role, u.status FROM sessions s JOIN users u ON u.id=s.user_id WHERE s.token_hash=$1 AND s.expires_at > NOW() AND u.status='active' LIMIT 1",
    [digest(value)]
  );
  return result.rows[0] || null;
}
const emailPattern = /^\S+@\S+\.\S+$/;

async function route(req, res, url) {
  const method = req.method || 'GET';
  if (url.pathname === '/health' || url.pathname === '/api/health') {
    try { await pool.query('SELECT 1'); return send(res, 200, { ok: true, database: 'connected' }); }
    catch (error) { console.error('Health check failed:', error); return send(res, 503, { ok: false, database: 'unavailable' }); }
  }

  if (url.pathname === '/api/auth/register' && method === 'POST') {
    let d; try { d = await body(req); } catch { return send(res, 400, { error: 'Invalid request.' }); }
    const name = String(d.full_name || '').trim();
    const email = String(d.email || '').trim().toLowerCase();
    const phone = String(d.phone || '').trim();
    const password = String(d.password || '');
    if (name.length < 2 || !emailPattern.test(email) || password.length < 10)
      return send(res, 400, { error: 'Enter your name, a valid email and a password of at least 10 characters.' });
    const client = await pool.connect();
    const value = token();
    try {
      await client.query('BEGIN');
      const id = randomUUID();
      await client.query("INSERT INTO users(id,full_name,email,phone,password_hash,role,status) VALUES($1,$2,$3,$4,$5,'client','active')",
        [id, name, email, phone, hashPassword(password)]);
      await client.query("INSERT INTO sessions(id,user_id,token_hash,csrf_token,expires_at) VALUES($1,$2,$3,$4,NOW()+INTERVAL '7 days')",
        [randomUUID(), id, digest(value), token()]);
      await client.query('COMMIT');
      return send(res, 201, { ok: true, user: { full_name: name, email, role: 'client' } }, { 'set-cookie': sessionCookie(value) });
    } catch (error) {
      await client.query('ROLLBACK');
      if (error.code === '23505') return send(res, 409, { error: 'An account with this email already exists. Please sign in instead.' });
      console.error('Registration failed:', error);
      return send(res, 500, { error: 'Registration could not be completed. Please try again.' });
    } finally { client.release(); }
  }

  if (url.pathname === '/api/auth/login' && method === 'POST') {
    let d; try { d = await body(req); } catch { return send(res, 400, { error: 'Invalid request.' }); }
    const email = String(d.email || '').trim().toLowerCase();
    const password = String(d.password || '');
    if (!email || !password) return send(res, 400, { error: 'Enter your email and password.' });
    const found = await pool.query('SELECT id,full_name,email,password_hash,role,status FROM users WHERE lower(email)=lower($1) LIMIT 1', [email]);
    const user = found.rows[0];
    if (!user || !verifyPassword(password, user.password_hash)) return send(res, 401, { error: 'Email or password is incorrect.' });
    if (user.status !== 'active') return send(res, 403, { error: 'This account is not active.' });
    const value = token();
    await pool.query("INSERT INTO sessions(id,user_id,token_hash,csrf_token,expires_at) VALUES($1,$2,$3,$4,NOW()+INTERVAL '7 days')",
      [randomUUID(), user.id, digest(value), token()]);
    return send(res, 200, { ok: true, user: { full_name: user.full_name, email: user.email, role: user.role } }, { 'set-cookie': sessionCookie(value) });
  }

  if (url.pathname === '/api/auth/me' && method === 'GET') {
    const user = await currentUser(req);
    return send(res, 200, { user: user ? { id: user.id, full_name: user.full_name, email: user.email, role: user.role } : null });
  }

  if (url.pathname === '/api/auth/logout' && method === 'POST') {
    const value = cookieToken(req);
    if (value) await pool.query('DELETE FROM sessions WHERE token_hash=$1', [digest(value)]);
    return send(res, 200, { ok: true }, { 'set-cookie': expiredCookie });
  }

  if (url.pathname === '/api/properties' && method === 'GET') {
    const all = url.searchParams.get('all') === '1';
    const user = all ? await currentUser(req) : null;
    if (all && user?.role !== 'admin') return send(res, 403, { error: 'Forbidden' });
    const conditions = [all ? 'TRUE' : "status='published'"];
    const values = [];
    const type = url.searchParams.get('type');
    const location = (url.searchParams.get('location') || '').trim();
    if (type === 'sale' || type === 'rent') { values.push(type); conditions.push('listing_type=$' + values.length); }
    if (location) {
      values.push('%' + location + '%');
      const a = values.length;
      values.push('%' + location + '%');
      conditions.push('(suburb ILIKE $' + a + ' OR city ILIKE $' + values.length + ')');
    }
    const result = await pool.query(
      'SELECT id,title,description,listing_type,property_type,price,currency,suburb,city,bedrooms,bathrooms,image_url FROM properties WHERE ' +
      conditions.join(' AND ') + ' ORDER BY created_at DESC LIMIT 60', values);
    return send(res, 200, { properties: result.rows });
  }

  if (url.pathname === '/api/properties' && method === 'POST') {
    const user = await currentUser(req);
    if (!user || !['admin', 'agent'].includes(user.role)) return send(res, 403, { error: 'Agent or administrator access required.' });
    let d; try { d = await body(req); } catch { return send(res, 400, { error: 'Invalid request.' }); }
    if (!String(d.title || '').trim() || !['sale', 'rent'].includes(d.listing_type))
      return send(res, 400, { error: 'A title and valid listing type are required.' });
    const id = randomUUID();
    await pool.query(
      "INSERT INTO properties(id,owner_id,title,description,listing_type,property_type,price,currency,suburb,city,bedrooms,bathrooms,image_url,status) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,'pending')",
      [id, user.id, String(d.title).trim(), d.description || '', d.listing_type, d.property_type || 'house',
       Number(d.price) || 0, d.currency || 'ZAR', d.suburb || '', d.city || '',
       Number(d.bedrooms) || 0, Number(d.bathrooms) || 0, d.image_url || '']);
    return send(res, 201, { ok: true, id });
  }

  if (url.pathname === '/api/enquiries' && method === 'POST') {
    let d; try { d = await body(req); } catch { return send(res, 400, { error: 'Invalid request.' }); }
    const name = String(d.full_name || '').trim();
    const email = String(d.email || '').trim();
    const subject = String(d.subject || '').trim();
    const message = String(d.message || '').trim();
    if (!name || !emailPattern.test(email) || !subject || message.length < 5)
      return send(res, 400, { error: 'Please complete all required enquiry fields.' });
    const user = await currentUser(req);
    await pool.query('INSERT INTO enquiries(id,user_id,full_name,email,phone,subject,message) VALUES($1,$2,$3,$4,$5,$6,$7)',
      [randomUUID(), user?.id || null, name, email, String(d.phone || ''), subject, message]);
    return send(res, 201, { ok: true });
  }

  return null;
}

const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url || '/', 'http://localhost');
    if (url.pathname === '/health' || url.pathname.startsWith('/api/')) {
      const handled = await route(req, res, url);
      if (handled === null && !res.writableEnded) send(res, 404, { error: 'Not found' });
      return;
    }
    let pathname = decodeURIComponent(url.pathname);
    if (pathname === '/') pathname = '/index.html';
    const filePath = path.resolve(root, '.' + pathname);
    if (!filePath.startsWith(root + path.sep)) return send(res, 403, { error: 'Forbidden' });
    try {
      const data = await readFile(filePath);
      res.writeHead(200, { 'content-type': mime[path.extname(filePath).toLowerCase()] || 'application/octet-stream' });
      res.end(data);
    } catch {
      send(res, 404, { error: 'Not found' });
    }
  } catch (error) {
    console.error('Request failed:', error);
    if (!res.headersSent) send(res, 500, { error: 'Internal server error' });
    else res.destroy();
  }
});

server.listen(port, '0.0.0.0', () => console.log('KIN server listening on port ' + port));
