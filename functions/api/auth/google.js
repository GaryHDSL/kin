import {randomToken} from '../../_lib/auth.js';
import {redirectUri, STATE_COOKIE} from '../../_lib/google.js';

// GET /api/auth/google?from=login|register|register-agent|admin
export async function onRequestGet({request,env}) {
  const url=new URL(request.url);
  const requested=url.searchParams.get('from');
  const mode=['register','register-agent','admin'].includes(requested)?requested:'login';
  const from=mode==='admin'?'admin-login.html':mode==='register-agent'?'agent-register.html':mode==='register'?'client-register.html':'client-login.html';
  const clientId=String(env.GOOGLE_CLIENT_ID||'');
  if(!clientId||!env.GOOGLE_CLIENT_SECRET) {
    return new Response(null,{status:302,headers:{location:`/${from}?error=google_unavailable`,'cache-control':'no-store'}});
  }
  const state=randomToken();
  const params=new URLSearchParams({client_id:clientId,redirect_uri:redirectUri(request),response_type:'code',scope:'openid email profile',state,prompt:'select_account'});
  const headers=new Headers({location:'https://accounts.google.com/o/oauth2/v2/auth?'+params,'cache-control':'no-store'});
  headers.append('set-cookie',`${STATE_COOKIE}=${state}.${mode}; Path=/api/auth/google; Max-Age=600; HttpOnly; Secure; SameSite=Lax`);
  return new Response(null,{status:302,headers});
}
