import {json,currentUser} from '../_lib/auth.js';

export async function onRequestGet({request,env}){
  const user=await currentUser(request,env);
  if(user?.role!=='admin')return json({error:'Administrator access required.'},403);
  const url=new URL(request.url);
  const id=String(url.searchParams.get('id')||'');
  const enquiryId=String(url.searchParams.get('enquiry_id')||'');
  if(id){
    const result=await env.DB.pool.query('SELECT file_name,mime_type,file_data FROM enquiry_images WHERE id=$1',[id]);
    const image=result.rows[0];
    if(!image)return json({error:'Image not found.'},404);
    return new Response(image.file_data,{headers:{'content-type':image.mime_type,'content-disposition':'inline; filename="'+String(image.file_name).replace(/[\\r\\n"]/g,'_')+'"','x-content-type-options':'nosniff','cache-control':'private, no-store'}});
  }
  if(enquiryId){
    const result=await env.DB.pool.query('SELECT id,file_name,mime_type,file_size,created_at FROM enquiry_images WHERE enquiry_id=$1 ORDER BY created_at',[enquiryId]);
    return json({images:result.rows.map(image=>({...image,url:'/api/enquiry-images?id='+encodeURIComponent(image.id)}))});
  }
  return json({error:'Provide an enquiry ID or image ID.'},400);
}
