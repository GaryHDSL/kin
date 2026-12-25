import {json} from '../_lib/auth.js';

// Cloudflare Pages readiness probe. Uses the bound D1 database only.
export async function onRequestGet({env}) {
  if(!env?.DB?.prepare)return json({ok:false,api:'online',database:'unavailable'},503);
  try {
    const result=await env.DB.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name IN ('users','sessions','properties','enquiries','agent_applications','admin_bootstrap')").all();
    const found=new Set((result.results||[]).map(row=>row.name));
    const required=['users','sessions','properties','enquiries','agent_applications','admin_bootstrap'];
    const missing=required.filter(name=>!found.has(name));
    const ready=missing.length===0;
    return json({ok:ready,api:'online',database:'connected',engine:'cloudflare-d1',schema:ready?'ready':'incomplete',missing_tables:missing},ready?200:503);
  } catch(error) {
    console.error('KIN D1 health check failed:',error?.message||'database error');
    return json({ok:false,api:'online',database:'unavailable',engine:'cloudflare-d1'},503);
  }
}
