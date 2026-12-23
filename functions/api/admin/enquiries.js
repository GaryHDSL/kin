import {json,currentUser} from '../../_lib/auth.js';

const ALLOWED_STATUSES=new Set(['new','reviewing','responded','closed']);

export async function onRequestPut({request,env}){
 const user=await currentUser(request,env);
 if(user?.role!=='admin')return json({error:'Administrator access required.'},403);
 let data;
 try{data=await request.json();}catch{return json({error:'Invalid request body.'},400);}
 const id=String(data.id||'').trim();
 const status=String(data.status||'').trim();
 if(!id||!ALLOWED_STATUSES.has(status))return json({error:'A valid enquiry ID and status are required.'},400);
 const result=await env.DB.prepare('UPDATE enquiries SET status=? WHERE id=? RETURNING id,status').bind(status,id).first();
 if(!result)return json({error:'Customer enquiry not found.'},404);
 await env.DB.prepare("INSERT INTO audit_logs(id,actor_user_id,action,entity_type,entity_id,details) VALUES(?,?, 'update','enquiry',?,?)").bind(crypto.randomUUID(),user.id,id,JSON.stringify({status})).run();
 return json({ok:true,enquiry:result});
}
