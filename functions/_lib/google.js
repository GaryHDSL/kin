export const STATE_COOKIE = 'kin_google_state';
export function redirectUri(request) {
  if (process.env.GOOGLE_REDIRECT_URI) return process.env.GOOGLE_REDIRECT_URI;
  const h = request.headers;
  const host = h.get('x-forwarded-host') || h.get('host');
  const proto = h.get('x-forwarded-proto')?.split(',')[0] || (/^localhost/.test(host) ? 'http' : 'https');
  return `${proto}://${host}/api/auth/google/callback`;
}
