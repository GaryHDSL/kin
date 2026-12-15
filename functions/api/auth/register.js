import {json,hashPassword} from "../../_lib/auth.js";
export async function onRequestPost({request,env}){
 let data;try{data=await request.json()}catch{return json({error:"Please check the form and try again."},400)}
 const full_name=String(data.full_name||"").trim(),email=String(data.email||"").trim().toLowerCase(),phone=String(data.phone||"").trim(),password=String(data.password||"");
 if(full_name.length<2||!/^\S+@\S+\.\S+$/.test(email)||password.length<8)return json({error:"Enter your name, a valid email and a password of at least 8 characters."},400);
 if(email.length>254||full_name.length>120||phone.length>40)return json({error:"One or more fields are too long."},400);
 const exists=await env.DB.prepare("SELECT id FROM users WHERE email=?").bind(email).first();if(exists)return json({error:"An account with this email already exists. Please sign in."},409);
 const id=crypto.randomUUID(),password_hash=await hashPassword(password);
 try{await env.DB.prepare("INSERT INTO users(id,full_name,email,phone,password_hash,role,status) VALUES(?,?,?,?,?,'client','active')").bind(id,full_name,email,phone,password_hash).run();}
 catch{return json({error:"We could not create your account. Please try again."},500)}
 return json({ok:true,message:"Your account has been created. You can now sign in."},201);
}
