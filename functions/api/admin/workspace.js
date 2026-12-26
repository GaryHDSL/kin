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
 // The current production D1 schema contains only the core account/property tables.
 // Return empty collections for modules whose migrations have not been installed yet.
 try{
  const [users,applications,enquiries,properties]=await Promise.all([
   env.DB.prepare('SELECT id,full_name,email,phone,role,status,created_at FROM users ORDER BY created_at DESC LIMIT 300').all(),
   env.DB.prepare("SELECT a.id,a.agency_name,a.application_status,a.created_at,u.full_name,u.email,u.phone,'agent' AS role FROM agent_applications a JOIN users u ON u.id=a.user_id ORDER BY a.created_at DESC").all(),
   env.DB.prepare('SELECT id,property_id,full_name,email,phone,subject,message,status,created_at FROM enquiries ORDER BY created_at DESC LIMIT 200').all(),
   env.DB.prepare("SELECT p.id,p.title,p.price,p.currency,p.suburb,p.city,p.status,p.created_at,u.full_name AS owner_name,u.phone AS owner_phone FROM properties p LEFT JOIN users u ON u.id=p.owner_id ORDER BY p.created_at DESC LIMIT 200").all()
  ]);
  return json({
   pages:[],navigation:[],media:[],services:[],products:[],jobs:[],job_updates:[],job_events:[],
   users:users.results||[],applications:applications.results||[],enquiries:enquiries.results||[],
   quotations:[],invoices:[],testimonials:[],notifications:[],properties:properties.results||[],
   documents:[],settings:[],service_requests:[],marketplace_opportunities:[],lead_requests:[],appointments:[],
   modules_pending_migrations:['Website pages','Navigation','Media library','Services','Farm parts & products','Engineering jobs','Jobs in progress','Job reports','Leads & Jobs','Documents','Quotes & invoices','Testimonials','Notifications','Appointments']
  });
 }catch(error){
  return json({error:'The administrator workspace could not read the current D1 schema.',detail:String(error?.message||error)},500);
 }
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
