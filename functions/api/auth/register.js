import {json,hashPassword,randomToken,sha256,setCookie} from '../../_lib/auth.js';
import {sendAdminEmail} from '../../_lib/email.js';

export async function onRequestPost({request,env}) {
  let data;
  try { data=await request.json(); }
  catch { return json({error:'Invalid request.'},400); }

  const name=String(data.full_name||'').trim();
  const email=String(data.email||'').trim().toLowerCase();
  const phone=String(data.phone||'').trim();
  const password=String(data.password||'');
  const role=String(data.role||'client').trim().toLowerCase();
  const agency=String(data.agency_name||'').trim();

  if(name.length<2||name.length>160)return json({error:'Enter your full name (2–160 characters).'},400);
  if(!/^\S+@\S+\.\S+$/.test(email)||email.length>254)return json({error:'Enter a valid email address.'},400);
  if(password.length<10||password.length>1024)return json({error:'Use a password of at least 10 characters.'},400);
  if(!['client','agent'].includes(role))return json({error:'Choose Client or Agent as your account type.'},400);
  if(role==='agent'&&(agency.length<2||agency.length>160))return json({error:'Enter your agency or business name (2–160 characters).'},400);
  if(phone.length>40)return json({error:'Enter a valid phone number.'},400);
  if(!env?.DB?.prepare||typeof env.DB.batch!=='function')return json({error:'Account service is temporarily unavailable. Please try again later.'},503);

  try {
    const id=crypto.randomUUID();
    const passwordHash=await hashPassword(password);
    const status=role==='client'?'active':'pending';
    const statements=[
      env.DB.prepare('INSERT INTO users(id,full_name,email,phone,password_hash,role,status) VALUES(?,?,?,?,?,?,?)')
        .bind(id,name,email,phone,passwordHash,role,status)
    ];

    if(role==='agent') {
      statements.push(env.DB.prepare("INSERT INTO agent_applications(id,user_id,agency_name,application_status) VALUES(?,?,?,'pending')")
        .bind(crypto.randomUUID(),id,agency));
    }

    let sessionToken=null;
    if(status==='active') {
      sessionToken=randomToken();
      statements.push(env.DB.prepare("INSERT INTO sessions(id,user_id,token_hash,csrf_token,expires_at) VALUES(?,?,?,?,datetime('now','+7 days'))")
        .bind(crypto.randomUUID(),id,await sha256(sessionToken),randomToken()));
    }

    // Keep the account, agent application and client session in one D1 transaction.
    await env.DB.batch(statements);

    let notification={sent:false};
    try {
      notification=await sendAdminEmail({
        subject:'New KIN '+role+' registration',
        text:'A new account registration was submitted.\n\nName: '+name+'\nEmail: '+email+'\nPhone: '+phone+'\nAccount type: '+role+'\nAgency / business: '+agency+'\nStatus: '+status,
        replyTo:email
      });
    } catch(error) {
      console.error('KIN registration notification failed:',error?.message||'email error');
    }

    return json({ok:true,status,email_sent:notification.sent,user:{full_name:name,email,role,status}},201,sessionToken?{'set-cookie':setCookie(sessionToken)}:{});
  } catch(error) {
    const message=String(error?.message||error);
    console.error('PLACE 2 FIND PROPERTIES D1 registration failed:',message);
    if(/unique constraint|users\.email|UNIQUE constraint failed/i.test(message))
      return json({error:'An account with this email already exists. Please sign in instead.'},409);
    return json({error:'Registration could not be completed. Please try again. If it keeps failing, contact PLACE 2 FIND PROPERTIES support.'},500);
  }
}
