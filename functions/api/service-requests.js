import {json,currentUser} from '../_lib/auth.js';
import {notifyAdmins} from '../_lib/notifications.js';
import {sendAdminEmail} from '../_lib/email.js';
export async function onRequestPost({request,env}){
 const user=await currentUser(request,env);if(!user)return json({error:'Please sign in to submit a client service request.'},401);
 let d;try{d=await request.json();}catch{return json({error:'Invalid request.'},400);}
 const type=String(d.request_type||d.subject||'').trim(),description=String(d.description||d.message||'').trim(),location=String(d.location||'').trim();
 const budgetText=String(d.budget||'').replace(/[^0-9.]/g,'');const budget=budgetText?Number(budgetText):null;
 if(!type||description.length<5||description.length>8000||!Number.isFinite(budget??0))return json({error:'Choose a service and provide a short description.'},400);
 const id=crypto.randomUUID(),enquiryId=crypto.randomUUID();
 await env.DB.batch([
  env.DB.prepare('INSERT INTO service_requests(id,user_id,request_type,description,location,budget) VALUES(?,?,?,?,?,?)').bind(id,user.id,type,description,location,budget),
  env.DB.prepare('INSERT INTO enquiries(id,user_id,full_name,email,phone,subject,message) VALUES(?,?,?,?,?,?,?)').bind(enquiryId,user.id,user.full_name,user.email,user.phone||'',type,description+(location?'\nLocation: '+location:''))
 ]);
 await notifyAdmins(env.DB,'New client service request',user.full_name+' submitted: '+type+'.');
 const notification=await sendAdminEmail({
  subject:'New KIN service request: '+type,
  text:'A client submitted a new service request.\n\nName: '+user.full_name+'\nEmail: '+user.email+'\nPhone: '+(user.phone||'')+'\nRequest: '+type+'\nLocation: '+location+'\nBudget: '+(budget??'Not supplied')+'\n\nDescription:\n'+description,
  replyTo:user.email
 });
 return json({ok:true,id,status:'new',email_sent:notification.sent},201);
}
export async function onRequestGet({request,env}){
 const user=await currentUser(request,env);if(!user)return json({error:'Please sign in.'},401);
 const rows=await env.DB.prepare('SELECT id,request_type,description,location,budget,status,assigned_to,created_at FROM service_requests WHERE user_id=? ORDER BY created_at DESC LIMIT 100').bind(user.id).all();
 return json({requests:rows.results||[]});
}
