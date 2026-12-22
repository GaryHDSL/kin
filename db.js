// PostgreSQL adapter for the existing KIN API handlers.
import pg from 'pg';
import fs from 'node:fs/promises';

function toPg(sql) {
  let n=0;
  return sql
    .replace(/datetime\('now','\+(\d+) days'\)/g,"(now() + interval '$1 days')")
    .replace(/datetime\('now'\)/g,'now()')
    .replace(/\bLIKE\b/g,'ILIKE')
    .replace(/\?/g,()=>'$'+(++n));
}

function stripSslmode(connectionString) {
  try {
    const url=new URL(connectionString);
    url.searchParams.delete('sslmode');
    // libpq accepts sslrootcert=system, but node-postgres treats every
    // sslrootcert value as a local file path and tries to read "system".
    // TLS is configured directly on the Pool below, so drop this marker.
    if(url.searchParams.get('sslrootcert')?.toLowerCase()==='system')url.searchParams.delete('sslrootcert');
    return url.toString();
  }
  catch { return connectionString; }
}

export function createDb(connectionString) {
  const host=(()=>{try{return new URL(connectionString).hostname;}catch{return '';}})();
  const local=/^(localhost|127\.0\.0\.1|.*\.railway\.internal)$/.test(host)||process.env.DB_SSLMODE==='disable';
  const pool=new pg.Pool({connectionString:stripSslmode(connectionString),ssl:local?false:{rejectUnauthorized:false}});
  const statement=(sql,params=[])=>({
    sql,params,
    bind:(...values)=>statement(sql,values),
    first:async()=>(await pool.query(toPg(sql),params)).rows[0]??null,
    all:async()=>({results:(await pool.query(toPg(sql),params)).rows}),
    run:async()=>{await pool.query(toPg(sql),params);return {success:true};}
  });
  return {
    pool,
    prepare:sql=>statement(sql),
    batch:async statements=>{
      const client=await pool.connect();
      try{
        await client.query('BEGIN');
        for(const item of statements)await client.query(toPg(item.sql),item.params);
        await client.query('COMMIT');
      }catch(error){await client.query('ROLLBACK');throw error;}
      finally{client.release();}
    }
  };
}

export async function migrate(DB,file) {
  // The initial schema uses IF NOT EXISTS throughout. Re-running it repairs a
  // partially initialized database without dropping or rewriting existing data.
  await DB.pool.query(await fs.readFile(file,'utf8'));
  const required=['users','sessions','properties','enquiries','agent_applications'];
  const result=await DB.pool.query(
    "SELECT table_name FROM information_schema.tables WHERE table_schema='public' AND table_name = ANY($1::text[])",
    [required]
  );
  const present=new Set(result.rows.map(row=>row.table_name));
  const missing=required.filter(name=>!present.has(name));
  if(missing.length)throw new Error('KIN database schema is incomplete: '+missing.join(', '));
  console.log('KIN PostgreSQL schema verified.');
}
