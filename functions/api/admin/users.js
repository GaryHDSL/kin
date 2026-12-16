import {json,currentUser} from "../../_lib/auth.js";
export async function onRequestGet({request,env}){
  const actor=await currentUser(request,env);
  if(!actor)return json({error:"Please sign in."},401);
  if(actor.role!=="admin"||actor.status!=="active")return json({error:"Administrator access required."},403);
  const result=await env.DB.prepare("SELECT id,full_name,email,phone,role,status,created_at FROM users ORDER BY created_at DESC LIMIT 200").all();
  return json({users:result.results||[]});
}
