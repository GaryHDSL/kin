import {json,hashPassword,randomToken,sha256,setCookie} from '../../_lib/auth.js';
export async function onRequestPost({request,env}) {
  let data;try{data=await request.json();}catch{return json({error:'Invalid request.'},400);}
  const name=String(data.full_name||'').trim(),email=String(data.email||'').trim().toLowerCase(),phone=String(data.phone||'').trim(),password=String(data.password||''),role=String(data.role||'client').trim().toLowerCase(),agency=String(data.agency_name||'').trim();
  if(name.length<2)return json({error:'Enter your full name.'},400);
  if(!/^\\S+@\\S+\\.\\S+$/.test(email))return json({error:'Enter a valid email address.'},400);
  if(password.length<10)return json({error:'Use a password of at least 10 characters.'},400);
  if(!['client','agent','engineer'].includes(role))return json({error:'Choose one valid account type.'},400);
  if(role==='agent'&&agency.length>160)return json({error:'Agency name must be 160 characters or fewer.'},400);
  if(!env.DB)return json({error:'Account service is temporarily unavailable. Please try again later.'},503);
  try{
    const id=crypto.randomUUID(),passwordHash=await hashPassword(password),status=role==='client'?'active':'pending';
    await env.DB.prepare('INSERT INTO users(id,full_name,email,phone,password_hash,role,status) VALUES(?,?,?,?,?,?,?)').bind(id,name,email,phone,passwordHash,role,status).run();
    if(role==='agent'){
      await env.DB.prepare("INSERT INTO agent_applications(id,user_id,agency_name,application_status) VALUES(?,?,?,'pending')").bind(crypto.randomUUID(),id,agency||'Independent agent').run();
    }
    if(status==='pending')return json({ok:true,status:'pending',user:{full_name:name,email,role,status}},201);
    const token=randomToken();
    await env.DB.prepare("INSERT INTO sessions(id,user_id,token_hash,csrf_token,expires_at) VALUES(?,?,?,?,datetime('now','+7 days'))").bind(crypto.randomUUID(),id,await sha256(token),randomToken()).run();
    return json({ok:true,status:'active',user:{full_name:name,email,role,status}},201,{'set-cookie':setCookie(token)});
  }catch(error){
    console.error('PLACE 2 FIND PROPERTIES registration failed:',error?.stack||error);
    const message=String(error?.message||error);
    if(error?.code==='23505'||/UNIQUE constraint failed: users\\.email|users\\.email.*unique/i.test(message))return json({error:'An account with this email already exists. Please sign in instead.'},409);
    return json({error:'Registration could not be completed. Please try again. If it keeps failing, contact PLACE 2 FIND PROPERTIES support.'},500);
  }
}