import {json,currentUser} from '../../_lib/auth.js';

const STATUSES=new Set(['new','reviewing','responded','closed']);

export async function onRequestGet({request,env}){
 const agent=await currentUser(request,env);
 if(!agent)return json({error:'Please sign in.'},401);
 if(agent.role!=='agent'||agent.status!=='active')return json({error:'Approved agent access required.'},403);
 const rows=await env.DB.prepare("SELECT e.id,e.property_id,e.full_name,e.email,e.phone,e.subject,e.message,e.status,e.follow_up_at,e.created_at,p.title AS property_title FROM enquiries e LEFT JOIN properties p ON p.id=e.property_id WHERE e.assigned_agent_id=? ORDER BY e.follow_up_at NULLS LAST,e.created_at DESC LIMIT 200").bind(agent.id).all();
 return json({enquiries:rows.results||[]});
}

export async function onRequestPatch({request,env}){
 const agent=await currentUser(request,env);
 if(!agent)return json({error:'Please sign in.'},401);
 if(agent.role!=='agent'||agent.status!=='active')return json({error:'Approved agent access required.'},403);
 let data;try{data=await request.json();}catch{return json({error:'Invalid request.'},400);}
 const id=String(data.id||'').trim(),status=String(data.status||'').trim();
 if(!id||!STATUSES.has(status))return json({error:'Choose a valid enquiry status.'},400);
 const followUpAt=data.follow_up_at?new Date(data.follow_up_at):null;
 if(followUpAt&&Number.isNaN(followUpAt.getTime()))return json({error:'Enter a valid follow-up date.'},400);
 const result=await env.DB.prepare('UPDATE enquiries SET status=?,follow_up_at=?,updated_at=now() WHERE id=? AND assigned_agent_id=? RETURNING id,user_id,status,follow_up_at').bind(status,followUpAt?.toISOString()||null,id,agent.id).first();
 if(!result)return json({error:'This enquiry is not assigned to your agent account.'},403);
 await env.DB.prepare("INSERT INTO audit_logs(id,actor_user_id,action,entity_type,entity_id,details) VALUES(?,?, 'update','enquiry',?,?::jsonb)").bind(crypto.randomUUID(),agent.id,id,JSON.stringify({status,follow_up_at:followUpAt?.toISOString()||null})).run();
 if(result.user_id)await env.DB.prepare("INSERT INTO notifications(id,user_id,title,message,channel,status,link_url) VALUES(?,?, 'Your property enquiry was updated', ?, 'in_app','unread','client-dashboard.html')").bind(crypto.randomUUID(),result.user_id,'Your enquiry status is now '+status+'.').run();
 return json({ok:true,enquiry:result});
}
