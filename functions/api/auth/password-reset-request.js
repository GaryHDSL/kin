import {json,sha256} from "../../_lib/auth.js";
export async function onRequestPost({request,env}){
 let d;try{d=await request.json()}catch{return json({error:"Enter a valid email address."},400)}
 const email=String(d.email||"").trim().toLowerCase();
 if(!/^\\S+@\\S+\\.\\S+$/.test(email))return json({error:"Enter a valid email address."},400);
 const generic={ok:true,message:"If an account exists for that email, a password reset link will be sent."};
 const user=await env.DB.prepare("SELECT id,email FROM users WHERE email=? AND status='active'").bind(email).first();
 if(!user)return json(generic);
 const recent=await env.DB.prepare("SELECT id FROM password_reset_tokens WHERE user_id=? AND created_at>datetime('now','-5 minutes') AND used_at IS NULL").bind(user.id).first();
 if(recent)return json(generic);
 if(!env.RESEND_API_KEY)return json({error:"Password recovery email is not configured yet. Please contact Core Webber."},503);
 const token=btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(32)))).replace(/\\+/g,"-").replace(/\\//g,"_").replace(/=+$/,"");
 const tokenHash=await sha256(token),id=crypto.randomUUID();
 await env.DB.prepare("INSERT INTO password_reset_tokens(id,user_id,token_hash,expires_at) VALUES(?,?,?,datetime('now','+30 minutes'))").bind(id,user.id,tokenHash).run();
 const origin=new URL(request.url).origin;
 const link=origin+"/update-password.html?token="+encodeURIComponent(token);
 const mail=await fetch("https://api.resend.com/emails",{method:"POST",headers:{"authorization":"Bearer "+env.RESEND_API_KEY,"content-type":"application/json"},body:JSON.stringify({from:"KIN Account Security <password@zurilogisticsgroup.co.za>",to:[user.email],subject:"Reset your KIN password",html:"<p>We received a request to reset your KIN password.</p><p><a href='"+link+"'>Choose a new password</a></p><p>This link expires in 30 minutes. If you did not request this, ignore this email.</p>"})});
 if(!mail.ok){await env.DB.prepare("DELETE FROM password_reset_tokens WHERE id=?").bind(id).run();return json({error:"The reset email could not be sent. Please try again later."},502)}
 return json(generic);
}
