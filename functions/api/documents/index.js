import {json,currentUser} from '../../_lib/auth.js';

const allowed=new Set(['application/pdf','image/jpeg','image/png','image/webp','image/gif','application/vnd.openxmlformats-officedocument.wordprocessingml.document']);
const purposeValues=new Set(['profile','identity','proof_of_address','agency_credentials','engineering_qualification','property','project','other']);
const text=(bytes,start,end)=>new TextDecoder().decode(bytes.subarray(start,end));
function matchesFileType(bytes,mime){
 if(mime==='application/pdf')return text(bytes,0,5)==='%PDF-';
 if(mime==='image/jpeg')return bytes[0]===0xff&&bytes[1]===0xd8&&bytes[2]===0xff;
 if(mime==='image/png')return bytes.length>=8&&[137,80,78,71,13,10,26,10].every((v,i)=>bytes[i]===v);
 if(mime==='image/webp')return text(bytes,0,4)==='RIFF'&&text(bytes,8,12)==='WEBP';
 if(mime==='image/gif')return ['GIF87a','GIF89a'].includes(text(bytes,0,6));
 if(mime==='application/vnd.openxmlformats-officedocument.wordprocessingml.document')return bytes[0]===0x50&&bytes[1]===0x4b;
 return false;
}
function decodeBase64(value){
 const clean=String(value||'').replace(/^data:[^,]+,/,'').replace(/\s/g,'');
 if(!clean||clean.length%4===1||!/^[A-Za-z0-9+/]*={0,2}$/.test(clean))throw new Error('Invalid file encoding.');
 const raw=atob(clean),bytes=new Uint8Array(raw.length);
 for(let i=0;i<raw.length;i++)bytes[i]=raw.charCodeAt(i);
 return bytes;
}
export async function onRequestGet({request,env}){
 const user=await currentUser(request,env,{allowPending:true});
 const url=new URL(request.url),id=url.searchParams.get('download');
 if(id){
  const doc=await env.DB.prepare('SELECT id,user_id,file_name,mime_type,file_data FROM documents WHERE id=?').bind(id).first();
  if(!doc)return json({error:'Document not found.'},404);
  let permitted=Boolean(user&&(doc.user_id===user.id||user.role==='admin'));
  if(!permitted){
   const access=await env.DB.prepare(`SELECT
    EXISTS(SELECT 1 FROM document_links l JOIN properties p ON l.entity_type='property' AND p.id=l.entity_id WHERE l.document_id=? AND p.status='published') OR
    EXISTS(SELECT 1 FROM document_links l WHERE l.document_id=? AND l.entity_type='media_asset') OR
    EXISTS(SELECT 1 FROM document_links l JOIN content_pages p ON l.entity_type='content_page' AND p.id=l.entity_id WHERE l.document_id=? AND p.status='published') OR
    EXISTS(SELECT 1 FROM document_links l JOIN services s ON l.entity_type='service' AND s.id=l.entity_id WHERE l.document_id=? AND s.status='active') OR
    EXISTS(SELECT 1 FROM document_links l JOIN products p ON l.entity_type='product' AND p.id=l.entity_id WHERE l.document_id=? AND p.status='active') AS allowed`)
    .bind(id,id,id,id,id).first();
   permitted=Boolean(access?.allowed);
  }
  if(!permitted)return json({error:'Forbidden.'},403);
  if(!doc.file_data)return json({error:'Document data unavailable.'},404);
  const name=String(doc.file_name).replace(/[\r\n"]/g,'_');
  return new Response(doc.file_data,{headers:{'content-type':doc.mime_type,'content-disposition':(String(doc.mime_type).startsWith('image/')?'inline':'attachment')+'; filename="'+name+'"','x-content-type-options':'nosniff','cache-control':'private, no-store'}});
 }
 if(!user)return json({error:'Please sign in.'},401);
 const adminSql="SELECT d.id,d.user_id,d.title,d.file_name,d.mime_type,d.file_size,d.purpose,d.created_at,EXISTS(SELECT 1 FROM document_links l WHERE l.document_id=d.id AND l.entity_type='user' AND l.entity_id=d.user_id) AS linked_to_account FROM documents d ORDER BY d.created_at DESC LIMIT 300";
 const userSql="SELECT d.id,d.title,d.file_name,d.mime_type,d.file_size,d.purpose,d.created_at,EXISTS(SELECT 1 FROM document_links l WHERE l.document_id=d.id AND l.entity_type='user' AND l.entity_id=d.user_id) AS linked_to_account FROM documents d WHERE d.user_id=? ORDER BY d.created_at DESC LIMIT 100";
 const rows=await env.DB.prepare(user.role==='admin'?adminSql:userSql).bind(...(user.role==='admin'?[]:[user.id])).all();
 return json({documents:rows.results||[]});
}
export async function onRequestPost({request,env}){
 const user=await currentUser(request,env,{allowPending:true});
 if(!user)return json({error:'Please sign in.'},401);
 let d;try{d=await request.json();}catch{return json({error:'Invalid request.'},400);}
 const fileName=String(d.file_name||'').replace(/[\r\n/\\]/g,'_').slice(0,180);
 const mime=String(d.mime_type||'').toLowerCase(),title=String(d.title||fileName).trim();
 const purpose=String(d.purpose||'profile').trim();
 if(!fileName||!title||title.length>180||!allowed.has(mime)||!purposeValues.has(purpose))return json({error:'Upload a supported PDF, JPG, PNG, WebP, GIF or DOCX file and select a valid document purpose.'},400);
 let bytes;try{bytes=decodeBase64(d.file_base64);}catch{return json({error:'Invalid file encoding.'},400);}
 if(!bytes.length||bytes.length>5*1024*1024)return json({error:'Each document must be 5 MB or smaller.'},413);
 if(!matchesFileType(bytes,mime))return json({error:'The file contents do not match the selected file type.'},400);
 const id=crypto.randomUUID();
 try{
  await env.DB.prepare('INSERT INTO documents(id,user_id,title,file_name,mime_type,purpose,visibility,file_data,file_size) VALUES(?,?,?,?,?,?,?,?,?)')
   .bind(id,user.id,title,fileName,mime,purpose,'admin',bytes,bytes.byteLength).run();
  return json({ok:true,id,purpose},201);
 }catch(error){
  console.error('KIN D1 document upload failed:',error?.message||'database error');
  return json({error:'The document could not be saved. Please try again.'},500);
 }
}
