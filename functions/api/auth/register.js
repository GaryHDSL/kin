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

  if(name.length<2)return json({error:'Enter your full name.'},400);
  if(!/^\S+@\S+\.\S+$/.test(email))return json({error:'Enter a valid email address.'},400);
  if(password.length<10)return json({error:'Use a password of at least 10 characters.'},400);
  if(!['client','agent','engineer'].includes(role))return json({error:'Choose one valid account type.'},400);
  if(role==='agent'&&!agency)return json({error:'Enter your agency or business name.'},400);
  if(agency.length>160)return json({error:'Agency name must be 160 characters or fewer.'},400);
  if(!env.DB)return json({error:'Account service is temporarily unavailable. Please try again later.'},503);

  try {
    const id=crypto.randomUUID();
    const passwordHash=await hashPassword(password);
    const status=role==='client'?'active':'pending';
    const statements=[
      env.DB.prepare('INSERT INTO users(id,full_name,email,phone,password_hash,role,status) VALUES(?,?,?,?,?,?,?)')
        .bind(id,name,email,phone,passwordHash,role,status)
    ];

    let token=null;
    if(role==='agent') {
      statements.push(
        env.DB.prepare("INSERT INTO agent_applications(id,user_id,agency_name,application_status) VALUES(?,?,?,'pending')")
          .bind(crypto.randomUUID(),id,agency)
      );
    }

    if(status==='active') {
      token=randomToken();
      statements.push(
        env.DB.prepare("INSERT INTO sessions(id,user_id,token_hash,csrf_token,expires_at) VALUES(?,?,?,?,datetime('now','+7 days'))")
          .bind(crypto.randomUUID(),id,await sha256(token),randomToken())
      );
    }

    // Commit the user and related application/session together.
    if(typeof env.DB.batch==='function') await env.DB.batch(statements);
    else for(const statement of statements) await statement.run();

    const notification=await sendAdminEmail({
      subject:'New KIN '+role+' registration',
      text:'A new account registration was submitted.\n\nName: '+name+'\nEmail: '+email+'\nPhone: '+phone+'\nAccount type: '+role+'\nAgency / business: '+agency+'\nStatus: '+status,
      replyTo:email
    });

    if(status==='pending') {
      return json({
        ok:true,status:'pending',email_sent:notification.sent,
        user:{full_name:name,email,role,status},
        message:role==='agent'
          ?'Your agent application has been submitted for administrator approval.'
          :'Your engineer access request has been submitted for administrator approval.'
      },201);
    }
    return json({ok:true,status:'active',email_sent:notification.sent,user:{full_name:name,email,role,status}},201,{'set-cookie':setCookie(token)});
  } catch(error) {
    const code=String(error?.code||'');
    const message=String(error?.message||error);
    console.error('PLACE 2 FIND PROPERTIES registration failed:',{
      code,constraint:error?.constraint||null,table:error?.table||null,
      detail:error?.detail||null,message
    });
    if(code==='23505'||/duplicate key|unique constraint/i.test(message))
      return json({error:'An account with this email already exists. Please sign in instead.'},409);
    if(code==='23514'||/users_role_check|check constraint/i.test(message))
      return json({error:'The database is not yet configured for this account type. Please contact PLACE 2 FIND PROPERTIES support.'},503);
    if(code==='42P01'||code==='42703')
      return json({error:'The account database is missing required registration fields. The site administrator must complete the KIN database migrations.'},503);
    if(code==='42501')
      return json({error:'The account database does not currently have permission to create accounts. The site administrator must update the database permissions.'},503);
    return json({error:'Registration could not be completed. Please try again. If it keeps failing, contact PLACE 2 FIND PROPERTIES support.'},500);
  }
}
