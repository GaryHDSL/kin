import {json,hashPassword} from "../../_lib/auth.js";
export async function onRequestPost({request,env}){
 let d;try{d=await request.json()}catch{return json({error:"Please check the form and try again."},400)}
 const full_name=String(d.full_name||"").trim(),agency=String(d.agency_name||"").trim(),phone=String(d.phone||"").trim(),email=String(d.email||"").trim().toLowerCase(),password=String(d.password||"");
 if(full_name.length<2||agency.length<2||!/^\S+@\S+\.\S+$/.test(email)||password.length<8)return json({error:"Complete all fields and use a password of at least 8 characters."},400);
 const exists=await env.DB.prepare("SELECT id FROM users WHERE email=?").bind(email).first();if(exists)return json({error:"An account with this email already exists."},409);
 const id=crypto.randomUUID(),hash=await hashPassword(password);
 try{await env.DB.batch([env.DB.prepare("INSERT INTO users(id,full_name,email,phone,password_hash,role,status) VALUES(?,?,?,?,?,'agent','pending')").bind(id,full_name,email,phone,hash),env.DB.prepare("INSERT INTO agent_profiles(user_id,agency_name,approval_status) VALUES(?,?,'pending')").bind(id,agency)]);}
 catch{return json({error:"We could not submit your application. Please try again."},500)}
 return json({ok:true,message:"Your agent application has been received. Core Webber must approve it before you can access the agent dashboard."},201);
}
