import {json,verifyPassword,randomToken,sha256,setCookie} from '../../_lib/auth.js';
export async function onRequestPost({request,env}){
 let d;try{d=await request.json()}catch{return json({error:'Invalid request.'},400)}
 const email=String(d.email||'').trim().toLowerCase(),password=String(d.password||'');
 if(!email||!password)return json({error:'Enter your email and password.'},400);
 const u=await env.DB.prepare('SELECT id,full_name,email,password_hash,role,status FROM users WHERE email=?').bind(email).first();
 if(!u||!(await verifyPassword(password,u.password_hash)))return json({error:'Email or password is incorrect.'},401);
 if(u.status!=='active')return json({error:'This account is not active.'},403);
 const token=randomToken();
 await env.DB.prepare("INSERT INTO sessions(id,user_id,token_hash,csrf_token,expires_at) VALUES(?,?,?,?,datetime('now','+7 days'))").bind(crypto.randomUUID(),u.id,await sha256(token),randomToken()).run();
 return json({ok:true,user:{full_name:u.full_name,email:u.email,role:u.role}},200,{'set-cookie':setCookie(token)});
}