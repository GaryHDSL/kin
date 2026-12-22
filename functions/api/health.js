import {json} from '../_lib/auth.js';

// Public readiness probe. It reveals service state, never connection details.
export async function onRequestGet({env}) {
  if (!env?.DB?.pool) return json({ok:false,api:'online',database:'unavailable'},503);
  try {
    const result = await env.DB.pool.query(
      "SELECT count(*)::int AS present FROM information_schema.tables WHERE table_schema='public' AND table_name = ANY($1::text[])",
      [['users','sessions','properties','enquiries','agent_applications','service_requests','engineering_jobs','document_links']]
    );
    const ready = Number(result.rows[0]?.present || 0) === 8;
    return json({ok:ready,api:'online',database:'connected',schema:ready?'ready':'incomplete'},ready?200:503);
  } catch (error) {
    console.error('KIN API health check failed:',error?.code || error?.message || 'database error');
    return json({ok:false,api:'online',database:'unavailable'},503);
  }
}
