import {json,currentUser} from '../_lib/auth.js';
import {sendAdminEmail} from '../_lib/email.js';

export async function onRequestGet({request,env}){
 const user=await currentUser(request,env);
 if(!user)return json({error:'Please sign in.'},401);
 const rows=await env.DB.prepare('SELECT id,display_name,project_title,testimonial,project_url,status,created_at FROM testimonials WHERE user_id=? ORDER BY created_at DESC LIMIT 50').bind(user.id).all();
 return json({testimonials:rows.results||[]});
}

export async function onRequestPost({request,env}){
 const user=await currentUser(request,env);
 if(!user)return json({error:'Please sign in to submit a testimonial.'},401);
 let d;try{d=await request.json();}catch{return json({error:'Invalid request.'},400);}
 const displayName=String(d.display_name||'').trim().slice(0,80);
 const projectTitle=String(d.project_title||'').trim().slice(0,120);
 const testimonial=String(d.testimonial||'').trim();
 const projectUrl=String(d.project_url||'').trim().slice(0,500);
 if(displayName.length<2||testimonial.length<10||testimonial.length>1500)return json({error:'Enter your name and a testimonial between 10 and 1,500 characters.'},400);
 if(projectUrl){
  try{const url=new URL(projectUrl);if(!['http:','https:'].includes(url.protocol))throw new Error();}
  catch{return json({error:'Enter a valid http or https project URL.'},400);}
 }
 const id=crypto.randomUUID();
 await env.DB.prepare("INSERT INTO testimonials(id,user_id,display_name,project_title,testimonial,project_url,status) VALUES(?,?,?,?,?,?,'pending')").bind(id,user.id,displayName,projectTitle,testimonial,projectUrl).run();
 const notification=await sendAdminEmail({env,
  subject:'New KIN testimonial for review',
  text:'A testimonial was submitted for review.\n\nName: '+displayName+'\nAccount: '+user.email+'\nProject: '+projectTitle+'\nProject URL: '+projectUrl+'\n\nTestimonial:\n'+testimonial,
  replyTo:user.email
 });
 return json({ok:true,id,status:'pending',email_sent:notification.sent},201);
}