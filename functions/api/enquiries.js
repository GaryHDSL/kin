import {json,currentUser} from '../_lib/auth.js';
import {sendAdminEmail,sendClientEmail} from '../_lib/email.js';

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
  const matches=await env.DB.prepare("SELECT id,requested_by,company_name,email FROM lead_requests WHERE status='approved' AND (industry ILIKE ? OR services ILIKE ? OR opportunity_types ILIKE ?) AND (location='' OR ?='' OR ? ILIKE '%'||location||'%' OR location ILIKE ?)").bind('%'+subject+'%','%'+subject+'%','%'+subject+'%',String(data.location||''),String(data.location||''),'%'+String(data.location||'')+'%').all();
  for(const company of matches.results||[]){
    await env.DB.prepare('INSERT INTO company_leads(id,lead_request_id,subject,details,contact_name,contact_email,contact_phone) VALUES(?,?,?,?,?,?,?)').bind(crypto.randomUUID(),company.id,subject,message,name,email,String(data.phone||'')).run();
    await env.DB.prepare("INSERT INTO notifications(id,user_id,title,message,channel,status,link_url) VALUES(?,?, 'New company lead', ?, 'in_app','unread','/leads-jobs.html')").bind(crypto.randomUUID(),company.requested_by,'A matching enquiry may be a lead for '+company.company_name+'.').run();
    await sendClientEmail({to:company.email,subject:'A new KIN lead may match '+company.company_name,text:'A new KIN enquiry matches your approved company lead request.\n\nSubject: '+subject+'\nContact: '+name+'\nEmail: '+email+'\nPhone: '+String(data.phone||'')+'\n\n'+message+'\n\nReview it in your Leads & Jobs dashboard.'});
  }
  const notification=await sendAdminEmail({
    subject:'New KIN enquiry: '+subject,
    text:'A new enquiry was submitted on PLACE 2 FIND PROPERTIES.\n\nName: '+name+'\nEmail: '+email+'\nPhone: '+String(data.phone||'')+'\nSubject: '+subject+'\n\nMessage:\n'+message,
    replyTo:email
  });
  return json({ok:true,email_sent:notification.sent},201);
}
