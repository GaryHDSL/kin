import {json,currentUser} from '../../_lib/auth.js';
import {notifyAdmins} from '../../_lib/notifications.js';

export async function onRequestPost({request,env}) {
  const user=await currentUser(request,env);
  if(!user)return json({error:'Please sign in to request an account type.'},401);
  if(user.role!=='client')return json({error:'Only client accounts can request an agent or engineer account type.'},409);
  let data;
  try{data=await request.json();}catch{return json({error:'Invalid request.'},400);}
  const role=String(data.role||'').trim().toLowerCase();
  const agency=String(data.agency_name||'').trim();
  if(!['agent','engineer'].includes(role))return json({error:'Choose Agent or Engineer.'},400);
  if(role==='agent'&&!agency)return json({error:'Enter your agency or business name.'},400);
  if(agency.length>160)return json({error:'Agency name must be 160 characters or fewer.'},400);
  const updates=[env.DB.prepare("UPDATE users SET role=?,status='pending',updated_at=CURRENT_TIMESTAMP WHERE id=? AND role='client' AND status='active'").bind(role,user.id)];
  if(role==='agent')updates.push(env.DB.prepare("INSERT INTO agent_applications(id,user_id,agency_name,application_status) VALUES(?,?,?,'pending') ON CONFLICT(user_id) DO UPDATE SET agency_name=EXCLUDED.agency_name").bind(crypto.randomUUID(),user.id,agency));
  if(role==='engineer')updates.push(env.DB.prepare("INSERT INTO engineer_applications(id,user_id,application_status) VALUES(?,?,'pending') ON CONFLICT(user_id) DO UPDATE SET application_status='pending',reviewed_at=NULL,reviewed_by=NULL").bind(crypto.randomUUID(),user.id));
  try{
    await env.DB.batch(updates);
    try{await notifyAdmins(env.DB,'Account approval requested',user.full_name+' ('+user.email+') requested '+role+' account access.');}
    catch(error){console.error('KIN account approval notification failed:',error?.code||error?.message||'unknown error');}
    return json({ok:true,role,status:'pending'});
  }catch(error){
    console.error('KIN account role request failed:',error?.code||error?.message||'unknown database error');
    return json({error:'Your account request could not be saved. Please try again.'},500);
  }
}
