import {json,randomToken,sha256,setCookie} from '../../../_lib/auth.js';
export async function onRequestGet({request,env}){
 const url=new URL(request.url),code=url.searchParams.get('code'),state=url.searchParams.get('state');
 const cookieState=(request.headers.get('cookie')||'').split(';').map(x=>x.trim()).find(x=>x.startsWith('kin_oauth_state='))?.slice('kin_oauth_state='.length);
 if(!code||!state||!cookieState||decodeURIComponent(cookieState)!==state)return Response.redirect(new URL('/client-login.html?google=cancelled',url.origin).toString(),302);
 const stateHash=await sha256(state);
 const stateRow=await env.DB.prepare("DELETE FROM oauth_states WHERE state_hash=? AND expires_at>now() RETURNING redirect_to").bind(stateHash).first();
 if(!stateRow)return Response.redirect(new URL('/client-login.html?google=invalid_state',url.origin).toString(),302);
 const clientId=String(process.env.GOOGLE_CLIENT_ID||''),clientSecret=String(process.env.GOOGLE_CLIENT_SECRET||'');
 if(!clientId||!clientSecret)return json({error:'Google sign-in is not configured.'},503);
 const callback=process.env.GOOGLE_REDIRECT_URI||new URL('/api/auth/google/callback',url.origin).toString();
 try{
  const tokenResponse=await fetch('https://oauth2.googleapis.com/token',{method:'POST',headers:{'content-type':'application/x-www-form-urlencoded'},body:new URLSearchParams({code,client_id:clientId,client_secret:clientSecret,redirect_uri:callback,grant_type:'authorization_code'})});
  const tokenData=await tokenResponse.json();if(!tokenResponse.ok||!tokenData.access_token)throw new Error('Google token exchange failed.');
  const profileResponse=await fetch('https://www.googleapis.com/oauth2/v3/userinfo',{headers:{authorization:'Bearer '+tokenData.access_token}});
  const profile=await profileResponse.json();if(!profileResponse.ok||!profile.email||profile.email_verified!==true)throw new Error('Google account email is not verified.');
  const email=String(profile.email).toLowerCase(),subject=String(profile.sub),name=String(profile.name||email.split('@')[0]);
  let user=await env.DB.prepare('SELECT id,role,status FROM users WHERE lower(email)=?').bind(email).first();
  if(user){
   await env.DB.prepare('UPDATE users SET google_subject=COALESCE(google_subject,?),avatar_url=?,updated_at=now() WHERE id=?').bind(subject,String(profile.picture||''),user.id).run();
  }else{
   const id=crypto.randomUUID(),placeholder='google$'+await sha256(randomToken());
   await env.DB.prepare("INSERT INTO users(id,full_name,email,phone,password_hash,role,status,google_subject,avatar_url) VALUES(?,?,?,'',?,'client','active',?,?)").bind(id,name,email,placeholder,subject,String(profile.picture||'')).run();
   user={id,role:'client',status:'active'};
  }
  if(user.status!=='active')return Response.redirect(new URL('/client-login.html?google=account_pending',url.origin).toString(),302);
  const session=randomToken(),hash=await sha256(session);
  await env.DB.prepare("INSERT INTO sessions(id,user_id,token_hash,csrf_token,expires_at) VALUES(?,?,?,?,now()+interval '7 days')").bind(crypto.randomUUID(),user.id,hash,randomToken()).run();
  return new Response(null,{status:302,headers:{location:new URL(stateRow.redirect_to,url.origin).toString(),'set-cookie':setCookie(session),'cache-control':'no-store'}});
 }catch(error){console.error('Google sign-in failed:',error);return Response.redirect(new URL('/client-login.html?google=failed',url.origin).toString(),302);}
}
