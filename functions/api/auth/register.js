import {json,hashPassword,randomToken,sha256,setCookie} from '../../_lib/auth.js';

export async function onRequestPost({request,env}) {
  let data;
  try {
    data = await request.json();
  } catch {
    return json({error:'Invalid request.'},400);
  }

  const name = String(data.full_name || '').trim();
  const email = String(data.email || '').trim().toLowerCase();
  const phone = String(data.phone || '').trim();
  const password = String(data.password || '');

  if (name.length < 2) return json({error:'Enter your full name.'},400);
  if (!/^\S+@\S+\.\S+$/.test(email)) return json({error:'Enter a valid email address.'},400);
  if (password.length < 10) return json({error:'Use a password of at least 10 characters.'},400);
  if (!env.DB) {
    console.error('PLACE 2 FIND PROPERTIES registration: database (DB) is not configured.');
    return json({error:'Account service is temporarily unavailable. Please try again later.'},503);
  }

  try {
    const id = crypto.randomUUID();
    const token = randomToken();
    const passwordHash = await hashPassword(password);
    const tokenHash = await sha256(token);

    // Create the user and session together so a failed session write cannot leave
    // an account that exists but cannot sign in.
    await env.DB.batch([
      env.DB.prepare("INSERT INTO users(id,full_name,email,phone,password_hash,role,status) VALUES(?,?,?,?,?,'client','active')")
        .bind(id,name,email,phone,passwordHash),
      env.DB.prepare("INSERT INTO sessions(id,user_id,token_hash,csrf_token,expires_at) VALUES(?,?,?,?,datetime('now','+7 days'))")
        .bind(crypto.randomUUID(),id,tokenHash,randomToken())
    ]);

    return json({ok:true,user:{full_name:name,email,role:'client'}},201,{'set-cookie':setCookie(token)});
  } catch (error) {
    console.error('PLACE 2 FIND PROPERTIES registration failed:', error?.stack || error);
    const message = String(error?.message || error);
    if (error?.code === '23505' || /UNIQUE constraint failed: users\.email|users\.email.*unique/i.test(message)) {
      return json({error:'An account with this email already exists. Please sign in instead.'},409);
    }
    return json({error:'Registration could not be completed. Please try again. If it keeps failing, contact PLACE 2 FIND PROPERTIES support.'},500);
  }
}
