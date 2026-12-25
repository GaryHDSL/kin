import {json,getCookie,sha256,clearCookie} from '../../_lib/auth.js';

export async function onRequestPost({request,env}) {
  const token=getCookie(request);
  if(token&&env?.DB?.prepare) {
    try { await env.DB.prepare('DELETE FROM sessions WHERE token_hash=?').bind(await sha256(token)).run(); }
    catch(error) { console.error('KIN D1 sign-out failed:',error?.message||'database error'); }
  }
  return json({ok:true},200,{'set-cookie':clearCookie});
}
