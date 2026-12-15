import {json,sha256,hashPassword} from "../../_lib/auth.js";
export async function onRequestPost({request,env}){
 let d;try{d=await request.json()}catch{return json({error:"Invalid reset request."},400)}
 const token=String(d.token||""),password=String(d.password||"");
 if(token.length<30||password.length<8)return json({error:"Use the reset link and enter a password of at least 8 characters."},400);
 const tokenHash=await sha256(token);
 const row=await env.DB.prepare("SELECT id,user_id FROM password_reset_tokens WHERE token_hash=? AND used_at IS NULL AND expires_at>datetime('now')").bind(tokenHash).first();
 if(!row)return json({error:"This reset link is invalid or has expired. Request a new one."},400);
 const password_hash=await hashPassword(password);
 await env.DB.batch([
  env.DB.prepare("UPDATE users SET password_hash=?,updated_at=datetime('now') WHERE id=?").bind(password_hash,row.user_id),
  env.DB.prepare("UPDATE password_reset_tokens SET used_at=datetime('now') WHERE user_id=? AND used_at IS NULL").bind(row.user_id),
  env.DB.prepare("DELETE FROM sessions WHERE user_id=?").bind(row.user_id)
 ]);
 return json({ok:true,message:"Your password has been updated. Please sign in."});
}
