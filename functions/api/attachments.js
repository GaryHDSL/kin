import {json,currentUser} from '../_lib/auth.js';

const adminEntities={content_page:'content_pages',navigation:'site_navigation',media_asset:'media_assets',service:'services',product:'products',engineering_job:'engineering_jobs'};
const ownedEntities={property:['properties',['owner_id']],service_request:['service_requests',['user_id']],testimonial:['testimonials',['user_id']],quotation:['quotations',['created_by','user_id']],invoice:['invoices',['created_by','user_id']],marketplace_opportunity:['marketplace_opportunities',['posted_by']],opportunity_application:['opportunity_applications',['applicant_id']],lead_request:['lead_requests',['requested_by']]};
const requiredDocuments={
 agent:['identity','proof_of_address','agency_credentials'],
 engineer:['identity','proof_of_address','engineering_qualification']
};
const fileUrl=id=>'/api/documents?download='+encodeURIComponent(id);

async function canAccess(DB,user,type,id){
 if(user.role==='admin'){
  if(type==='user')return Boolean(await DB.prepare('SELECT id FROM users WHERE id=?').bind(id).first());
  const table=adminEntities[type]||ownedEntities[type]?.[0];
  return table?Boolean(await DB.prepare('SELECT id FROM '+table+' WHERE id=?').bind(id).first()):false;
 }
 if(type==='user')return id===user.id;
 const target=ownedEntities[type];
 if(!target)return false;
 const row=await DB.prepare('SELECT '+target[1].join(',')+' FROM '+target[0]+' WHERE id=?').bind(id).first();
 return Boolean(row&&target[1].some(field=>row[field]===user.id));
}

export async function onRequestGet({request,env}){
 const user=await currentUser(request,env,{allowPending:true});
 if(!user)return json({error:'Please sign in.'},401);
 const url=new URL(request.url),type=String(url.searchParams.get('entity_type')||''),id=String(url.searchParams.get('entity_id')||'');
 if(!type||!id||!await canAccess(env.DB,user,type,id))return json({error:'Attachments are not available for this record.'},403);
 const rows=await env.DB.prepare('SELECT d.id,d.title,d.file_name,d.mime_type,d.file_size,d.purpose,d.created_at FROM document_links l JOIN documents d ON d.id=l.document_id WHERE l.entity_type=? AND l.entity_id=? ORDER BY l.created_at,d.file_name').bind(type,id).all();
 return json({attachments:(rows.results||[]).map(x=>({...x,url:fileUrl(x.id)}))});
}

export async function onRequestPost({request,env}){
 const user=await currentUser(request,env,{allowPending:true});
 if(!user)return json({error:'Please sign in to attach files.'},401);
 let data;try{data=await request.json();}catch{return json({error:'Invalid request.'},400);}
 const type=String(data.entity_type||''),id=String(data.entity_id||''),ids=[...new Set((Array.isArray(data.document_ids)?data.document_ids:[]).map(String).filter(Boolean))];
 if(!id||!ids.length||ids.length>10)return json({error:'Choose a record and attach between 1 and 10 files.'},400);
 const permitted=type==='user'||Object.hasOwn(ownedEntities,type)||(user.role==='admin'&&Object.hasOwn(adminEntities,type));
 if(!permitted||!await canAccess(env.DB,user,type,id))return json({error:'You do not have permission to attach files to this record.'},403);
 if(type==='user'&&id!==user.id&&user.role!=='admin')return json({error:'You can only attach documents to your own account.'},403);
 const placeholders=ids.map(()=>'?').join(',');
 const docs=await env.DB.prepare('SELECT id,user_id,file_name,mime_type,file_size,purpose FROM documents WHERE id IN ('+placeholders+')').bind(...ids).all();
 if((docs.results||[]).length!==ids.length||(docs.results||[]).some(x=>user.role!=='admin'&&x.user_id!==user.id))
  return json({error:'One or more files are missing or belong to another account.'},403);
 try{
  const statements=[];
  for(const doc of docs.results||[]){
   statements.push(env.DB.prepare('INSERT INTO document_links(id,document_id,entity_type,entity_id,created_by) VALUES(?,?,?,?,?) ON CONFLICT(document_id,entity_type,entity_id) DO NOTHING')
    .bind(crypto.randomUUID(),doc.id,type,id,user.id));
   if(type==='property'&&String(doc.mime_type).startsWith('image/')){
    const url=fileUrl(doc.id);
    statements.push(env.DB.prepare("UPDATE properties SET image_url=CASE WHEN image_url='' THEN ? ELSE image_url END,image_urls=CASE WHEN instr(char(10)||image_urls||char(10),char(10)||?||char(10))>0 THEN image_urls ELSE CASE WHEN image_urls='' THEN ? ELSE image_urls||char(10)||? END END,updated_at=CURRENT_TIMESTAMP WHERE id=?")
     .bind(url,url,url,url,id));
   }
   if(['content_page','service','product'].includes(type)&&String(doc.mime_type).startsWith('image/')){
    const table=adminEntities[type],field=type==='content_page'?'hero_image_url':'image_url';
    statements.push(env.DB.prepare('UPDATE '+table+' SET '+field+'=? WHERE id=?').bind(fileUrl(doc.id),id));
   }
   if(type==='media_asset'&&String(doc.mime_type).startsWith('image/')){
    statements.push(env.DB.prepare("UPDATE media_assets SET media_url=?,storage_provider='database',storage_key=?,mime_type=?,updated_at=CURRENT_TIMESTAMP WHERE id=?")
     .bind(fileUrl(doc.id),doc.id,doc.mime_type,id));
   }
  }
  if(statements.length)await env.DB.batch(statements);
  let activated=false;
  if(type==='user'&&id===user.id&&requiredDocuments[user.role]&&user.status==='pending'){
   const linked=await env.DB.prepare("SELECT DISTINCT d.purpose FROM document_links l JOIN documents d ON d.id=l.document_id WHERE l.entity_type='user' AND l.entity_id=? AND d.user_id=?")
    .bind(user.id,user.id).all();
   const uploaded=new Set((linked.results||[]).map(x=>x.purpose));
   const missing=requiredDocuments[user.role].filter(purpose=>!uploaded.has(purpose));
   if(!missing.length){
    const applicationTable=user.role==='agent'?'agent_applications':'engineer_applications';
    const application=await env.DB.prepare('SELECT id FROM '+applicationTable+' WHERE user_id=?').bind(user.id).first();
    const activation=[
     env.DB.prepare("UPDATE users SET status='active',updated_at=CURRENT_TIMESTAMP WHERE id=? AND status='pending'").bind(user.id),
     env.DB.prepare("UPDATE "+applicationTable+" SET application_status='approved' WHERE user_id=?").bind(user.id),
     env.DB.prepare("INSERT INTO audit_logs(id,actor_user_id,action,entity_type,entity_id,details) VALUES(?,?,?,?,?,?)")
      .bind(crypto.randomUUID(),user.id,'documents_completed_auto_activation',user.role+'_application',application?.id||user.id,JSON.stringify({required_documents:requiredDocuments[user.role]}))
    ];
    await env.DB.batch(activation);
    const fresh=await env.DB.prepare('SELECT status FROM users WHERE id=?').bind(user.id).first();
    activated=fresh?.status==='active';
   }
   return json({ok:true,attached:ids.length,activated,status:activated?'active':'pending',missing:missing.length?missing:[]});
  }
  return json({ok:true,attached:ids.length,activated:false});
 }catch(error){
  console.error('KIN D1 attachment link failed:',error?.message||'database error');
  return json({error:'Files were uploaded, but could not be linked to the record. Please retry.'},500);
 }
}
