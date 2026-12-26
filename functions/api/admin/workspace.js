import {json,currentUser} from '../../_lib/auth.js';
const TABLES={
 pages:{table:'content_pages',fields:['slug','title','page_type','header_html','body','footer_html','hero_image_url','seo_title','seo_description','status','sort_order']},
 navigation:{table:'site_navigation',fields:['menu_key','label','url','target','parent_id','sort_order','is_active']},
 media:{table:'media_assets',fields:['title','media_url','alt_text','media_type','page_slug','sort_order','mime_type','storage_provider','storage_key']},
 services:{table:'services',fields:['category','title','description','image_url','price_from','currency','status','sort_order']},
 products:{table:'products',fields:['category','sku','title','description','image_url','price','currency','stock_quantity','status']}
};
const clean=(v,n=2000)=>String(v??'').trim().slice(0,n);
export async function onRequestGet({request,env}){
 const user=await currentUser(request,env);if(user?.role!=='admin')return json({error:'Administrator access required.'},403);
 if(!env?.DB)return json({error:'The KIN D1 database binding is unavailable.'},503);
 try{
  const [users,applications,enquiries,properties,audit,pages,navigation,media,services,products]=await Promise.all([
   env.DB.prepare('SELECT id,full_name,email,phone,role,status,created_at FROM users ORDER BY created_at DESC LIMIT 300').all(),
   env.DB.prepare("SELECT COALESCE(a.id,u.id) AS id,a.id AS application_id,u.id AS user_id,COALESCE(a.agency_name,'') AS agency_name,CASE WHEN a.id IS NULL THEN 'account_only' ELSE a.application_status END AS application_status,COALESCE(a.created_at,u.created_at) AS created_at,u.full_name,u.email,u.phone,'agent' AS role,u.status AS account_status,CASE WHEN a.id IS NULL THEN 0 ELSE 1 END AS has_application FROM users u LEFT JOIN agent_applications a ON a.user_id=u.id WHERE u.role='agent' OR a.id IS NOT NULL ORDER BY COALESCE(a.created_at,u.created_at) DESC LIMIT 200").all(),
   env.DB.prepare('SELECT id,property_id,full_name,email,phone,subject,message,status,created_at FROM enquiries ORDER BY created_at DESC LIMIT 200').all(),
   env.DB.prepare("SELECT p.id,p.title,p.description,p.listing_type,p.property_type,p.price,p.currency,p.suburb,p.city,p.status,p.created_at,u.full_name AS owner_name,u.phone AS owner_phone FROM properties p LEFT JOIN users u ON u.id=p.owner_id ORDER BY p.created_at DESC LIMIT 200").all(),
   env.DB.prepare('SELECT a.id,a.action,a.entity_type,a.entity_id,a.details,a.created_at,u.full_name AS actor_name FROM audit_logs a LEFT JOIN users u ON u.id=a.actor_user_id ORDER BY a.created_at DESC LIMIT 100').all(),
   env.DB.prepare('SELECT * FROM content_pages ORDER BY sort_order,title').all(),
   env.DB.prepare('SELECT * FROM site_navigation ORDER BY menu_key,sort_order,label').all(),
   env.DB.prepare('SELECT * FROM media_assets ORDER BY sort_order,title').all(),
   env.DB.prepare('SELECT * FROM services ORDER BY sort_order,title').all(),
   env.DB.prepare('SELECT * FROM products ORDER BY category,title').all()
  ]);
  const rows=x=>x.results||[];
  return json({users:rows(users),applications:rows(applications),enquiries:rows(enquiries),properties:rows(properties),audit_logs:rows(audit),pages:rows(pages),navigation:rows(navigation),media:rows(media),services:rows(services),products:rows(products),jobs:[],job_updates:[],job_events:[],quotations:[],invoices:[],testimonials:[],notifications:[],documents:[],service_requests:[],marketplace_opportunities:[],lead_requests:[],appointments:[],settings:[],capabilities:{users:true,applications:true,enquiries:true,properties:true,audit_logs:true,pages:true,navigation:true,media:true,services:true,products:true,jobs:false,documents:false,finance:false,appointments:false,marketplace:false}});
 }catch(error){console.error('Admin D1 workspace failed:',error?.message||error);return json({error:'Could not load D1 content records. Confirm the CMS migration has been applied.'},500);}
}
async function save(context,method){
 const {request,env}=context,user=await currentUser(request,env);if(user?.role!=='admin')return json({error:'Administrator access required.'},403);
 let d;try{d=await request.json();}catch{return json({error:'Invalid request body.'},400);}
 const kind=clean(d.kind,30),cfg=TABLES[kind];if(!cfg)return json({error:'Unsupported content type.'},400);
 const values={};
 for(const f of cfg.fields){if(!(f in d))continue;let v=d[f];if(['sort_order','stock_quantity'].includes(f))v=Number.isFinite(Number(v))?Math.trunc(Number(v)):0;if(['price','price_from'].includes(f))v=v===''||v==null?null:Number(v);if(f==='is_active')v=([true,1,'1','true'].includes(v)?1:0);if(f==='parent_id'&&!v)v=null;if(typeof v==='string')v=clean(v,['body','header_html','footer_html'].includes(f)?50000:f==='description'?12000:2000);values[f]=v;}
 const required=kind==='navigation'?['label','url']:kind==='media'?['title','media_url']:kind==='pages'?['slug','title']:['title'];
 if(required.some(f=>!clean(values[f])))return json({error:'Complete all required fields.'},400);
 if(values.slug&&!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(values.slug))return json({error:'Use a lowercase page slug with letters, numbers and hyphens.'},400);
 const id=clean(d.id,100)||crypto.randomUUID();
 try{
  if(method==='POST'){const fields=['id',...Object.keys(values)];const params=[id,...Object.values(values)];if(kind==='pages'){fields.push('created_by');params.push(user.id);}await env.DB.prepare('INSERT INTO '+cfg.table+' ('+fields.join(',')+') VALUES ('+fields.map(()=>'?').join(',')+')').bind(...params).run();}
  else{if(!d.id)return json({error:'Record ID is required.'},400);const fields=Object.keys(values);if(!fields.length)return json({error:'No changes supplied.'},400);await env.DB.prepare('UPDATE '+cfg.table+' SET '+fields.map(f=>f+'=?').join(',')+',updated_at=CURRENT_TIMESTAMP WHERE id=?').bind(...fields.map(f=>values[f]),id).run();}
  await env.DB.prepare('INSERT INTO audit_logs(id,actor_user_id,action,entity_type,entity_id,details) VALUES(?,?,?,?,?,?)').bind(crypto.randomUUID(),user.id,method==='POST'?'create':'update',cfg.table,id,JSON.stringify(values)).run();
  return json({ok:true,id});
 }catch(error){console.error('CMS write failed:',error?.message||error);if(String(error?.message||'').includes('UNIQUE'))return json({error:'That page slug already exists.'},409);return json({error:'The content could not be saved. Check the fields and try again.'},500);}
}
export async function onRequestPost(c){return save(c,'POST');}
export async function onRequestPut(c){return save(c,'PUT');}
