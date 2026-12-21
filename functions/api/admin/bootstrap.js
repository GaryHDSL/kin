import {json,hashPassword,randomToken,sha256,setCookie} from '../../_lib/auth.js';

export async function onRequestPost({request,env}) {
  if(!env.DB)return json({error:'Database unavailable.'},503);
  const configuredEmail=String(process.env.ADMIN_EMAIL||'susugorger@gmail.com').trim().toLowerCase();
  const setupToken=String(process.env.ADMIN_SETUP_TOKEN||'');
  if(!setupToken)return json({error:'Administrator setup is not configured. Add ADMIN_SETUP_TOKEN in Railway Variables.'},503);
  let data;try{data=await request.json();}catch{return json({error:'Invalid request.'},400);}
  const email=String(data.email||'').trim().toLowerCase();
  const token=String(data.setup_token||'');
  const password=String(data.password||'');
  const name=String(data.full_name||'Platform Administrator').trim();
  if(email!==configuredEmail||token.length<24||token!==setupToken||password.length<12)
    return json({error:'The setup details are invalid. Check the administrator email, setup token and password (minimum 12 characters).'},403);
  const completed=await env.DB.prepare("SELECT setting_value FROM system_settings WHERE setting_key='admin_bootstrap_completed'").first();
  if(completed)return json({error:'The one-time administrator setup has already been completed.'},409);
  const existing=await env.DB.prepare("SELECT id,role FROM users WHERE lower(email)=?").bind(email).first();
  if(existing?.role==='admin')return json({error:'An administrator account already exists. Use the normal sign-in page.'},409);
  const id=existing?.id||crypto.randomUUID();
  const passwordHash=await hashPassword(password);
  const tokenValue=randomToken();
  const tokenHash=await sha256(tokenValue);
  const csrf=randomToken();
  const client=await env.DB.pool.connect();
  try{
    await client.query('BEGIN');
    if(existing){
      await client.query("UPDATE users SET full_name=$1,password_hash=$2,role='admin',status='active',updated_at=now() WHERE id=$3",[name,passwordHash,id]);
    }else{
      await client.query("INSERT INTO users(id,full_name,email,phone,password_hash,role,status) VALUES($1,$2,$3,'',$4,'admin','active')",[id,name,email,passwordHash]);
    }
    await client.query("INSERT INTO sessions(id,user_id,token_hash,csrf_token,expires_at) VALUES($1,$2,$3,$4,now()+interval '7 days')",[crypto.randomUUID(),id,tokenHash,csrf]);
    await client.query("INSERT INTO system_settings(setting_key,setting_value) VALUES('admin_bootstrap_completed','true')");
    await client.query('COMMIT');
  }catch(error){await client.query('ROLLBACK');console.error('Admin bootstrap failed:',error);return json({error:'Administrator setup could not be completed.'},500);}
  finally{client.release();}
  return json({ok:true,message:'Administrator account created. Save your password securely.',user:{email,role:'admin'}},201,{'set-cookie':setCookie(tokenValue)});
}
