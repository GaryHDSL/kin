import {json,currentUser} from '../../_lib/auth.js';
const allowed=new Set(['application/pdf','image/jpeg','image/png','image/webp','application/vnd.openxmlformats-officedocument.wordprocessingml.document']);
export async function onRequestGet({request,env}){
 const user=await currentUser(request,env);if(!user)return json({error:'Please sign in.'},401);
 const url=new URL(request.url),id=url.searchParams.get('download');
 if(id){
  const row=await env.DB.pool.query('SELECT user_id,file_name,mime_type,file_data FROM documents WHERE id=$1',[id]);
  const doc=row.rows[0];if(!doc)return json({error:'Document not found.'},404);
  if(doc.user_id!==user.id&&user.role!=='admin')return json({error:'Forbidden.'},403);
  if(!doc.file_data)return json({error:'Document data unavailable.'},404);
  const name=String(doc.file_name).replace(/[\r\n"]/g,'_');
  return new Response(doc.file_data,{headers:{'content-type':doc.mime_type,'content-disposition':'attachment; filename="'+name+'"','cache-control':'private, no-store'}});
 }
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
 if(!bytes.length||bytes.length>5*1024*1024)return json({error:'Each document must be smaller than 5 MB.'},413);
 const id=crypto.randomUUID();
 await env.DB.pool.query('INSERT INTO documents(id,user_id,title,file_name,mime_type,purpose,visibility,file_data,file_size) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9)',[id,user.id,title,fileName,mime,purpose,'admin',bytes,bytes.length]);
 return json({ok:true,id},201);
}
