import {json,hashPassword,randomToken,sha256,setCookie} from '../../_lib/auth.js';
export async function onRequestPost({request,env}){
 let d;try{d=await request.json()}catch{return json({error:'Invalid request.'},400)}
 const name=String(d.full_name||'').trim(),email=String(d.email||'').trim().toLowerCase(),phone=String(d.phone||''),password=String(d.password||'');
 if(name.length<2||!/^\S+@\S+\.\S+$/.test(email)||password.length<10)return json({error:'Enter your name, a valid email and a password of at least 10 characters.'},400);
 const id=crypto.randomUUID();
 try{
  await env.DB.prepare("INSERT INTO users(id,full_name,email,phone,password_hash,role,status) VALUES(?,?,?,?,?,'client','active')").bind(id,name,email,phone,await hashPassword(password)).run();
  const token=randomToken();
  await env.DB.prepare("INSERT INTO sessions(id,user_id,token_hash,csrf_token,expires_at) VALUES(?,?,?,?,datetime('now','+7 days'))").bind(crypto.randomUUID(),id,await sha256(token),randomToken()).run();
  return json({ok:true,user:{full_name:name,email,role:'client'}},201,{'set-cookie':setCookie(token)});
 }catch(e){return json({error:String(e).includes('UNIQUE')?'An account with this email already exists.':'Could not create account.'},409);}
}