import {json,currentUser} from '../../_lib/auth.js';

const STATUSES=new Set(['scheduled','confirmed','completed','cancelled','no_show']);
const dateValue=value=>{if(!value)return null;const date=new Date(value);return Number.isNaN(date.getTime())?null:date;};

export async function onRequestGet({request,env}){
 const agent=await currentUser(request,env);
 if(!agent)return json({error:'Please sign in.'},401);
 if(agent.role!=='agent'||agent.status!=='active')return json({error:'Approved agent access required.'},403);
 const rows=await env.DB.prepare('SELECT a.id,a.enquiry_id,a.property_id,a.scheduled_at,a.status,a.notes,a.created_at,e.full_name AS client_name,e.email AS client_email,e.phone AS client_phone,e.subject,p.title AS property_title FROM appointments a LEFT JOIN enquiries e ON e.id=a.enquiry_id LEFT JOIN properties p ON p.id=a.property_id WHERE a.agent_id=? ORDER BY a.scheduled_at DESC LIMIT 200').bind(agent.id).all();
 return json({appointments:rows.results||[]});
}

export async function onRequestPost({request,env}){
 const agent=await currentUser(request,env);
 if(!agent)return json({error:'Please sign in.'},401);
 if(agent.role!=='agent'||agent.status!=='active')return json({error:'Approved agent access required.'},403);
 let data;try{data=await request.json();}catch{return json({error:'Invalid request.'},400);}
 const enquiryId=String(data.enquiry_id||'').trim(),scheduledAt=dateValue(data.scheduled_at),notes=String(data.notes||'').trim().slice(0,2000);
 if(!enquiryId||!scheduledAt)return json({error:'Choose an assigned enquiry and a valid viewing date and time.'},400);
 const enquiry=await env.DB.prepare('SELECT id,user_id,property_id FROM enquiries WHERE id=? AND assigned_agent_id=?').bind(enquiryId,agent.id).first();
 if(!enquiry)return json({error:'This enquiry is not assigned to your account.'},403);
 const propertyId=String(data.property_id||enquiry.property_id||'').trim()||null;
 if(propertyId){const property=await env.DB.prepare("SELECT id FROM properties WHERE id=? AND status='published'").bind(propertyId).first();if(!property)return json({error:'Choose a published property for this viewing.'},400);}
 const id=crypto.randomUUID();
 await env.DB.prepare("INSERT INTO appointments(id,enquiry_id,property_id,agent_id,scheduled_at,status,notes,created_by) VALUES(?,?,?,?,?,'scheduled',?,?)").bind(id,enquiryId,propertyId,agent.id,scheduledAt.toISOString(),notes,agent.id).run();
 if(enquiry.user_id)await env.DB.prepare("INSERT INTO notifications(id,user_id,title,message,channel,status,link_url) VALUES(?,?, 'Property viewing scheduled', ?, 'in_app','unread','client-dashboard.html')").bind(crypto.randomUUID(),enquiry.user_id,'A property viewing has been scheduled for '+scheduledAt.toLocaleString('en-ZA')+'.').run();
 await env.DB.prepare("INSERT INTO audit_logs(id,actor_user_id,action,entity_type,entity_id,details) VALUES(?,?, 'create','appointment',?,?::jsonb)").bind(crypto.randomUUID(),agent.id,id,JSON.stringify({enquiry_id:enquiryId,property_id:propertyId,scheduled_at:scheduledAt.toISOString()})).run();
 return json({ok:true,id,status:'scheduled'},201);
}

export async function onRequestPatch({request,env}){
 const agent=await currentUser(request,env);
 if(!agent)return json({error:'Please sign in.'},401);
 if(agent.role!=='agent'||agent.status!=='active')return json({error:'Approved agent access required.'},403);
 let data;try{data=await request.json();}catch{return json({error:'Invalid request.'},400);}
 const id=String(data.id||'').trim(),status=String(data.status||'').trim(),scheduledAt=dateValue(data.scheduled_at);
 if(!id||!STATUSES.has(status))return json({error:'Choose a valid appointment status.'},400);
 if(data.scheduled_at&&!scheduledAt)return json({error:'Enter a valid viewing date and time.'},400);
 const result=await env.DB.prepare('UPDATE appointments SET status=?,scheduled_at=COALESCE(?,scheduled_at),notes=COALESCE(?,notes),updated_at=now() WHERE id=? AND agent_id=? RETURNING id,enquiry_id,status,scheduled_at').bind(status,scheduledAt?.toISOString()||null,Object.hasOwn(data,'notes')?String(data.notes||'').trim().slice(0,2000):null,id,agent.id).first();
 if(!result)return json({error:'Appointment not found for this agent.'},404);
 await env.DB.prepare("INSERT INTO audit_logs(id,actor_user_id,action,entity_type,entity_id,details) VALUES(?,?, 'update','appointment',?,?::jsonb)").bind(crypto.randomUUID(),agent.id,id,JSON.stringify({status,scheduled_at:scheduledAt?.toISOString()||null})).run();
 return json({ok:true,appointment:result});
}
