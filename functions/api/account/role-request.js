import {json,currentUser} from '../../_lib/auth.js';
import {notifyAdmins} from '../../_lib/notifications.js';

export async function onRequestPost({request,env}) {
  const user=await currentUser(request,env);
  if(!user)return json({error:'Please sign in to request an account type.'},401);
  if(user.role!=='client')return json({error:'Only client accounts can request Agent access.'},409);
  let data;
  try{data=await request.json();}catch{return json({error:'Invalid request.'},400);}
  const role=String(data.role||'').trim().toLowerCase();
  const agency=String(data.agency_name||'').trim();
  if(role!=='agent')return json({error:'Choose Agent.'},400);
  if(agency.length<2||agency.length>160)return json({error:'Enter an agency or business name (2–160 characters).'},400);
  try {
    await env.DB.batch([
      env.DB.prepare("UPDATE users SET role='agent',status='pending',updated_at=datetime('now') WHERE id=? AND role='client' AND status='active'").bind(user.id),
      env.DB.prepare("INSERT INTO agent_applications(id,user_id,agency_name,application_status) SELECT ?,?,?,'pending' WHERE EXISTS (SELECT 1 FROM users WHERE id=? AND role='agent' AND status='pending') ON CONFLICT(user_id) DO UPDATE SET agency_name=excluded.agency_name")
        .bind(crypto.randomUUID(),user.id,agency,user.id)
    ]);
    try{await notifyAdmins(env.DB,'Account approval requested',user.full_name+' ('+user.email+') requested Agent account access.');}
    catch(error){console.error('KIN account approval notification failed:',error?.message||'notification error');}
    return json({ok:true,role:'agent',status:'pending'});
  }catch(error){
    console.error('KIN D1 account role request failed:',error?.message||'database error');
    return json({error:'Your account request could not be saved. Please try again.'},500);
  }
}
