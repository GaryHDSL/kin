import {json,currentUser} from '../../_lib/auth.js';

const TABLES={
 pages:{table:'content_pages',fields:['slug','title','page_type','header_html','body','footer_html','hero_image_url','seo_title','seo_description','status','sort_order']},
 navigation:{table:'site_navigation',fields:['menu_key','label','url','target','parent_id','sort_order','is_active']},
 media:{table:'media_assets',fields:['title','media_url','alt_text','media_type','page_slug','sort_order','mime_type','storage_provider','storage_key']},
 services:{table:'services',fields:['category','title','description','image_url','price_from','currency','status','sort_order']},
 products:{table:'products',fields:['category','sku','title','description','image_url','price','currency','stock_quantity','status']}
};
const admin=async(request,env)=>{const u=await currentUser(request,env);return u?.role==='admin'?u:null;};

export async function onRequestGet({request,env}){
 const user=await admin(request,env);
 if(!user)return json({error:'Administrator access required.'},403);
 const [pages,services,products,jobs,jobUpdates,jobEvents,users,applications,enquiries,quotes,invoices,testimonials,notifications,properties,documents,navigation,media,settings,serviceRequests,marketplaceOpportunities,leadRequests,appointments]=await Promise.all([
  env.DB.prepare('SELECT * FROM content_pages ORDER BY sort_order,slug').all(),
  env.DB.prepare('SELECT * FROM services ORDER BY category,sort_order,title').all(),
  env.DB.prepare('SELECT * FROM products ORDER BY category,title').all(),
  env.DB.prepare('SELECT j.*,u.full_name AS engineer_name,cu.full_name AS creator_name,cu.email AS creator_email FROM engineering_jobs j LEFT JOIN users u ON u.id=j.assigned_engineer_id LEFT JOIN users cu ON cu.id=j.created_by ORDER BY j.created_at DESC LIMIT 200').all(),
  env.DB.prepare('SELECT p.*,u.full_name AS author_name,u.email AS author_email FROM engineering_job_updates p LEFT JOIN users u ON u.id=p.created_by ORDER BY p.created_at DESC LIMIT 1000').all(),
  env.DB.prepare('SELECT e.*,u.full_name AS engineer_name,a.full_name AS actor_name FROM job_assignment_events e LEFT JOIN users u ON u.id=e.engineer_id LEFT JOIN users a ON a.id=e.actor_user_id ORDER BY e.created_at DESC LIMIT 1000').all(),
  env.DB.prepare('SELECT id,full_name,email,phone,role,status,created_at FROM users ORDER BY created_at DESC LIMIT 300').all(),
  env.DB.prepare("SELECT a.id,a.agency_name,a.application_status,a.created_at,u.full_name,u.email,u.phone,'agent' AS role FROM agent_applications a JOIN users u ON u.id=a.user_id UNION ALL SELECT a.id,'' AS agency_name,a.application_status,a.created_at,u.full_name,u.email,u.phone,'engineer' AS role FROM engineer_applications a JOIN users u ON u.id=a.user_id ORDER BY created_at DESC").all(),
  env.DB.prepare('SELECT id,property_id,full_name,email,phone,subject,message,status,assigned_agent_id,follow_up_at,created_at FROM enquiries ORDER BY created_at DESC LIMIT 200').all(),
  env.DB.prepare('SELECT id,quote_number,user_id,status,total,currency,created_at FROM quotations ORDER BY created_at DESC LIMIT 100').all(),
  env.DB.prepare('SELECT id,invoice_number,user_id,status,total,amount_paid,currency,due_date,created_at FROM invoices ORDER BY created_at DESC LIMIT 100').all(),
  env.DB.prepare('SELECT id,display_name,project_title,testimonial,status,created_at FROM testimonials ORDER BY created_at DESC LIMIT 100').all(),
  env.DB.prepare("SELECT id,title,message,status,link_url,created_at FROM notifications WHERE user_id=? ORDER BY created_at DESC LIMIT 100").bind(user.id).all(),
  env.DB.prepare("SELECT p.id,p.title,p.price,p.currency,p.suburb,p.city,p.status,p.created_at,u.full_name AS owner_name,u.phone AS owner_phone FROM properties p LEFT JOIN users u ON u.id=p.owner_id ORDER BY p.created_at DESC LIMIT 200").all(),
  env.DB.prepare("SELECT d.id,d.user_id,d.title,d.file_name,d.mime_type,d.file_size,d.purpose,d.created_at,COALESCE(string_agg(l.entity_type||':'||l.entity_id,', '),'') AS linked_records FROM documents d LEFT JOIN document_links l ON l.document_id=d.id GROUP BY d.id ORDER BY d.created_at DESC LIMIT 300").all(),
  env.DB.prepare('SELECT * FROM site_navigation ORDER BY menu_key,sort_order,label').all(),
  env.DB.prepare('SELECT id,title,media_url,alt_text,media_type,page_slug,sort_order,mime_type,file_size,storage_provider,created_at FROM media_assets ORDER BY created_at DESC LIMIT 500').all(),
  env.DB.prepare('SELECT setting_key,setting_value,setting_group,description,is_public,updated_at FROM system_settings ORDER BY setting_group,setting_key').all(),
  env.DB.prepare('SELECT r.id,r.request_type,r.description,r.location,r.budget,r.status,r.assigned_to,r.created_at,u.full_name,u.email,e.full_name AS engineer_name FROM service_requests r JOIN users u ON u.id=r.user_id LEFT JOIN users e ON e.id=r.assigned_to ORDER BY r.created_at DESC LIMIT 200').all(),
  env.DB.prepare('SELECT o.*,u.full_name AS poster_name FROM marketplace_opportunities o JOIN users u ON u.id=o.posted_by ORDER BY o.created_at DESC LIMIT 200').all(),
  env.DB.prepare('SELECT l.*,u.full_name AS account_name FROM lead_requests l JOIN users u ON u.id=l.requested_by ORDER BY l.created_at DESC LIMIT 200').all(),
  env.DB.prepare('SELECT a.id,a.enquiry_id,a.property_id,a.agent_id,a.scheduled_at,a.status,a.notes,a.created_at,e.full_name AS client_name,e.email AS client_email,e.subject,p.title AS property_title,u.full_name AS agent_name FROM appointments a LEFT JOIN enquiries e ON e.id=a.enquiry_id LEFT JOIN properties p ON p.id=a.property_id JOIN users u ON u.id=a.agent_id ORDER BY a.scheduled_at DESC LIMIT 300').all()
 ]);
 return json({
  pages:pages.results,services:services.results,products:products.results,jobs:jobs.results,job_updates:jobUpdates.results,job_events:jobEvents.results,users:users.results,
  applications:applications.results,enquiries:enquiries.results,quotations:quotes.results,invoices:invoices.results,
  testimonials:testimonials.results,notifications:notifications.results,properties:properties.results,documents:documents.results,
  navigation:navigation.results,media:media.results,settings:settings.results,service_requests:serviceRequests.results,
  marketplace_opportunities:marketplaceOpportunities.results,lead_requests:leadRequests.results,appointments:appointments.results
 });
}

export async function onRequestPost({request,env}){
 const user=await admin(request,env);
 if(!user)return json({error:'Administrator access required.'},403);
 let d;try{d=await request.json();}catch{return json({error:'Invalid request.'},400);}
 const kind=String(d.kind||''),spec=TABLES[kind];
 if(!spec)return json({error:'Unsupported content type.'},400);
 const required=kind==='navigation'?d.label:d.title;
 if(!String(required||'').trim())return json({error:kind==='navigation'?'A navigation label is required.':'A title is required.'},400);
 const defaults={currency:'ZAR',menu_key:'main',target:'_self',media_type:'image',storage_provider:'url'};
 const values=spec.fields.map(k=>{
  const value=d[k];
  if(value!==undefined&&value!==null&&value!=='')return value;
  if(['price','price_from','parent_id'].includes(k))return null;
  if(['sort_order','stock_quantity'].includes(k))return 0;
  if(k==='status')return kind==='pages'?'draft':'active';
  if(k==='is_active')return true;
  return Object.hasOwn(defaults,k)?defaults[k]:'';
 });
 const id=crypto.randomUUID(),columns=['id',...spec.fields],marks=columns.map((_,i)=>'$'+(i+1)).join(',');
 await env.DB.pool.query('INSERT INTO '+spec.table+' ('+columns.join(',')+') VALUES ('+marks+')',[id,...values]);
 await env.DB.prepare("INSERT INTO audit_logs(id,actor_user_id,action,entity_type,entity_id) VALUES(?,?,'create',?,?)").bind(crypto.randomUUID(),user.id,kind,id).run();
 return json({ok:true,id},201);
}

export async function onRequestPut({request,env}){
 const user=await admin(request,env);
 if(!user)return json({error:'Administrator access required.'},403);
 let d;try{d=await request.json();}catch{return json({error:'Invalid request.'},400);}
 const kind=String(d.kind||''),spec=TABLES[kind],id=String(d.id||'');
 if(!spec||!id)return json({error:'Invalid update.'},400);
 const fields=spec.fields.filter(k=>Object.hasOwn(d,k));
 if(!fields.length)return json({error:'No editable fields supplied.'},400);
 if(kind==='pages'){
  await env.DB.pool.query(
   'INSERT INTO content_page_revisions(id,page_id,title,body,header_html,footer_html,seo_title,seo_description,changed_by) SELECT $1,id,title,body,header_html,footer_html,seo_title,seo_description,$2 FROM content_pages WHERE id=$3',
   [crypto.randomUUID(),user.id,id]
  );
 }
 const sets=fields.map((k,i)=>k+'=$'+(i+1));
 sets.push('updated_at=now()');
 const values=fields.map(k=>{
  if(d[k]===''&&['price','price_from','parent_id'].includes(k))return null;
  if(d[k]===''&&['sort_order','stock_quantity'].includes(k))return 0;
  if(d[k]===''&&k==='is_active')return true;
  return d[k];
 });
 const result=await env.DB.pool.query('UPDATE '+spec.table+' SET '+sets.join(',')+' WHERE id=$'+(fields.length+1)+' RETURNING id',[...values,id]);
 if(!result.rowCount)return json({error:'Record not found.'},404);
 await env.DB.prepare("INSERT INTO audit_logs(id,actor_user_id,action,entity_type,entity_id) VALUES(?,?,'update',?,?)").bind(crypto.randomUUID(),user.id,kind,id).run();
 return json({ok:true,id});
}
