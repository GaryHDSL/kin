import { json, hashPassword, randomToken, sha256, setCookie } from '../../_lib/auth.js';

export async function onRequestPost({ request, env }) {
  if (!env.DB?.pool) return json({ error: 'Database unavailable. Check Railway DATABASE_URL.' }, 503);

  const configuredEmail = String(process.env.ADMIN_EMAIL || 'susugorger@gmail.com').trim().toLowerCase();
  const setupToken = String(process.env.ADMIN_SETUP_TOKEN || '');
  if (!setupToken) {
    return json({ error: 'Administrator setup is not configured. Add ADMIN_SETUP_TOKEN in Railway Variables.' }, 503);
  }

  let data;
  try {
    data = await request.json();
  } catch {
    return json({ error: 'Invalid request.' }, 400);
  }

  const email = String(data.email || '').trim().toLowerCase();
  const suppliedToken = String(data.setup_token || '');
  const password = String(data.password || '');
  const name = String(data.full_name || 'Platform Administrator').trim();

  if (email !== configuredEmail || suppliedToken.length < 24 || suppliedToken !== setupToken || password.length < 12) {
    return json({ error: 'The setup details are invalid. Check the administrator email, setup token and password (minimum 12 characters).' }, 403);
  }

  const client = await env.DB.pool.connect();
  let tokenValue;
  try {
    await client.query('BEGIN');
    // Serialize simultaneous setup attempts and ensure the one-time flag exists
    // even if an earlier deployment did not finish all schema migrations.
    await client.query("SELECT pg_advisory_xact_lock(hashtext('kin_admin_bootstrap'))");
    await client.query(`
      CREATE TABLE IF NOT EXISTS system_settings (
        setting_key TEXT PRIMARY KEY,
        setting_value TEXT NOT NULL,
        updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
      )
    `);

    const completed = await client.query(
      "SELECT setting_value FROM system_settings WHERE setting_key = 'admin_bootstrap_completed' LIMIT 1"
    );
    if (completed.rows.length) {
      await client.query('ROLLBACK');
      return json({ error: 'The one-time administrator setup has already been completed. Sign in at /admin.html.' }, 409);
    }

    const existingResult = await client.query(
      'SELECT id, role FROM users WHERE lower(email) = $1 LIMIT 1',
      [email]
    );
    const existing = existingResult.rows[0];
    if (existing?.role === 'admin') {
      await client.query('ROLLBACK');
      return json({ error: 'An administrator account already exists. Sign in at /admin.html.' }, 409);
    }

    const id = existing?.id || crypto.randomUUID();
    const passwordHash = await hashPassword(password);
    tokenValue = randomToken();
    const tokenHash = await sha256(tokenValue);
    const csrf = randomToken();

    if (existing) {
      await client.query(
        "UPDATE users SET full_name = $1, password_hash = $2, role = 'admin', status = 'active', updated_at = now() WHERE id = $3",
        [name, passwordHash, id]
      );
    } else {
      await client.query(
        "INSERT INTO users (id, full_name, email, phone, password_hash, role, status) VALUES ($1, $2, $3, '', $4, 'admin', 'active')",
        [id, name, email, passwordHash]
      );
    }

    await client.query(
      "INSERT INTO sessions (id, user_id, token_hash, csrf_token, expires_at) VALUES ($1, $2, $3, $4, now() + interval '7 days')",
      [crypto.randomUUID(), id, tokenHash, csrf]
    );
    await client.query(
      "INSERT INTO system_settings (setting_key, setting_value) VALUES ('admin_bootstrap_completed', 'true')"
    );
    await client.query('COMMIT');
  } catch (error) {
    await client.query('ROLLBACK').catch(() => {});
    console.error('KIN administrator bootstrap failed:', error?.stack || error);
    const message = String(error?.message || error);
    if (/relation "users" does not exist|relation "sessions" does not exist/i.test(message)) {
      return json({ error: 'The KIN database schema is not ready. Check the Railway deployment logs for database migration errors.' }, 503);
    }
    return json({ error: 'Administrator setup failed on the server. Check the Railway logs for “KIN administrator bootstrap failed”.' }, 500);
  } finally {
    client.release();
  }

  return json(
    { ok: true, message: 'Administrator account created. Save your password securely.', user: { email, role: 'admin' } },
    201,
    { 'set-cookie': setCookie(tokenValue) }
  );
}
