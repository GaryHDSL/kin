import {json,currentUser} from '../../_lib/auth.js';
export async function onRequestGet({request,env}){
 const user=await currentUser(request,env);if(!user)return json({error:'Please sign in.'},401);
 if(!['engineer','admin'].includes(user.role))return json({error:'Engineer access required.'},403);
 const rows=await env.DB.prepare(user.role==='admin'?'SELECT j.*,u.full_name AS engineer_name,cu.full_name AS creator_name,cu.email AS creator_email FROM engineering_jobs j LEFT JOIN users u ON u.id=j.assigned_engineer_id LEFT JOIN users cu ON cu.id=j.created_by ORDER BY j.created_at DESC LIMIT 200':'SELECT * FROM engineering_jobs WHERE status=\\'open\\' OR assigned_engineer_id=? ORDER BY created_at DESC LIMIT 200').bind(...(user.role==='admin'?[]:[user.id])).all();
 const ids=(rows.results||[]).map(job=>job.id);let updates=[];
 if(ids.length){const marks=ids.map((_,i)=>'$'+(i+1)).join(',');const result=await env.DB.pool.query('SELECT p.*,u.full_name AS author_name FROM engineering_job_updates p LEFT JOIN users u ON u.id=p.created_by WHERE p.job_id IN ('+marks+') ORDER BY p.created_at DESC',ids);updates=result.rows||[];}
 return json({jobs:rows.results||[],updates});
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
 if(['start','update_progress','complete'].includes(action)&&user.role==='engineer'){
  const job=await env.DB.prepare('SELECT id,status,progress_percent FROM engineering_jobs WHERE id=? AND assigned_engineer_id=?').bind(id,user.id).first();
  if(!job)return json({error:'Only the assigned engineer can update this job.'},403);
  if(['completed','cancelled'].includes(job.status))return json({error:'This job is already closed.'},409);
  const work=String(d.work_completed||'').trim(),outstanding=String(d.outstanding_tasks||'').trim(),issues=String(d.issues||'').trim(),delay=String(d.delay_reason||'').trim(),next=String(d.next_action||'').trim(),notes=String(d.notes||'').trim();
  if(action==='update_progress'&&!work&&!outstanding&&!issues&&!delay&&!next&&!notes)return json({error:'Enter a progress update before saving.'},400);
  if(action==='complete'&&!work&&!notes)return json({error:'Enter the completion summary before completing this job.'},400);
  const percent=action==='complete'?100:Math.max(0,Math.min(99,Math.round(Number(d.progress_percent??job.progress_percent??0))));
  const status=action==='complete'?'completed':(action==='start'||job.status==='assigned'?'in_progress':job.status);
  await env.DB.prepare("UPDATE engineering_jobs SET status=?,progress_percent=?,started_at=CASE WHEN ? IN ('in_progress','completed') THEN COALESCE(started_at,now()) ELSE started_at END,completed_at=CASE WHEN ?='completed' THEN now() ELSE completed_at END,completion_notes=CASE WHEN ?='completed' THEN ? ELSE completion_notes END,last_update_at=now(),updated_at=now() WHERE id=?").bind(status,percent,status,status,status,work||notes,id).run();
  await env.DB.prepare('INSERT INTO engineering_job_updates(id,job_id,created_by,update_type,status,progress_percent,work_completed,outstanding_tasks,issues,delay_reason,next_action,notes) VALUES(?,?,?,?,?,?,?,?,?,?,?,?)').bind(crypto.randomUUID(),id,user.id,action==='complete'?'completed':(action==='start'?'started':'progress'),status,percent,work,outstanding,issues,delay,next,notes).run();
  if(action==='complete')await env.DB.prepare("INSERT INTO job_assignment_events(id,job_id,engineer_id,action,actor_user_id,notes) VALUES(?,?,?,'completed',?,?)").bind(crypto.randomUUID(),id,user.id,user.id,work||notes).run();
  return json({ok:true,status,progress_percent:percent});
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
