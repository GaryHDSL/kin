import {json,randomToken,sha256} from '../../../_lib/auth.js';
import {sendPasswordResetEmail} from '../../../_lib/email.js';

export async function onRequestPost({request,env}) {
  let data;
  try { data=await request.json(); } catch { return json({error:'Enter a valid email address.'},400); }
  const email=String(data.email||'').trim().toLowerCase();
  if(!/^\S+@\S+\.\S+$/.test(email)) return json({error:'Enter a valid email address.'},400);
  if(!env.DB) return json({error:'Password recovery is temporarily unavailable. Please try again later.'},503);

  // Always return the same response so the endpoint does not reveal whether an account exists.
  const generic={ok:true,message:'If an active account exists for that email, a password reset link will be sent.'};
  try {
    const user=await env.DB.prepare("SELECT id,email,full_name FROM users WHERE lower(email)=? AND status='active'").bind(email).first();
    if(!user) return json(generic);
    const token=randomToken();
    const tokenHash=await sha256(token);
    await env.DB.prepare('DELETE FROM password_reset_tokens WHERE user_id=?').bind(user.id).run();
    await env.DB.prepare("INSERT INTO password_reset_tokens(id,user_id,token_hash,expires_at) VALUES(?,?,?,now() + interval '30 minutes')").bind(crypto.randomUUID(),user.id,tokenHash).run();
    const resetUrl=new URL('/update-password.html',request.url);
    resetUrl.searchParams.set('token',token);
    const result=await sendPasswordResetEmail({env,to:user.email,name:user.full_name,resetUrl:resetUrl.toString()});
    if(!result.sent) console.error('KIN password reset email was not sent:',result.reason);
    return json(generic);
  } catch(error) {
    console.error('KIN password reset request failed:',error?.message||error);
    return json({error:'Password recovery could not be started. Please try again later.'},500);
  }
}
