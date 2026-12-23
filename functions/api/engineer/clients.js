import {json,currentUser} from '../../_lib/auth.js';

const STATUSES=new Set(['new','reviewing','quoted','in_progress','completed','cancelled']);

export async function onRequestGet({request,env}){
 const user=await currentUser(request,env);
 if(!user)return json({error:'Please sign in.'},401);
 if(!['engineer','admin'].includes(user.role))return json({error:'Engineer access required.'},403);
 const rows=await env.DB.prepare(user.role==='admin'
  ? "SELECT r.id,r.request_type,r.description,r.location,r.budget,r.status,r.assigned_to,r.created_at,u.id AS client_id,u.full_name,u.email,u.phone FROM service_requests r JOIN users u ON u.id=r.user_id WHERE r.assigned_to IS NOT NULL ORDER BY r.updated_at DESC LIMIT 200"
  : "SELECT r.id,r.request_type,r.description,r.location,r.budget,r.status,r.assigned_to,r.created_at,u.id AS client_id,u.full_name,u.email,u.phone FROM service_requests r JOIN users u ON u.id=r.user_id WHERE r.assigned_to=? ORDER BY r.updated_at DESC LIMIT 100"
 ).bind(...(user.role==='admin'?[]:[user.id])).all();
 return json({clients:rows.results||[]});
}

export async function onRequestPatch({request,env}){
 const user=await currentUser(request,env);
 if(!user||user.role!=='engineer')return json({error:'Engineer access required.'},403);
 let data;try{data=await request.json();}catch{return json({error:'Invalid request.'},400);}
 const id=String(data.id||'').trim(),status=String(data.status||'').trim();
 if(!id||!STATUSES.has(status))return json({error:'Choose a valid client project status.'},400);
 const row=await env.DB.prepare('UPDATE service_requests SET status=?,updated_at=now() WHERE id=? AND assigned_to=? RETURNING id,user_id').bind(status,id,user.id).first();
 if(!row)return json({error:'This client request is not assigned to your account.'},403);
 await env.DB.prepare("INSERT INTO audit_logs(id,actor_user_id,action,entity_type,entity_id,details) VALUES(?,?, 'update','service_request',?,?::jsonb)").bind(crypto.randomUUID(),user.id,id,JSON.stringify({status})).run();
 await env.DB.prepare("INSERT INTO notifications(id,user_id,title,message,channel,status,link_url) VALUES(?,?,?,?,'in_app','unread','client-dashboard.html')").bind(crypto.randomUUID(),row.user_id,'Your project progress was updated','Your assigned engineer updated your project status to '+status.replace('_',' ')+'.').run();
 return json({ok:true,id,status});
}
