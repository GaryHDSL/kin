import {json,currentUser} from '../../_lib/auth.js';

const empty = () => [];
export async function onRequestGet({request,env}) {
  const user=await currentUser(request,env);
  if(user?.role!=='admin') return json({error:'Administrator access required.'},403);
  try {
    const [users,applications,enquiries,properties,audit] = await Promise.all([
      env.DB.prepare('SELECT id,full_name,email,phone,role,status,created_at FROM users ORDER BY created_at DESC LIMIT 300').all(),
      env.DB.prepare(`SELECT a.id,a.user_id,a.agency_name,a.application_status,a.created_at,u.full_name,u.email,u.phone,'agent' AS role FROM agent_applications a JOIN users u ON u.id=a.user_id UNION ALL SELECT e.id,e.user_id,'' AS agency_name,e.application_status,e.created_at,u.full_name,u.email,u.phone,'engineer' AS role FROM engineer_applications e JOIN users u ON u.id=e.user_id ORDER BY created_at DESC LIMIT 200`).all(),
      env.DB.prepare('SELECT id,property_id,full_name,email,phone,subject,message,status,created_at FROM enquiries ORDER BY created_at DESC LIMIT 200').all(),
      env.DB.prepare("SELECT p.id,p.title,p.description,p.listing_type,p.property_type,p.price,p.currency,p.suburb,p.city,p.status,p.created_at,u.full_name AS owner_name,u.phone AS owner_phone FROM properties p LEFT JOIN users u ON u.id=p.owner_id ORDER BY p.created_at DESC LIMIT 200").all(),
      env.DB.prepare('SELECT a.id,a.action,a.entity_type,a.entity_id,a.details,a.created_at,u.full_name AS actor_name FROM audit_logs a LEFT JOIN users u ON u.id=a.actor_user_id ORDER BY a.created_at DESC LIMIT 100').all()
    ]);
    return json({
      users:users.results||[], applications:applications.results||[], enquiries:enquiries.results||[],
      properties:properties.results||[], audit_logs:audit.results||[],
      pages:empty(),navigation:empty(),media:empty(),services:empty(),products:empty(),
      jobs:empty(),job_updates:empty(),job_events:empty(),quotations:empty(),invoices:empty(),
      testimonials:empty(),notifications:empty(),documents:empty(),service_requests:empty(),
      marketplace_opportunities:empty(),lead_requests:empty(),appointments:empty(),settings:empty(),
      capabilities:{users:true,applications:true,enquiries:true,properties:true,audit_logs:true,pages:false,navigation:false,media:false,services:false,products:false,jobs:false,documents:false,finance:false,appointments:false,marketplace:false}
    });
  } catch(error) {
    console.error('Admin workspace PostgreSQL query failed:',error?.message||error);
    return json({error:'The administrator workspace could not load its database records. Please check the server logs and database migrations.'},500);
  }
}

export async function onRequestPost({request,env}) {
  const user=await currentUser(request,env);
  if(user?.role!=='admin') return json({error:'Administrator access required.'},403);
  return json({error:'This content manager is not enabled in the current D1 schema. Existing user, property, enquiry and agent records remain available.'},501);
}
export async function onRequestPut({request,env}) {
  const user=await currentUser(request,env);
  if(user?.role!=='admin') return json({error:'Administrator access required.'},403);
  return json({error:'This content manager is not enabled in the current D1 schema. No records were changed.'},501);
}
