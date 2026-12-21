import {json,currentUser} from '../_lib/auth.js';
import {notifyAdmins} from '../_lib/notifications.js';
import {sendAdminEmail} from '../_lib/email.js';

export async function onRequestPost({request,env}) {
  const user=await currentUser(request,env);
  if(!user) return json({error:'Please sign in before submitting an agent application.'},401);
  let data;
  try { data=await request.json(); } catch { return json({error:'Invalid request.'},400); }
  const agency=String(data.agency_name||'').trim();
  if(agency.length<2||agency.length>160) return json({error:'Enter a valid agency or business name.'},400);
  try {
    await env.DB.prepare("INSERT INTO agent_applications(id,user_id,agency_name,application_status) VALUES(?,?,?,'pending')")
      .bind(crypto.randomUUID(),user.id,agency).run();
    await notifyAdmins(env.DB,'New agent application',user.full_name+' submitted an agent application for '+agency+'.');
    const notification=await sendAdminEmail({
      subject:'New KIN agent application: '+agency,
      text:'A new agent application was submitted.\n\nName: '+user.full_name+'\nEmail: '+user.email+'\nPhone: '+(user.phone||'')+'\nAgency / business: '+agency,
      replyTo:user.email
    });
    return json({ok:true,status:'pending',email_sent:notification.sent},201);
  } catch(error) {
    if(error?.code==='23505'||/unique/i.test(String(error?.message||''))) {
      return json({error:'An agent application already exists for this account.'},409);
    }
    console.error('PLACE 2 FIND PROPERTIES agent application failed:',error?.stack||error);
    return json({error:'Your application could not be submitted. Please try again.'},500);
  }
}

export async function onRequestGet({request,env}) {
  const user=await currentUser(request,env);
  if(!user) return json({error:'Please sign in.'},401);
  const application=await env.DB.prepare('SELECT agency_name,application_status,created_at FROM agent_applications WHERE user_id=?')
    .bind(user.id).first();
  return json({application:application||null});
}
