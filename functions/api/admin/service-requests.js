import {json,currentUser} from '../../_lib/auth.js';
export async function onRequestPut({request,env}){
 const admin=await currentUser(request,env);if(admin?.role!=='admin')return json({error:'Administrator access required.'},403);
 let d;try{d=await request.json();}catch{return json({error:'Invalid request.'},400);}
 const id=String(d.id||''),status=String(d.status||'reviewing'),assigned=String(d.assigned_to||'');
 if(!id||!['new','reviewing','quoted','in_progress','completed','cancelled'].includes(status))return json({error:'Choose a valid request status.'},400);
 if(assigned){const engineer=await env.DB.prepare("SELECT id FROM users WHERE id=? AND role='engineer' AND status='active'").bind(assigned).first();if(!engineer)return json({error:'Select an active engineer.'},400);}
 const row=await env.DB.prepare('UPDATE service_requests SET status=?,assigned_to=?,updated_at=now() WHERE id=? RETURNING id,user_id').bind(status,assigned||null,id).first();
 if(!row)return json({error:'Client request not found.'},404);
 await env.DB.prepare("INSERT INTO audit_logs(id,actor_user_id,action,entity_type,entity_id,details) VALUES(?,?,?,?,?,?::jsonb)").bind(crypto.randomUUID(),admin.id,'update','service_request',id,JSON.stringify({status,assigned_to:assigned||null})).run();
 await env.DB.prepare("INSERT INTO notifications(id,user_id,title,message,channel,status,link_url) VALUES(?,?,?,?,'in_app','unread','client-dashboard.html')").bind(crypto.randomUUID(),row.user_id,'Your PLACE 2 FIND PROPERTIES request was updated','Your service request status is now '+status+'.').run();
 return json({ok:true,status});
}
