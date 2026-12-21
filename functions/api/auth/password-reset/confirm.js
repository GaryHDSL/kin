import {json,hashPassword,sha256} from '../../../_lib/auth.js';

export async function onRequestPost({request,env}) {
  let data;
  try { data=await request.json(); } catch { return json({error:'Invalid reset request.'},400); }
  const token=String(data.token||'').trim();
  const password=String(data.password||'');
  if(!token) return json({error:'This reset link is missing or invalid. Request a new link.'},400);
  if(password.length<10) return json({error:'Use a password of at least 10 characters.'},400);
  if(!env.DB) return json({error:'Password recovery is temporarily unavailable. Please try again later.'},503);

  try {
    const tokenHash=await sha256(token);
    const record=await env.DB.prepare("SELECT id,user_id FROM password_reset_tokens WHERE token_hash=? AND used_at IS NULL AND expires_at>now()").bind(tokenHash).first();
    if(!record) return json({error:'This reset link is invalid or has expired. Request a new link.'},400);
    const passwordHash=await hashPassword(password);
    const consumed=await env.DB.prepare("UPDATE password_reset_tokens SET used_at=now() WHERE id=? AND used_at IS NULL AND expires_at>now() RETURNING user_id").bind(record.id).first();
    if(!consumed) return json({error:'This reset link has already been used or has expired. Request a new link.'},400);
    await env.DB.prepare('UPDATE users SET password_hash=?,updated_at=now() WHERE id=?').bind(passwordHash,consumed.user_id).run();
    await env.DB.prepare('DELETE FROM sessions WHERE user_id=?').bind(consumed.user_id).run();
    await env.DB.prepare('DELETE FROM password_reset_tokens WHERE user_id=? AND id<>?').bind(consumed.user_id,record.id).run();
    return json({ok:true,message:'Your password has been updated. You can now sign in.'});
  } catch(error) {
    console.error('KIN password reset confirmation failed:',error?.message||error);
    return json({error:'Your password could not be updated. Please request a new reset link.'},500);
  }
}
