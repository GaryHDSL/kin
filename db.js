// Minimal D1-style wrapper (prepare/bind/first/all/run/batch) over node-postgres,
// so the existing functions/api handlers run unchanged.
import pg from 'pg';
import fs from 'node:fs/promises';

function toPg(sql) {
  let n = 0;
  return sql
    .replace(/datetime\('now','\+(\d+) days'\)/g, "(now() + interval '$1 days')")
    .replace(/datetime\('now'\)/g, 'now()')
    .replace(/\bLIKE\b/g, 'ILIKE')
    .replace(/\?/g, () => '$' + ++n);
}

function stripSslmode(cs) {
  try { const u = new URL(cs); u.searchParams.delete('sslmode'); return u.toString(); } catch { return cs; }
}

export function createDb(connectionString) {
  // TLS for any remote host (e.g. PlanetScale, Railway public proxy); plain for localhost and *.railway.internal.
  const host = (() => { try { return new URL(connectionString).hostname; } catch { return ''; } })();
  const plain = /^(localhost|127\.0\.0\.1|.*\.railway\.internal)$/.test(host) || process.env.DB_SSLMODE === 'disable';
  const ssl = plain ? false : { rejectUnauthorized: false };
  const pool = new pg.Pool({ connectionString: stripSslmode(connectionString), ssl });
  const stmt = (sql, params = []) => ({
    sql, params,
    bind: (...p) => stmt(sql, p),
    first: async () => (await pool.query(toPg(sql), params)).rows[0] ?? null,
    all: async () => ({ results: (await pool.query(toPg(sql), params)).rows }),
    run: async () => { await pool.query(toPg(sql), params); return { success: true }; },
  });
  return {
    pool,
    prepare: sql => stmt(sql),
    batch: async stmts => {
      const c = await pool.connect();
      try {
        await c.query('BEGIN');
        for (const s of stmts) await c.query(toPg(s.sql), s.params);
        await c.query('COMMIT');
      } catch (e) { await c.query('ROLLBACK'); throw e; } finally { c.release(); }
    },
  };
}

export async function migrate(DB, file) {
  const { rows } = await DB.pool.query("SELECT to_regclass('public.users') AS t");
  if (rows[0].t) return;
  await DB.pool.query(await fs.readFile(file, 'utf8'));
  console.log('Applied initial schema.');
}
