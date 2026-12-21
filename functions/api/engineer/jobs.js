import {json,currentUser} from '../../_lib/auth.js';
export async function onRequestGet({request,env}){
 const user=await currentUser(request,env);if(!user)return json({error:'Please sign in.'},401);
 if(!['engineer','admin'].includes(user.role))return json({error:'Engineer access required.'},403);
 const rows=await env.DB.prepare(user.role==='admin'?'SELECT j.*,u.full_name AS engineer_name FROM engineering_jobs j LEFT JOIN users u ON u.id=j.assigned_engineer_id ORDER BY j.created_at DESC LIMIT 200':'SELECT * FROM engineering_jobs WHERE status=\'open\' OR assigned_engineer_id=? ORDER BY created_at DESC LIMIT 200').bind(...(user.role==='admin'?[]:[user.id])).all();
 return json({jobs:rows.results||[]});
}
export async function onRequestPost({request,env}){
 const user=await currentUser(request,env);if(user?.role!=='admin')return json({error:'Administrator access required.'},403);
 let d;try{d=await request.json();}catch{return json({error:'Invalid request.'},400);}
 const title=String(d.title||'').trim(),amount=Number(d.agreed_amount||0);
 if(title.length<4||!Number.isFinite(amount)||amount<0)return json({error:'Enter a job title and a valid amount.'},400);
 const id=crypto.randomUUID();
 await env.DB.prepare("INSERT INTO engineering_jobs(id,title,description,location,job_type,agreed_amount,created_by) VALUES(?,?,?,?,?,?,?)").bind(id,title,String(d.description||''),String(d.location||''),String(d.job_type||'engineering'),amount,user.id).run();
 return json({ok:true,id},201);
}
export async function onRequestPatch({request,env}){
 const user=await currentUser(request,env);if(!user||!['engineer','admin'].includes(user.role))return json({error:'Engineer access required.'},403);
 let d;try{d=await request.json();}catch{return json({error:'Invalid request.'},400);}
 const id=String(d.id||''),action=String(d.action||'');
 if(!id)return json({error:'Job ID required.'},400);
 if(action==='accept'&&user.role==='engineer'){
  const row=await env.DB.prepare("UPDATE engineering_jobs SET status='assigned',assigned_engineer_id=?,assigned_at=now(),updated_at=now() WHERE id=? AND status='open' AND assigned_engineer_id IS NULL RETURNING id").bind(user.id,id).first();
  if(!row)return json({error:'This job has already been accepted or is no longer available.'},409);
  await env.DB.prepare("INSERT INTO job_assignment_events(id,job_id,engineer_id,action,actor_user_id) VALUES(?,?,?,'accepted',?)").bind(crypto.randomUUID(),id,user.id,user.id).run();
  return json({ok:true,status:'assigned'});
 }
 if(action==='complete'&&user.role==='engineer'){
  const row=await env.DB.prepare("UPDATE engineering_jobs SET status='completed',updated_at=now() WHERE id=? AND assigned_engineer_id=? AND status IN ('assigned','in_progress') RETURNING id").bind(id,user.id).first();
  if(!row)return json({error:'Only the assigned engineer can complete this job.'},403);
  await env.DB.prepare("INSERT INTO job_assignment_events(id,job_id,engineer_id,action,actor_user_id) VALUES(?,?,?,'completed',?)").bind(crypto.randomUUID(),id,user.id,user.id).run();
  return json({ok:true,status:'completed'});
 }
 if(action==='reassign'&&user.role==='admin'){
  const engineerId=String(d.engineer_id||'');
  const engineer=await env.DB.prepare("SELECT id FROM users WHERE id=? AND role='engineer' AND status='active'").bind(engineerId).first();
  if(!engineer)return json({error:'Select an active engineer.'},400);
  const prior=await env.DB.prepare('SELECT assigned_engineer_id FROM engineering_jobs WHERE id=?').bind(id).first();
  if(!prior)return json({error:'Job not found.'},404);
  await env.DB.prepare("UPDATE engineering_jobs SET assigned_engineer_id=?,status='assigned',assigned_at=now(),updated_at=now() WHERE id=?").bind(engineerId,id).run();
  await env.DB.prepare("INSERT INTO job_assignment_events(id,job_id,engineer_id,action,actor_user_id,notes) VALUES(?,?,?,'reassigned',?,?)").bind(crypto.randomUUID(),id,engineerId,user.id,'Authorised reassignment from '+String(prior.assigned_engineer_id||'unassigned')).run();
  return json({ok:true,status:'assigned'});
 }
 return json({error:'Action not permitted.'},403);
}
