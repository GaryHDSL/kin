import {json,cookie,sha256,sessionCookie} from "../../_lib/auth.js";
export async function onRequestPost({request,env}){const token=cookie(request,"kin_session");if(token)await env.DB.prepare("DELETE FROM sessions WHERE token_hash=?").bind(await sha256(token)).run();return json({ok:true},200,{"set-cookie":sessionCookie("",0)})}
