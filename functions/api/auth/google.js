import {randomToken} from '../../_lib/auth.js';
import {redirectUri, STATE_COOKIE} from '../../_lib/google.js';

// GET /api/auth/google?from=login|register|admin -> redirect to Google's consent screen.
export async function onRequestGet({request,env}) {
  const url = new URL(request.url);
  const from = url.searchParams.get('from') === 'register'
    ? 'client-register.html'
    : url.searchParams.get('from') === 'admin' ? 'admin-login.html' : 'client-login.html';
  const clientId = env.GOOGLE_CLIENT_ID || process.env.GOOGLE_CLIENT_ID;
  if (!clientId || !(env.GOOGLE_CLIENT_SECRET || process.env.GOOGLE_CLIENT_SECRET)) {
    return new Response(null, {status:302, headers:{location:`/${from}?error=google_unavailable`}});
  }
  const state = randomToken();
  const params = new URLSearchParams({
    client_id: clientId, redirect_uri: redirectUri(request), response_type: 'code',
    scope: 'openid email profile', state, prompt: 'select_account'
  });
  const headers = new Headers({location: 'https://accounts.google.com/o/oauth2/v2/auth?' + params});
  headers.append('set-cookie', `${STATE_COOKIE}=${state}.${from}; Path=/api/auth/google; Max-Age=600; HttpOnly; Secure; SameSite=Lax`);
  return new Response(null, {status:302, headers});
}
