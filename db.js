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

export function createDb(connectionString) {
  const ssl = /\.(rlwy\.net|proxy)|sslmode=require/.test(connectionString) ? { rejectUnauthorized: false } : undefined;
  const pool = new pg.Pool({ connectionString, ssl });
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
