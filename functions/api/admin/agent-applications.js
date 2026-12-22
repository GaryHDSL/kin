import {json,currentUser} from '../../_lib/auth.js';

export async function onRequestGet({request,env}) {
  const user=await currentUser(request,env);
  if(user?.role!=='admin')return json({error:'Administrator access required.'},403);
  const rows=await env.DB.prepare("SELECT a.id,a.agency_name,a.application_status,a.created_at,u.id AS user_id,u.full_name,u.email,u.phone,'agent' AS role FROM agent_applications a JOIN users u ON u.id=a.user_id UNION ALL SELECT a.id,'' AS agency_name,a.application_status,a.created_at,u.id AS user_id,u.full_name,u.email,u.phone,'engineer' AS role FROM engineer_applications a JOIN users u ON u.id=a.user_id ORDER BY created_at DESC LIMIT 200").all();
  return json({applications:rows.results||[]});
}

export async function onRequestPut({request,env}) {
  const admin=await currentUser(request,env);
  if(admin?.role!=='admin')return json({error:'Administrator access required.'},403);
  let data;
  try{data=await request.json();}catch{return json({error:'Invalid request.'},400);}
  const id=String(data.id||'');
  const status=String(data.status||'');
  const role=String(data.role||'agent');
  if(!id||!['approved','rejected'].includes(status))return json({error:'Select an application and a valid decision.'},400);
  if(!['agent','engineer'].includes(role))return json({error:'Invalid application type.'},400);
  const table=role==='engineer'?'engineer_applications':'agent_applications';
  const application=await env.DB.prepare('SELECT user_id FROM '+table+' WHERE id=?').bind(id).first();
  if(!application)return json({error:'Application not found.'},404);
  await env.DB.batch([
    env.DB.prepare('UPDATE '+table+' SET application_status=?'+(role==='engineer'?',reviewed_at=now(),reviewed_by=?':'')+' WHERE id=?').bind(...(role==='engineer'?[status,admin.id,id]:[status,id])),
    env.DB.prepare('UPDATE users SET role=?,status=?,updated_at=now() WHERE id=?').bind(role,status==='approved'?'active':'disabled',application.user_id),
    env.DB.prepare("INSERT INTO audit_logs(id,actor_user_id,action,entity_type,entity_id,details) VALUES(?,?,?,?,?,?::jsonb)").bind(crypto.randomUUID(),admin.id,status,role+'_application',id,JSON.stringify({user_id:application.user_id}))
  ]);
  await env.DB.prepare("INSERT INTO notifications(id,user_id,title,message,channel,status,link_url) VALUES(?,?,?,?, 'in_app','unread',?)").bind(crypto.randomUUID(),application.user_id,'Account verification '+status,'Your '+role+' account application was '+status+'.','/'+(role==='agent'?'agent':'engineer')+'-dashboard.html').run();
  return json({ok:true,status});
}
