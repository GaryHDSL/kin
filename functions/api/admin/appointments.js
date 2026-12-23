import {json,currentUser} from '../../_lib/auth.js';

const STATUSES=new Set(['scheduled','confirmed','completed','cancelled','no_show']);

export async function onRequestPut({request,env}){
 const admin=await currentUser(request,env);
 if(admin?.role!=='admin')return json({error:'Administrator access required.'},403);
 let data;try{data=await request.json();}catch{return json({error:'Invalid request.'},400);}
 const id=String(data.id||'').trim(),status=String(data.status||'').trim(),agentId=String(data.agent_id||'').trim();
 if(!id||!STATUSES.has(status))return json({error:'Choose a valid appointment status.'},400);
 if(agentId){const agent=await env.DB.prepare("SELECT id FROM users WHERE id=? AND role='agent' AND status='active'").bind(agentId).first();if(!agent)return json({error:'Select an active agent.'},400);}
 const scheduledAt=data.scheduled_at?new Date(data.scheduled_at):null;
 if(scheduledAt&&Number.isNaN(scheduledAt.getTime()))return json({error:'Enter a valid viewing date and time.'},400);
 const result=await env.DB.prepare('UPDATE appointments SET status=?,agent_id=COALESCE(?,agent_id),scheduled_at=COALESCE(?,scheduled_at),notes=COALESCE(?,notes),updated_at=now() WHERE id=? RETURNING id,status,agent_id,scheduled_at').bind(status,agentId||null,scheduledAt?.toISOString()||null,Object.hasOwn(data,'notes')?String(data.notes||'').trim().slice(0,2000):null,id).first();
 if(!result)return json({error:'Appointment not found.'},404);
 await env.DB.prepare("INSERT INTO audit_logs(id,actor_user_id,action,entity_type,entity_id,details) VALUES(?,?, 'update','appointment',?,?::jsonb)").bind(crypto.randomUUID(),admin.id,id,JSON.stringify({status,agent_id:agentId||null,scheduled_at:scheduledAt?.toISOString()||null})).run();
 return json({ok:true,appointment:result});
}
