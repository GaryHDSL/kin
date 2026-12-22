import {json,currentUser} from '../../_lib/auth.js';
export async function onRequestGet({request,env}){const user=await currentUser(request,env,{allowPending:true});return json({user:user?{id:user.id,full_name:user.full_name,email:user.email,role:user.role,status:user.status}:null});}
