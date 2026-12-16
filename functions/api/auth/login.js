import {json,verifyPassword,sha256,sessionCookie} from "../../_lib/auth.js";
export async function onRequestGet(){return json({ok:true,service:"KIN authentication API",endpoint:"/api/auth/login"});}
export async function onRequestPost({request,env}){
 let d;try{d=await request.json()}catch{return json({error:"Enter your email and password."},400)}
 const email=String(d.email||"").trim().toLowerCase(),password=String(d.password||"");
 if(!email||!password)return json({error:"Enter your email and password."},400);
 const user=await env.DB.prepare("SELECT id,full_name,email,password_hash,role,status FROM users WHERE email=?").bind(email).first();
 if(!user||!(await verifyPassword(password,user.password_hash)))return json({error:"Email or password is incorrect."},401);
 if(user.status!=="active")return json({error:user.role==="agent"?"Your agent application is awaiting approval.":"This account is not active. Please contact Core Webber."},403);
 const token=btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(32)))).replace(/\\+/g,"-").replace(/\\//g,"_").replace(/=+$/,"");
 const tokenHash=await sha256(token),id=crypto.randomUUID();
 // nova8i stores sessions against profiles and requires a CSRF token.
 const csrfToken=btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(32)))).replace(/\\+/g,"-").replace(/\\//g,"_").replace(/=+$/,"");
 await env.DB.prepare("INSERT INTO sessions(id,user_id,token_hash,csrf_token,expires_at) VALUES(?,?,?,?,datetime('now','+7 days'))").bind(id,user.id,tokenHash,csrfToken).run();
 return json({ok:true,user:{full_name:user.full_name,email:user.email,role:user.role},redirect:user.role==="admin"?"admin-dashboard.html":user.role==="agent"?"agent-dashboard.html":"client-dashboard.html"},200,{ "set-cookie":sessionCookie(token)});
}
