import {randomToken, sha256, setCookie} from '../../../_lib/auth.js';
import {redirectUri, STATE_COOKIE} from '../../../_lib/google.js';

const redirect = (to, extra = []) => {
  const headers = new Headers({location: to, 'cache-control': 'no-store'});
  for (const c of extra) headers.append('set-cookie', c);
  return new Response(null, {status: 302, headers});
};
const clearState = `${STATE_COOKIE}=; Path=/api/auth/google; Max-Age=0; HttpOnly; Secure; SameSite=Lax`;

// Google sign-in creates only Client accounts, unless the user explicitly
// chose Agent registration. Engineer accounts are not a supported KIN role.
export async function onRequestGet({request,env}) {
  const url = new URL(request.url);
  const cookie = (request.headers.get('cookie') || '').split(';').map(x => x.trim()).find(x => x.startsWith(STATE_COOKIE + '='));
  let savedValue='';
  try { savedValue=decodeURIComponent(cookie?.slice(STATE_COOKIE.length + 1) || ''); } catch {}
  const [savedState, mode = 'login'] = savedValue.split('.');
  const isAgentRegistration=mode==='register-agent';
  const from = mode === 'admin' ? 'admin-login.html' : isAgentRegistration ? 'agent-register.html' : mode.startsWith('register') ? 'client-register.html' : 'client-login.html';
  const fail = code => redirect(`/${from}?error=${code}`, [clearState]);

  if (url.searchParams.get('error')) return fail('google_cancelled');
  const code = url.searchParams.get('code');
  if (!code || !savedState || url.searchParams.get('state') !== savedState) return fail('google_failed');
  if (!env?.DB?.prepare) return fail('google_failed');
  if (!env.GOOGLE_CLIENT_ID || !env.GOOGLE_CLIENT_SECRET) return fail('google_not_configured');

  try {
    const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: {'content-type': 'application/x-www-form-urlencoded'},
      body: new URLSearchParams({
        code, grant_type: 'authorization_code', redirect_uri: redirectUri(request),
        client_id: env.GOOGLE_CLIENT_ID,
        client_secret: env.GOOGLE_CLIENT_SECRET
      })
    });
    if (!tokenRes.ok) {
      console.error('Google token exchange failed:', tokenRes.status);
      return fail('google_failed');
    }
    const {access_token} = await tokenRes.json();
    const infoRes = await fetch('https://openidconnect.googleapis.com/v1/userinfo', {headers: {authorization: 'Bearer ' + access_token}});
    if (!infoRes.ok) return fail('google_failed');
    const info = await infoRes.json();
    const email = String(info.email || '').trim().toLowerCase();
    if (!email || info.email_verified !== true) return fail('google_unverified');

    let user = await env.DB.prepare('SELECT id,full_name,email,role,status FROM users WHERE lower(email)=?').bind(email).first();
    if (user && user.status !== 'active' && !(mode.startsWith('register') && user.status === 'pending')) return fail('account_inactive');
    if (from === 'admin-login.html' && user && user.role !== 'admin') return fail('admin_required');

    if (!user) {
      if (from === 'admin-login.html') return fail('admin_required');
      const id = crypto.randomUUID();
      const name = String(info.name || email.split('@')[0]).trim().slice(0,160);
      const role = isAgentRegistration ? 'agent' : 'client';
      const status = role === 'client' ? 'active' : 'pending';
      await env.DB.prepare("INSERT INTO users(id,full_name,email,phone,password_hash,role,status) VALUES(?,?,?, '', 'google$',?,?)")
        .bind(id,name,email,role,status).run();
      if (role === 'agent') {
        await env.DB.prepare("INSERT INTO agent_applications(id,user_id,agency_name,application_status) VALUES(?,?,?,'pending')")
          .bind(crypto.randomUUID(),id,'Google application — business details pending').run();
      }
      user = {id,role,status};
    }

    if (user.status === 'disabled') return fail('account_inactive');
    const token = randomToken();
    await env.DB.prepare("INSERT INTO sessions(id,user_id,token_hash,csrf_token,expires_at) VALUES(?,?,?,?,datetime('now','+7 days'))")
      .bind(crypto.randomUUID(),user.id,await sha256(token),randomToken()).run();
    const destination = user.role === 'admin' ? '/admin.html' : user.role === 'agent' ? '/agent-dashboard.html' : '/client-dashboard.html';
    return redirect(destination,[setCookie(token),clearState]);
  } catch (error) {
    console.error('Google sign-in failed:',error?.message||'database or provider error');
    return fail('google_failed');
  }
}
