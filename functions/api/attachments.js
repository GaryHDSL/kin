import {json,currentUser} from '../_lib/auth.js';

const adminEntities={content_page:'content_pages',navigation:'site_navigation',media_asset:'media_assets',service:'services',product:'products',engineering_job:'engineering_jobs'};
const ownedEntities={property:['properties',['owner_id']],service_request:['service_requests',['user_id']],testimonial:['testimonials',['user_id']],quotation:['quotations',['created_by','user_id']],invoice:['invoices',['created_by','user_id']],marketplace_opportunity:['marketplace_opportunities',['posted_by']],opportunity_application:['opportunity_applications',['applicant_id']],lead_request:['lead_requests',['requested_by']]};
const fileUrl=id=>'/api/documents?download='+encodeURIComponent(id);

async function canAccess(DB,user,type,id){
 if(user.role==='admin'){
  if(type==='user')return DB.prepare('SELECT id FROM users WHERE id=?').bind(id).first().then(Boolean);
  const table=adminEntities[type]||ownedEntities[type]?.[0];
  return table?DB.prepare('SELECT id FROM '+table+' WHERE id=?').bind(id).first().then(Boolean):false;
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
 const type=String(data.entity_type||''),id=String(data.entity_id||''),ids=[...new Set((Array.isArray(data.document_ids)?data.document_ids:[]).map(String))];
 if(!id||!ids.length||ids.length>10)return json({error:'Choose a record and attach between 1 and 10 files.'},400);
 const permitted=type==='user'||Object.hasOwn(ownedEntities,type)||(user.role==='admin'&&Object.hasOwn(adminEntities,type));
 if(!permitted||!await canAccess(env.DB,user,type,id))return json({error:'You do not have permission to attach files to this record.'},403);
 const docs=await env.DB.pool.query('SELECT id,user_id,file_name,mime_type,file_size FROM documents WHERE id=ANY($1::text[])',[ids]);
 if(docs.rows.length!==ids.length||docs.rows.some(x=>user.role!=='admin'&&x.user_id!==user.id))return json({error:'One or more files are missing or belong to another account.'},403);
 const client=await env.DB.pool.connect();
 try{
  await client.query('BEGIN');
  for(const doc of docs.rows){
   const linked=await client.query('INSERT INTO document_links(id,document_id,entity_type,entity_id,created_by) VALUES($1,$2,$3,$4,$5) ON CONFLICT(document_id,entity_type,entity_id) DO NOTHING RETURNING id',[crypto.randomUUID(),doc.id,type,id,user.id]);
   if(type==='property'&&linked.rowCount&&String(doc.mime_type).startsWith('image/')){
    const url=fileUrl(doc.id);
    const order=await client.query('SELECT COALESCE(MAX(sort_order),-1)+1 AS n FROM property_images WHERE property_id=$1',[id]);
    await client.query('INSERT INTO property_images(id,property_id,image_url,alt_text,sort_order) VALUES($1,$2,$3,$4,$5)',[crypto.randomUUID(),id,url,doc.file_name,order.rows[0].n]);
    await client.query("UPDATE properties SET image_url=CASE WHEN image_url='' THEN $1 ELSE image_url END,image_urls=concat_ws(chr(10),NULLIF(image_urls,''),$1),updated_at=now() WHERE id=$2",[url,id]);
   }
   if(['content_page','service','product','media_asset'].includes(type)&&String(doc.mime_type).startsWith('image/')){
    const url=fileUrl(doc.id),table=adminEntities[type],field=type==='content_page'?'hero_image_url':'image_url';
    if(type==='media_asset')await client.query("UPDATE media_assets SET media_url=$1,storage_provider='database',storage_key=$2,mime_type=$3,file_size=$4,updated_at=now() WHERE id=$5",[url,doc.id,doc.mime_type,doc.file_size,id]);
    else await client.query('UPDATE '+table+' SET '+field+'=$1 WHERE id=$2',[url,id]);
   }
  }
  await client.query('COMMIT');
  return json({ok:true,attached:ids.length});
 }catch(error){await client.query('ROLLBACK');console.error('KIN attachment link failed:',error?.code||error?.message||'unknown database error');return json({error:'Files were uploaded, but could not be linked to the record. Please retry.'},500);}
 finally{client.release();}
}
