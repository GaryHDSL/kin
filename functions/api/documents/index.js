import {json,currentUser} from '../../_lib/auth.js';
const allowed=new Set(['application/pdf','image/jpeg','image/png','image/webp','image/gif','application/vnd.openxmlformats-officedocument.wordprocessingml.document']);
function matchesFileType(bytes,mime){
 if(mime==='application/pdf')return bytes.subarray(0,5).toString('ascii')==='%PDF-';
 if(mime==='image/jpeg')return bytes[0]===0xff&&bytes[1]===0xd8&&bytes[2]===0xff;
 if(mime==='image/png')return bytes.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10]));
 if(mime==='image/webp')return bytes.subarray(0,4).toString('ascii')==='RIFF'&&bytes.subarray(8,12).toString('ascii')==='WEBP';
 if(mime==='image/gif')return ['GIF87a','GIF89a'].includes(bytes.subarray(0,6).toString('ascii'));
 if(mime==='application/vnd.openxmlformats-officedocument.wordprocessingml.document')return bytes[0]===0x50&&bytes[1]===0x4b;
 return false;
}
export async function onRequestGet({request,env}){
 const user=await currentUser(request,env);
 const url=new URL(request.url),id=url.searchParams.get('download');
 if(id){
  const row=await env.DB.pool.query('SELECT user_id,file_name,mime_type,file_data FROM documents WHERE id=$1',[id]);
  const doc=row.rows[0];if(!doc)return json({error:'Document not found.'},404);
  let publicAccess=false;
  if(doc.user_id!==user?.id&&user?.role!=='admin'){
   try{const access=await env.DB.pool.query(`SELECT
    EXISTS(SELECT 1 FROM document_links l WHERE l.document_id=$1 AND l.entity_type='user' AND l.entity_id=$2) OR
    EXISTS(SELECT 1 FROM document_links l JOIN properties p ON l.entity_type='property' AND p.id=l.entity_id WHERE l.document_id=$1 AND p.owner_id=$2) OR
    EXISTS(SELECT 1 FROM document_links l JOIN service_requests r ON l.entity_type='service_request' AND r.id=l.entity_id WHERE l.document_id=$1 AND r.user_id=$2) OR
    EXISTS(SELECT 1 FROM document_links l JOIN testimonials t ON l.entity_type='testimonial' AND t.id=l.entity_id WHERE l.document_id=$1 AND t.user_id=$2) OR
    EXISTS(SELECT 1 FROM document_links l JOIN quotations q ON l.entity_type='quotation' AND q.id=l.entity_id WHERE l.document_id=$1 AND (q.user_id=$2 OR q.created_by=$2)) OR
    EXISTS(SELECT 1 FROM document_links l JOIN invoices i ON l.entity_type='invoice' AND i.id=l.entity_id WHERE l.document_id=$1 AND (i.user_id=$2 OR i.created_by=$2)) OR
    EXISTS(SELECT 1 FROM document_links l JOIN properties p ON l.entity_type='property' AND p.id=l.entity_id WHERE l.document_id=$1 AND p.status='published') OR
    EXISTS(SELECT 1 FROM document_links l WHERE l.document_id=$1 AND l.entity_type='media_asset') OR
    EXISTS(SELECT 1 FROM document_links l JOIN content_pages p ON l.entity_type='content_page' AND p.id=l.entity_id WHERE l.document_id=$1 AND p.status='published') OR
    EXISTS(SELECT 1 FROM document_links l JOIN services s ON l.entity_type='service' AND s.id=l.entity_id WHERE l.document_id=$1 AND s.status='active') OR
    EXISTS(SELECT 1 FROM document_links l JOIN products p ON l.entity_type='product' AND p.id=l.entity_id WHERE l.document_id=$1 AND p.status='active') OR
    EXISTS(SELECT 1 FROM document_links l JOIN opportunity_applications a ON l.entity_type='opportunity_application' AND a.id=l.entity_id JOIN marketplace_opportunities o ON o.id=a.opportunity_id WHERE l.document_id=$1 AND o.posted_by=$2) AS allowed`,[id,user?.id||'']);publicAccess=Boolean(access.rows[0]?.allowed);}catch(error){if(error?.code!=='42P01')throw error;}
  }
  if(doc.user_id!==user?.id&&user?.role!=='admin'&&!publicAccess)return json({error:'Forbidden.'},403);
  if(!doc.file_data)return json({error:'Document data unavailable.'},404);
  const name=String(doc.file_name).replace(/[\r\n"]/g,'_');
  const disposition=String(doc.mime_type).startsWith('image/')?'inline':'attachment';
  return new Response(doc.file_data,{headers:{'content-type':doc.mime_type,'content-disposition':disposition+'; filename="'+name+'"','x-content-type-options':'nosniff','cache-control':'private, no-store'}});
 }
 if(!user)return json({error:'Please sign in.'},401);
 const rows=await env.DB.prepare(user.role==='admin'?'SELECT id,user_id,title,file_name,mime_type,file_size,purpose,created_at FROM documents ORDER BY created_at DESC LIMIT 300':'SELECT id,title,file_name,mime_type,file_size,purpose,created_at FROM documents WHERE user_id=? ORDER BY created_at DESC LIMIT 100').bind(...(user.role==='admin'?[]:[user.id])).all();
 return json({documents:rows.results||[]});
}
export async function onRequestPost({request,env}){
 const user=await currentUser(request,env);if(!user)return json({error:'Please sign in.'},401);
 let d;try{d=await request.json();}catch{return json({error:'Invalid request.'},400);}
 const fileName=String(d.file_name||'').replace(/[\r\n/\\]/g,'_').slice(0,180),mime=String(d.mime_type||'').toLowerCase(),title=String(d.title||fileName).trim(),purpose=String(d.purpose||'profile');
 const base64=String(d.file_base64||'').replace(/^data:[^,]+,/,'');
 if(!fileName||!title||!allowed.has(mime)||!base64)return json({error:'Upload a PDF, JPG, PNG, WebP or DOCX file.'},400);
 let bytes;try{bytes=Buffer.from(base64,'base64');}catch{return json({error:'Invalid file encoding.'},400);}
 if(!bytes.length||bytes.length>5*1024*1024)return json({error:'Each document must be 5 MB or smaller.'},413);
 if(!matchesFileType(bytes,mime))return json({error:'The file contents do not match the selected file type.'},400);
 const id=crypto.randomUUID();
 await env.DB.pool.query('INSERT INTO documents(id,user_id,title,file_name,mime_type,purpose,visibility,file_data,file_size) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9)',[id,user.id,title,fileName,mime,purpose,'admin',bytes,bytes.length]);
 return json({ok:true,id},201);
}
