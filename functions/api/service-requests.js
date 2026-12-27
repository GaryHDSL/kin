import {json,currentUser} from '../_lib/auth.js';
import {notifyAdmins} from '../_lib/notifications.js';
import {sendAdminEmail} from '../_lib/email.js';

// Client project requests are stored in the existing Cloudflare D1 enquiries
// table. This keeps the client form and administrator Enquiries workspace on
// the same source of truth without relying on a service_requests table that
// is not present in the live KIN D1 schema.
export async function onRequestPost({request,env}){
 const user=await currentUser(request,env);
 if(!user)return json({error:'Please sign in to submit a project enquiry.'},401);
 let d;try{d=await request.json();}catch{return json({error:'Invalid request.'},400);}
 const type=String(d.request_type||d.subject||'').trim().slice(0,180);
 const description=String(d.description||d.message||'').trim();
 const location=String(d.location||'').trim().slice(0,300);
 const budgetText=String(d.budget||'').trim();
 const budget=budgetText?Number(budgetText.replace(/[^0-9.]/g,'')):null;
 if(!type||description.length<5||description.length>8000||!Number.isFinite(budget??0)||budget!==null&&budget<0){
  return json({error:'Choose at least one request type and provide a description of at least 5 characters. Check the budget amount.'},400);
 }
 const id=crypto.randomUUID();
 const details=[
  description,
  location?'Preferred area / property address: '+location:'',
  budget!==null?'Estimated budget: R'+budget.toLocaleString('en-ZA'):'',
 ].filter(Boolean).join('\n');
 try{
  await env.DB.prepare('INSERT INTO enquiries(id,user_id,full_name,email,phone,subject,message,status) VALUES(?,?,?,?,?,?,?,?)')
   .bind(id,user.id,user.full_name,user.email,user.phone||'',type,details,'new').run();
 }catch(error){
  console.error('Client project enquiry D1 insert failed:',error?.message||error);
  return json({error:'Your project enquiry could not be saved. Please try again.'},500);
 }
 try{await notifyAdmins(env.DB,'New client project enquiry',user.full_name+' submitted: '+type+'.');}
 catch(error){console.error('Project enquiry admin notification failed:',error?.message||error);}
 let emailSent=false;
 try{
  const result=await sendAdminEmail({env,
   subject:'New KIN project enquiry: '+type,
   text:'A client submitted a new project enquiry.\n\nName: '+user.full_name+'\nEmail: '+user.email+'\nPhone: '+(user.phone||'')+'\nRequest: '+type+'\nLocation: '+location+'\nBudget: '+(budget!==null?'R'+budget:'Not supplied')+'\n\nDescription:\n'+description,
   replyTo:user.email
  });
  emailSent=!!result.sent;
 }catch(error){console.error('Project enquiry admin email failed:',error?.message||error);}
 return json({ok:true,id,status:'new',email_sent:emailSent},201);
}

export async function onRequestGet({request,env}){
 const user=await currentUser(request,env);
 if(!user)return json({error:'Please sign in.'},401);
 try{
  const rows=await env.DB.prepare("SELECT id,subject AS request_type,message AS description,'' AS location,NULL AS budget,status,created_at FROM enquiries WHERE user_id=? AND subject IS NOT NULL ORDER BY created_at DESC LIMIT 100").bind(user.id).all();
  return json({requests:rows.results||[]});
 }catch(error){
  console.error('Client project enquiries D1 read failed:',error?.message||error);
  return json({error:'Your project enquiries could not be loaded.'},500);
 }
}
