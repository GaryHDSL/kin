import {json,currentUser} from '../_lib/auth.js';
import {notifyAdmins} from '../_lib/notifications.js';
import {sendAdminEmail} from '../_lib/email.js';

export async function onRequestPost({request,env}) {
  const user = await currentUser(request,env);
  if (!user) return json({error:'Please sign in before submitting an agent application.'},401);
  if (user.role !== 'agent') return json({error:'This account is not registered as an agent.'},403);

  let data;
  try { data = await request.json(); }
  catch { return json({error:'Invalid request.'},400); }

  const agency = String(data.agency_name || '').trim();
  if (agency.length < 2 || agency.length > 160) return json({error:'Enter a valid agency or business name.'},400);

  try {
    // Registration may already have created this user's application. Updating
    // that row avoids a duplicate-key failure and preserves an approved decision.
    const application = await env.DB.prepare(
      "INSERT INTO agent_applications(id,user_id,agency_name,application_status) VALUES(?,?,?,'pending') ON CONFLICT(user_id) DO UPDATE SET agency_name=EXCLUDED.agency_name RETURNING id,application_status"
    ).bind(crypto.randomUUID(),user.id,agency).first();

    if (application.application_status === 'pending') {
      await notifyAdmins(env.DB,'New agent application',user.full_name+' submitted an agent application for '+agency+'.');
      const notification = await sendAdminEmail({env,
        subject:'New KIN agent application: '+agency,
        text:'An agent application was submitted.\n\nName: '+user.full_name+'\nEmail: '+user.email+'\nPhone: '+(user.phone || '')+'\nAgency / business: '+agency,
        replyTo:user.email
      });
      return json({ok:true,id:application.id,status:application.application_status,email_sent:notification.sent},201);
    }
    return json({ok:true,id:application.id,status:application.application_status},200);
  } catch (error) {
    console.error('PLACE 2 FIND PROPERTIES agent application failed:',error?.code || error?.message || 'unknown database error');
    return json({error:'Your application could not be submitted. Please try again.'},500);
  }
}

export async function onRequestGet({request,env}) {
  const user = await currentUser(request,env);
  if (!user) return json({error:'Please sign in.'},401);
  if (user.role !== 'agent') return json({error:'Agent account required.'},403);
  const application = await env.DB.prepare('SELECT agency_name,application_status,created_at FROM agent_applications WHERE user_id=?')
    .bind(user.id).first();
  return json({application:application || null});
}
