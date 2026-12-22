const enc = new TextEncoder();
const b64 = value => btoa(String.fromCharCode(...new Uint8Array(value))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/,'');
const unb64 = value => Uint8Array.from(atob(value.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));

export const json = (data, status = 200, headers = {}) => new Response(JSON.stringify(data), {
  status,
  headers: {'content-type':'application/json; charset=utf-8', 'cache-control':'no-store', ...headers}
});

export async function hashPassword(password) {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const key = await crypto.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({name:'PBKDF2', salt, iterations:210000, hash:'SHA-256'}, key, 256);
  return 'pbkdf2$' + b64(salt) + '$' + b64(bits);
}

export async function verifyPassword(password, stored) {
  try {
    const [scheme, salt, hash] = String(stored || '').split('$');
    if (scheme !== 'pbkdf2' || !salt || !hash) return false;
    const key = await crypto.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, ['deriveBits']);
    const bits = new Uint8Array(await crypto.subtle.deriveBits({name:'PBKDF2', salt:unb64(salt), iterations:210000, hash:'SHA-256'}, key, 256));
    const expected = unb64(hash);
    return bits.length === expected.length && bits.every((value, index) => value === expected[index]);
  } catch {
    return false;
  }
}

export async function sha256(value) {
  return b64(await crypto.subtle.digest('SHA-256', enc.encode(value)));
}

export const randomToken = () => b64(crypto.getRandomValues(new Uint8Array(32)));

export function getCookie(request) {
  const part = (request.headers.get('cookie') || '').split(';').map(value => value.trim()).find(value => value.startsWith('kin_session='));
  if (!part) return null;
  try {
    return decodeURIComponent(part.slice('kin_session='.length));
  } catch {
    return null;
  }
}

export const setCookie = token => 'kin_session=' + encodeURIComponent(token) + '; Path=/; Max-Age=604800; HttpOnly; Secure; SameSite=Lax';
export const clearCookie = 'kin_session=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=Lax';

export async function currentUser(request, env, {allowPending = false} = {}) {
  const token = getCookie(request);
  if (!token || !env?.DB) return null;
  const statusFilter=allowPending?"u.status IN ('active','pending')":"u.status='active'";
  return env.DB.prepare("SELECT u.id,u.full_name,u.email,u.phone,u.role,u.status FROM sessions s JOIN users u ON u.id=s.user_id WHERE s.token_hash=? AND s.expires_at>datetime('now') AND "+statusFilter)
    .bind(await sha256(token)).first();
}
