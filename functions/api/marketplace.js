import {json,currentUser} from '../_lib/auth.js';
import {notifyAdmins} from '../_lib/notifications.js';
import {sendAdminEmail} from '../_lib/email.js';

const clean=(value,max=5000)=>String(value??'').trim().slice(0,max);
const activeUser=async(request,env)=>{const user=await currentUser(request,env);return user?.status==='active'?user:null;};

export async function onRequestGet({request,env}){
 const user=await activeUser(request,env);if(!user)return json({error:'Please sign in to use Leads & Jobs.'},401);
 const url=new URL(request.url),kind=url.searchParams.get('kind')||'opportunities';
 if(kind==='opportunities'){
  const search=clean(url.searchParams.get('q'),120),industry=clean(url.searchParams.get('industry'),80),contract=clean(url.searchParams.get('contract_type'),80),location=clean(url.searchParams.get('location'),120),budget=clean(url.searchParams.get('budget'),120);
  const rows=await env.DB.prepare("SELECT o.id,o.posted_by,o.title,o.industry,o.category,o.description,o.skills,o.location,o.contract_type,o.budget,o.application_deadline,o.status,o.created_at,u.full_name AS poster_name,u.email AS poster_email,COALESCE(p.company_name,'') AS company_name FROM marketplace_opportunities o JOIN users u ON u.id=o.posted_by LEFT JOIN marketplace_profiles p ON p.user_id=o.posted_by WHERE (o.status='approved' OR o.posted_by=?) AND (?='' OR concat_ws(' ',o.title,o.industry,o.category,o.skills,o.location) ILIKE ?) AND (?='' OR o.industry ILIKE ?) AND (?='' OR o.contract_type ILIKE ?) AND (?='' OR o.location ILIKE ?) AND (?='' OR o.budget ILIKE ?) ORDER BY o.created_at DESC LIMIT 200")
   .bind(user.id,search,'%'+search+'%',industry,'%'+industry+'%',contract,'%'+contract+'%',location,'%'+location+'%',budget,'%'+budget+'%').all();
  const apps=await env.DB.prepare('SELECT opportunity_id,status FROM opportunity_applications WHERE applicant_id=?').bind(user.id).all();
  return json({opportunities:rows.results||[],applications:apps.results||[]});
 }
 if(kind==='applications'){
  const sql=user.role==='admin'?"SELECT a.id,a.applicant_id,a.opportunity_id,a.message,a.status,a.created_at,o.title,o.posted_by,u.full_name AS applicant_name,u.email AS applicant_email FROM opportunity_applications a JOIN marketplace_opportunities o ON o.id=a.opportunity_id JOIN users u ON u.id=a.applicant_id ORDER BY a.created_at DESC LIMIT 500":"SELECT a.id,a.applicant_id,a.opportunity_id,a.message,a.status,a.created_at,o.title,o.posted_by,u.full_name AS applicant_name,u.email AS applicant_email FROM opportunity_applications a JOIN marketplace_opportunities o ON o.id=a.opportunity_id JOIN users u ON u.id=a.applicant_id WHERE a.applicant_id=? OR o.posted_by=? ORDER BY a.created_at DESC LIMIT 300";
  const rows=await env.DB.prepare(sql).bind(...(user.role==='admin'?[]:[user.id,user.id])).all();return json({applications:rows.results||[]});
 }
 if(kind==='lead-requests'){
  if(user.role==='admin'){const rows=await env.DB.prepare('SELECT l.*,u.full_name AS account_name FROM lead_requests l JOIN users u ON u.id=l.requested_by ORDER BY l.created_at DESC LIMIT 200').all();return json({requests:rows.results||[]});}
  const rows=await env.DB.prepare('SELECT * FROM lead_requests WHERE requested_by=? ORDER BY created_at DESC LIMIT 100').bind(user.id).all();return json({requests:rows.results||[]});
 }
 if(kind==='company-leads'){
  const rows=await env.DB.prepare("SELECT c.*,r.company_name,r.requested_by FROM company_leads c JOIN lead_requests r ON r.id=c.lead_request_id WHERE r.requested_by=? ORDER BY c.created_at DESC LIMIT 300").bind(user.id).all();return json({leads:rows.results||[]});
 }
 if(kind==='profiles'){
  const q=clean(url.searchParams.get('q'),120);const rows=await env.DB.prepare("SELECT p.user_id,p.company_name,p.contact_person,p.industry,p.services,p.location,p.service_areas,p.bio,u.email FROM marketplace_profiles p JOIN users u ON u.id=p.user_id WHERE (?='' OR concat_ws(' ',p.company_name,p.contact_person,p.industry,p.services,p.location,p.service_areas) ILIKE ?) ORDER BY p.updated_at DESC LIMIT 100").bind(q,'%'+q+'%').all();return json({profiles:rows.results||[]});
 }
 if(kind==='my-profile'){const profile=await env.DB.prepare('SELECT * FROM marketplace_profiles WHERE user_id=?').bind(user.id).first();return json({profile});}
 if(kind==='notifications'){const rows=await env.DB.prepare('SELECT id,title,message,status,created_at FROM notifications WHERE user_id=? ORDER BY created_at DESC LIMIT 100').bind(user.id).all();return json({notifications:rows.results||[]});}
 if(kind==='reports'){if(user.role!=='admin')return json({error:'Administrator access required.'},403);const rows=await env.DB.prepare('SELECT r.*,o.title,u.full_name AS reporter_name FROM marketplace_reports r JOIN marketplace_opportunities o ON o.id=r.opportunity_id JOIN users u ON u.id=r.reported_by ORDER BY r.created_at DESC LIMIT 300').all();return json({reports:rows.results||[]});}
 return json({error:'Unknown marketplace view.'},400);
}

export async function onRequestPost({request,env}){
 const user=await activeUser(request,env);if(!user)return json({error:'Please sign in to submit.'},401);
 let d;try{d=await request.json();}catch{return json({error:'Invalid request.'},400);}
 const action=clean(d.action,40);
 if(action==='profile'){
  const values=[clean(d.company_name,160),clean(d.contact_person||user.full_name,120),clean(d.phone||user.phone,40),clean(d.industry,100),clean(d.services,1500),clean(d.location,160),clean(d.service_areas,1000),clean(d.target_customers,1000),clean(d.bio,1500)];
  if(!values[3]||!values[4]||!values[5])return json({error:'Enter your industry, services and company location.'},400);
  await env.DB.prepare('INSERT INTO marketplace_profiles(user_id,company_name,contact_person,phone,industry,services,location,service_areas,target_customers,bio) VALUES(?,?,?,?,?,?,?,?,?,?) ON CONFLICT(user_id) DO UPDATE SET company_name=EXCLUDED.company_name,contact_person=EXCLUDED.contact_person,phone=EXCLUDED.phone,industry=EXCLUDED.industry,services=EXCLUDED.services,location=EXCLUDED.location,service_areas=EXCLUDED.service_areas,target_customers=EXCLUDED.target_customers,bio=EXCLUDED.bio,updated_at=now()').bind(user.id,...values).run();return json({ok:true});
 }
 if(action==='opportunity'){
  if(!['client','agent','admin'].includes(user.role))return json({error:'Client or company access is required to post an opportunity.'},403);
  const title=clean(d.title,140),industry=clean(d.industry||d.category,100),category=clean(d.category,100),description=clean(d.description,5000),location=clean(d.location,160),contract=clean(d.contract_type||'Contract',80),deadline=clean(d.application_deadline,10);
  if(title.length<4||industry.length<2||description.length<20||!location)return json({error:'Enter a title, industry, location and description of at least 20 characters.'},400);
  if(deadline&&(!/^\d{4}-\d{2}-\d{2}$/.test(deadline)||Number.isNaN(Date.parse(deadline))))return json({error:'Enter a valid application deadline.'},400);
  const id=crypto.randomUUID();await env.DB.prepare('INSERT INTO marketplace_opportunities(id,posted_by,title,industry,category,description,skills,location,contract_type,budget,application_deadline,status) VALUES(?,?,?,?,?,?,?,?,?,?,?,?)').bind(id,user.id,title,industry,category,description,clean(d.skills,1200),location,contract,clean(d.budget,120),deadline||null,user.role==='admin'?'approved':'pending').run();
  await notifyAdmins(env.DB,'Marketplace opportunity awaiting review',user.full_name+' posted “'+title+'”.');return json({ok:true,id,status:user.role==='admin'?'approved':'pending'},201);
 }
 if(action==='apply'){
  if(!['client','engineer','agent'].includes(user.role))return json({error:'Client, engineer or property agent accounts can apply to opportunities.'},403);
  const opportunityId=clean(d.opportunity_id,80),row=await env.DB.prepare("SELECT id,posted_by FROM marketplace_opportunities WHERE id=? AND status='approved'").bind(opportunityId).first();if(!row)return json({error:'Opportunity not found or not open.'},404);if(row.posted_by===user.id)return json({error:'You cannot apply to your own opportunity.'},409);
  const id=crypto.randomUUID();try{await env.DB.prepare('INSERT INTO opportunity_applications(id,opportunity_id,applicant_id,message) VALUES(?,?,?,?)').bind(id,row.id,user.id,clean(d.message,2500)).run();}catch(error){if(String(error?.code)==='23505')return json({error:'You have already applied to this opportunity.'},409);throw error;}
  await env.DB.prepare("INSERT INTO notifications(id,user_id,title,message,channel,status,link_url) VALUES(?,?, 'New opportunity application', ?, 'in_app','unread','/leads-jobs.html')").bind(crypto.randomUUID(),row.posted_by,user.full_name+' applied to an opportunity you posted.').run();return json({ok:true,id,status:'submitted'},201);
 }
 if(action==='report'){
  const opportunityId=clean(d.opportunity_id,80),reason=clean(d.reason,1200);if(reason.length<10)return json({error:'Describe why this opportunity should be reviewed.'},400);
  const row=await env.DB.prepare('SELECT id FROM marketplace_opportunities WHERE id=?').bind(opportunityId).first();if(!row)return json({error:'Opportunity not found.'},404);
  const id=crypto.randomUUID();try{await env.DB.prepare('INSERT INTO marketplace_reports(id,opportunity_id,reported_by,reason) VALUES(?,?,?,?)').bind(id,row.id,user.id,reason).run();}catch(error){if(String(error?.code)==='23505')return json({error:'You have already reported this opportunity.'},409);throw error;}
  await notifyAdmins(env.DB,'Marketplace opportunity reported','A user reported an opportunity for administrator review.');return json({ok:true,id,status:'new'},201);
 }
 if(action==='lead-request'){
  const company=clean(d.company_name,160),contact=clean(d.contact_person,120),email=clean(d.email,254).toLowerCase(),phone=clean(d.phone,40),industry=clean(d.industry,100),services=clean(d.services,1500),location=clean(d.location,160),areas=clean(d.service_areas,1000),targets=clean(d.target_customers,1000),types=clean(d.opportunity_types,1000),description=clean(d.description,3000);
  if(company.length<2||contact.length<2||!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)||!industry||!services||!location||!targets||description.length<20)return json({error:'Complete company, contact, email, industry, services, location, target customers and a description of at least 20 characters.'},400);
  const id=crypto.randomUUID();await env.DB.prepare('INSERT INTO lead_requests(id,requested_by,company_name,contact_person,email,phone,industry,services,location,service_areas,target_customers,opportunity_types,description) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)').bind(id,user.id,company,contact,email,phone,industry,services,location,areas,targets,types,description).run();
  await notifyAdmins(env.DB,'Company lead request submitted',company+' requested business leads.');const mail=await sendAdminEmail({env,subject:'KIN company lead request: '+company,text:'Company: '+company+'\nContact: '+contact+'\nEmail: '+email+'\nPhone: '+phone+'\nIndustry: '+industry+'\nServices: '+services+'\nLocation: '+location+'\nTarget customers: '+targets+'\nOpportunity types: '+types+'\n\nRequest:\n'+description,replyTo:email});return json({ok:true,id,status:'pending',email_sent:mail.sent},201);
 }
 return json({error:'Unknown marketplace action.'},400);
}

export async function onRequestPatch({request,env}){
 const user=await activeUser(request,env);if(!user)return json({error:'Please sign in.'},401);let d;try{d=await request.json();}catch{return json({error:'Invalid request.'},400);}
 const id=clean(d.id,80),kind=clean(d.kind,40),status=clean(d.status,40);if(!id)return json({error:'Record ID required.'},400);
 if(kind==='opportunity'){
  if(user.role!=='admin'||!['approved','rejected','closed'].includes(status))return json({error:'Administrator review access required.'},403);
  const row=await env.DB.prepare('UPDATE marketplace_opportunities SET status=?,updated_at=now() WHERE id=? RETURNING posted_by,title').bind(status,id).first();if(!row)return json({error:'Opportunity not found.'},404);
  await env.DB.prepare("INSERT INTO notifications(id,user_id,title,message,channel,status,link_url) VALUES(?,?,?,?, 'in_app','unread','/leads-jobs.html')").bind(crypto.randomUUID(),row.posted_by,'Opportunity '+status,'Your opportunity “'+row.title+'” was '+status+'.').run();
  await env.DB.prepare('INSERT INTO audit_logs(id,actor_user_id,action,entity_type,entity_id) VALUES(?,?,?,?,?)').bind(crypto.randomUUID(),user.id,status,'marketplace_opportunity',id).run();return json({ok:true,status});
 }
 if(kind==='application'){
  if(!['submitted','reviewing','shortlisted','rejected','accepted','withdrawn'].includes(status))return json({error:'Invalid application status.'},400);
  const row=await env.DB.prepare('SELECT a.applicant_id,a.opportunity_id,o.posted_by,o.title FROM opportunity_applications a JOIN marketplace_opportunities o ON o.id=a.opportunity_id WHERE a.id=?').bind(id).first();if(!row)return json({error:'Application not found.'},404);
  if(user.role!=='admin'&&user.id!==row.applicant_id&&user.id!==row.posted_by)return json({error:'You cannot manage this application.'},403);
  await env.DB.prepare('UPDATE opportunity_applications SET status=?,updated_at=now() WHERE id=?').bind(status,id).run();const notify=user.id===row.applicant_id?row.posted_by:row.applicant_id;
  await env.DB.prepare("INSERT INTO notifications(id,user_id,title,message,channel,status,link_url) VALUES(?,?, 'Application update', ?, 'in_app','unread','/leads-jobs.html')").bind(crypto.randomUUID(),notify,'Application for “'+row.title+'” is now '+status+'.').run();return json({ok:true,status});
 }
 if(kind==='lead-request'){
  const allowed=['New','Contacted','In Discussion','Won','Lost'];if(!allowed.includes(status))return json({error:'Choose a valid lead status.'},400);
  const row=await env.DB.prepare('SELECT requested_by FROM lead_requests WHERE id=?').bind(id).first();if(!row)return json({error:'Lead request not found.'},404);if(user.role!=='admin'&&row.requested_by!==user.id)return json({error:'You cannot manage this lead request.'},403);
  await env.DB.prepare('UPDATE company_leads SET status=?,updated_at=now() WHERE id=? AND lead_request_id=?').bind(status,clean(d.lead_id,80),id).run();return json({ok:true,status});
 }
 if(kind==='lead-review'){
  if(user.role!=='admin'||!['approved','rejected','closed'].includes(status))return json({error:'Administrator review access required.'},403);
  const row=await env.DB.prepare('UPDATE lead_requests SET status=?,updated_at=now() WHERE id=? RETURNING requested_by,company_name').bind(status,id).first();if(!row)return json({error:'Lead request not found.'},404);
  await env.DB.prepare('INSERT INTO audit_logs(id,actor_user_id,action,entity_type,entity_id) VALUES(?,?,?,?,?)').bind(crypto.randomUUID(),user.id,status,'lead_request',id).run();
  await env.DB.prepare("INSERT INTO notifications(id,user_id,title,message,channel,status,link_url) VALUES(?,?,?,?, 'in_app','unread','/leads-jobs.html')").bind(crypto.randomUUID(),row.requested_by,'Lead request '+status,'Your company lead request for '+row.company_name+' was '+status+'.').run();return json({ok:true,status});
 }
 if(kind==='report'){
  if(user.role!=='admin'||!['reviewed','actioned'].includes(status))return json({error:'Administrator review access required.'},403);
  const row=await env.DB.prepare('UPDATE marketplace_reports SET status=?,reviewed_by=?,reviewed_at=now() WHERE id=? RETURNING opportunity_id').bind(status,user.id,id).first();if(!row)return json({error:'Report not found.'},404);
  await env.DB.prepare('INSERT INTO audit_logs(id,actor_user_id,action,entity_type,entity_id) VALUES(?,?,?,?,?)').bind(crypto.randomUUID(),user.id,status,'marketplace_report',id).run();return json({ok:true,status});
 }
 return json({error:'Unknown marketplace record type.'},400);
}
