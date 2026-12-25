import {json,currentUser} from '../../_lib/auth.js';

export async function onRequestPut({request,env}) {
  const admin=await currentUser(request,env);
  if(admin?.role!=='admin')return json({error:'Administrator access required.'},403);
  let data;
  try{data=await request.json();}catch{return json({error:'Invalid request.'},400);}

  const id=String(data.id||'').trim();
  const role=String(data.role||'').trim().toLowerCase();
  const status=String(data.status||'').trim().toLowerCase();
  if(!id||!['client','agent','admin'].includes(role)||!['active','pending','disabled'].includes(status))
    return json({error:'Choose a valid Client, Agent or Administrator role and account status.'},400);
  if(id===admin.id&&(role!=='admin'||status!=='active'))
    return json({error:'You cannot remove your own active administrator access.'},409);

  try {
    const existing=await env.DB.prepare('SELECT id,role,status FROM users WHERE id=?').bind(id).first();
    if(!existing)return json({error:'User not found.'},404);

    const result=await env.DB.prepare("UPDATE users SET role=?,status=?,updated_at=datetime('now') WHERE id=? AND NOT (role='admin' AND status='active' AND (?<>'admin' OR ?<>'active') AND (SELECT COUNT(*) FROM users WHERE role='admin' AND status='active')<=1)")
      .bind(role,status,id,role,status).run();
    if(Number(result.meta?.changes||0)!==1) {
      return json({error:'At least one active administrator must remain.'},409);
    }

    await env.DB.prepare("INSERT INTO audit_logs(id,actor_user_id,action,entity_type,entity_id,details) VALUES(?,?,?,?,?,?)")
      .bind(crypto.randomUUID(),admin.id,'update_role','user',id,JSON.stringify({role,status,previous_role:existing.role,previous_status:existing.status})).run();
    return json({ok:true,role,status});
  } catch(error) {
    console.error('KIN D1 administrator user update failed:',error?.message||'database error');
    return json({error:'The account could not be updated. Check that the latest KIN D1 migrations have been applied.'},503);
  }
}
