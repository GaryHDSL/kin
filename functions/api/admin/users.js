import {json,currentUser} from '../../_lib/auth.js';
export async function onRequestPut({request,env}){
 const admin=await currentUser(request,env);
 if(admin?.role!=='admin')return json({error:'Administrator access required.'},403);
 let d;try{d=await request.json();}catch{return json({error:'Invalid request.'},400);}
 const id=String(d.id||''),role=String(d.role||''),status=String(d.status||'');
 if(!id||!['client','agent','engineer','admin'].includes(role)||!['active','pending','disabled'].includes(status))return json({error:'Choose Client, Property Agent, Engineer or Admin, and a valid account status.'},400);
 if(id===admin.id&&(role!=='admin'||status!=='active'))return json({error:'You cannot remove your own active administrator access.'},409);
 const existing=await env.DB.prepare('SELECT role,status FROM users WHERE id=?').bind(id).first();
 if(!existing)return json({error:'User not found.'},404);
 if(status==='active'&&existing.status!=='active'&&['agent','engineer'].includes(role)){
  const required=role==='agent'?['identity','proof_of_address','agency_credentials']:['identity','proof_of_address','engineering_qualification'];
  const uploaded=await env.DB.prepare("SELECT DISTINCT d.purpose FROM document_links l JOIN documents d ON d.id=l.document_id WHERE l.entity_type='user' AND l.entity_id=? AND d.user_id=?").bind(id,id).all();
  const purposes=new Set((uploaded.results||[]).map(row=>row.purpose));
  const missing=required.filter(purpose=>!purposes.has(purpose));
  if(missing.length)return json({error:'This account activates automatically after all required verification documents are uploaded. Missing: '+missing.join(', ')+'.'},409);
 }
 if(existing.role==='admin'&&existing.status==='active'&&(role!=='admin'||status!=='active')){
  const count=await env.DB.prepare("SELECT count(*) AS total FROM users WHERE role='admin' AND status='active'").first();
  if(Number(count?.total||0)<=1)return json({error:'At least one active administrator must remain.'},409);
 }
 await env.DB.batch([
  env.DB.prepare('UPDATE users SET role=?,status=?,updated_at=CURRENT_TIMESTAMP WHERE id=?').bind(role,status,id),
  env.DB.prepare("INSERT INTO audit_logs(id,actor_user_id,action,entity_type,entity_id,details) VALUES(?,?,?,?,?,?)").bind(crypto.randomUUID(),admin.id,'update_role','user',id,JSON.stringify({role,status}))
 ]);
 return json({ok:true,role,status});
}
