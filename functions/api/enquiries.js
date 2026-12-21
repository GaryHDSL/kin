import {json,currentUser} from '../_lib/auth.js';
import {sendAdminEmail} from '../_lib/email.js';

export async function onRequestGet({request,env}) {
  const user=await currentUser(request,env);
  if(!user) return json({error:'Please sign in.'},401);
  const rows=await env.DB.prepare('SELECT id,property_id,subject,message,status,created_at FROM enquiries WHERE user_id=? ORDER BY created_at DESC LIMIT 100').bind(user.id).all();
  return json({enquiries:rows.results||[]});
}

export async function onRequestPost({request,env}) {
  let data;
  try{data=await request.json();}catch{return json({error:'Invalid request.'},400);}
  const name=String(data.full_name||'').trim();
  const email=String(data.email||'').trim().toLowerCase();
  const subject=String(data.subject||'').trim();
  const message=String(data.message||'').trim();
  if(!name||!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)||!subject||message.length<5){
    return json({error:'Please complete all required enquiry fields.'},400);
  }
  const user=await currentUser(request,env);
  await env.DB.prepare('INSERT INTO enquiries(id,user_id,full_name,email,phone,subject,message) VALUES(?,?,?,?,?,?,?)')
    .bind(crypto.randomUUID(),user?.id||null,name,email,String(data.phone||''),subject,message).run();
  const notification=await sendAdminEmail({
    subject:'New KIN enquiry: '+subject,
    text:'A new enquiry was submitted on PLACE 2 FIND PROPERTIES.\n\nName: '+name+'\nEmail: '+email+'\nPhone: '+String(data.phone||'')+'\nSubject: '+subject+'\n\nMessage:\n'+message,
    replyTo:email
  });
  return json({ok:true,email_sent:notification.sent},201);
}
