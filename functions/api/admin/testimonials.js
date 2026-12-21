import {json,currentUser} from '../../_lib/auth.js';
export async function onRequestPut({request,env}){
 const user=await currentUser(request,env);if(user?.role!=='admin')return json({error:'Administrator access required.'},403);
 let d;try{d=await request.json();}catch{return json({error:'Invalid request.'},400);}
 const id=String(d.id||''),status=String(d.status||'');
 if(!id||!['approved','rejected'].includes(status))return json({error:'Invalid moderation decision.'},400);
 const row=await env.DB.prepare('UPDATE testimonials SET status=? WHERE id=? RETURNING id').bind(status,id).first();
 if(!row)return json({error:'Testimonial not found.'},404);
 return json({ok:true,status});
}
