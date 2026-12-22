import {json,verifyPassword,randomToken,sha256,setCookie} from '../../_lib/auth.js';

export async function onRequestPost({request,env}) {
  if (!env?.DB) return json({error:'Sign-in is temporarily unavailable. Please try again shortly.'},503);
  let data;
  try { data = await request.json(); }
  catch { return json({error:'Invalid request.'},400); }

  const email = String(data.email || '').trim().toLowerCase();
  const password = String(data.password || '');
  if (!email || !password) return json({error:'Enter your email and password.'},400);
  if (email.length > 254 || password.length > 1024) return json({error:'Enter valid sign-in details.'},400);

  try {
    const user = await env.DB.prepare('SELECT id,full_name,email,password_hash,role,status FROM users WHERE lower(email)=?')
      .bind(email).first();
    if (!user || !(await verifyPassword(password,user.password_hash))) {
      return json({error:'Email or password is incorrect.'},401);
    }
    if (user.status === 'disabled') return json({error:'This account is disabled. Please contact KIN support.'},403);

    const token = randomToken();
    await env.DB.prepare("INSERT INTO sessions(id,user_id,token_hash,csrf_token,expires_at) VALUES(?,?,?,?,datetime('now','+7 days'))")
      .bind(crypto.randomUUID(),user.id,await sha256(token),randomToken()).run();
    return json({ok:true,user:{full_name:user.full_name,email:user.email,role:user.role,status:user.status}},200,{'set-cookie':setCookie(token)});
  } catch (error) {
    console.error('KIN sign-in failed:',error?.code || error?.message || 'unknown database error');
    return json({error:'Sign-in is temporarily unavailable. Please try again shortly.'},503);
  }
}
