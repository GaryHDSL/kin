import {json,currentUser} from '../../_lib/auth.js';

export async function onRequestGet({request,env}) {
  const admin=await currentUser(request,env);
  if(admin?.role!=='admin')return json({error:'Administrator access required.'},403);
  try {
    const rows=await env.DB.prepare("SELECT a.id,a.agency_name,a.application_status,a.created_at,u.id AS user_id,u.full_name,u.email,u.phone,'agent' AS role FROM agent_applications a JOIN users u ON u.id=a.user_id ORDER BY a.created_at DESC LIMIT 200").all();
    return json({applications:rows.results||[]});
  } catch(error) {
    console.error('KIN D1 agent applications read failed:',error?.message||'database error');
    return json({error:'Agent applications are temporarily unavailable.'},503);
  }
}

export async function onRequestPut({request,env}) {
  const admin=await currentUser(request,env);
  if(admin?.role!=='admin')return json({error:'Administrator access required.'},403);
  let data;
  try{data=await request.json();}catch{return json({error:'Invalid request.'},400);}
  const id=String(data.id||'').trim();
  const status=String(data.status||'').trim().toLowerCase();
  if(!id||!['approved','rejected'].includes(status))return json({error:'Select an application and a valid decision.'},400);
  try {
    const application=await env.DB.prepare('SELECT user_id FROM agent_applications WHERE id=?').bind(id).first();
    if(!application)return json({error:'Application not found.'},404);
    const accountStatus=status==='approved'?'active':'disabled';
    await env.DB.batch([
      env.DB.prepare('UPDATE agent_applications SET application_status=? WHERE id=?').bind(status,id),
      env.DB.prepare("UPDATE users SET role='agent',status=?,updated_at=datetime('now') WHERE id=?").bind(accountStatus,application.user_id),
      env.DB.prepare("INSERT INTO audit_logs(id,actor_user_id,action,entity_type,entity_id,details) VALUES(?,?,?,?,?,?)")
        .bind(crypto.randomUUID(),admin.id,status,'agent_application',id,JSON.stringify({user_id:application.user_id}))
    ]);
    return json({ok:true,status});
  } catch(error) {
    console.error('KIN D1 agent application decision failed:',error?.message||'database error');
    return json({error:'The application decision could not be saved.'},503);
  }
}
