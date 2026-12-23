import {json,currentUser} from '../../_lib/auth.js';

const ALLOWED_STATUSES=new Set(['new','reviewing','responded','closed']);

export async function onRequestPut({request,env}){
 const user=await currentUser(request,env);
 if(user?.role!=='admin')return json({error:'Administrator access required.'},403);
 let data;
 try{data=await request.json();}catch{return json({error:'Invalid request body.'},400);}
 const id=String(data.id||'').trim();
 const status=String(data.status||'').trim();
 if(!id||!ALLOWED_STATUSES.has(status))return json({error:'A valid enquiry ID and status are required.'},400);
 const assignedAgentId=String(data.assigned_agent_id||'').trim()||null;
 const followUpAt=data.follow_up_at?new Date(data.follow_up_at):null;
 if(followUpAt&&Number.isNaN(followUpAt.getTime()))return json({error:'Enter a valid follow-up date.'},400);
 if(assignedAgentId){const agent=await env.DB.prepare("SELECT id FROM users WHERE id=? AND role='agent' AND status='active'").bind(assignedAgentId).first();if(!agent)return json({error:'Select an active agent.'},400);}
 const prior=await env.DB.prepare('SELECT assigned_agent_id FROM enquiries WHERE id=?').bind(id).first();
 if(!prior)return json({error:'Customer enquiry not found.'},404);
 const result=await env.DB.prepare('UPDATE enquiries SET status=?,assigned_agent_id=?,follow_up_at=?,updated_at=now() WHERE id=? RETURNING id,status,assigned_agent_id,follow_up_at').bind(status,assignedAgentId,followUpAt?.toISOString()||null,id).first();
 if(!result)return json({error:'Customer enquiry not found.'},404);
 await env.DB.prepare("INSERT INTO audit_logs(id,actor_user_id,action,entity_type,entity_id,details) VALUES(?,?, 'update','enquiry',?,?::jsonb)").bind(crypto.randomUUID(),user.id,id,JSON.stringify({status,assigned_agent_id:assignedAgentId,follow_up_at:followUpAt?.toISOString()||null})).run();
 if(assignedAgentId&&prior.assigned_agent_id!==assignedAgentId)await env.DB.prepare("INSERT INTO notifications(id,user_id,title,message,channel,status,link_url) VALUES(?,?, 'Customer enquiry assigned', ?, 'in_app','unread','agent-dashboard.html')").bind(crypto.randomUUID(),assignedAgentId,'A customer enquiry was assigned to you.').run();
 return json({ok:true,enquiry:result});
}
