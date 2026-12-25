import {json,currentUser} from '../../_lib/auth.js';
import {notifyAdmins} from '../../_lib/notifications.js';

export async function onRequestPost({request,env}) {
  const user=await currentUser(request,env);
  if(!user)return json({error:'Please sign in to request an account type.'},401);
  if(user.role!=='client')return json({error:'Only Client accounts can request Property Agent access.'},409);
  let data;
  try{data=await request.json();}catch{return json({error:'Invalid request.'},400);}
  const role=String(data.role||'').trim().toLowerCase();
  const agency=String(data.agency_name||'').trim();
  if(role!=='agent')return json({error:'Choose Property Agent.'},400);
  if(role==='agent'&&!agency)return json({error:'Enter your agency or business name.'},400);
  if(agency.length>160)return json({error:'Agency name must be 160 characters or fewer.'},400);
  const updates=[env.DB.prepare("UPDATE users SET role='agent',status='pending',updated_at=now() WHERE id=? AND role='client' AND status='active'").bind(user.id)];
  updates.push(env.DB.prepare("INSERT INTO agent_applications(id,user_id,agency_name,application_status) VALUES(?,?,?,'pending')").bind(crypto.randomUUID(),user.id,agency));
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
