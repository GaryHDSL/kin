import {json,randomToken,sha256} from '../../_lib/auth.js';
export async function onRequestGet({request,env}){
 const clientId=String(process.env.GOOGLE_CLIENT_ID||'');
 if(!clientId)return json({error:'Google sign-in is not configured yet. Add GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET in Railway Variables.'},503);
 const url=new URL(request.url),state=randomToken(),stateHash=await sha256(state);
 const redirectTo=url.searchParams.get('next')||'/client-dashboard.html';
 const safeRedirect=redirectTo.startsWith('/')&&!redirectTo.startsWith('//')?redirectTo:'/client-dashboard.html';
 await env.DB.prepare("INSERT INTO oauth_states(state_hash,redirect_to,expires_at) VALUES(?,?,now()+interval '10 minutes')").bind(stateHash,safeRedirect).run();
 const callback=process.env.GOOGLE_REDIRECT_URI||new URL('/api/auth/google/callback',url.origin).toString();
 const target=new URL('https://accounts.google.com/o/oauth2/v2/auth');
 target.searchParams.set('client_id',clientId);target.searchParams.set('redirect_uri',callback);
 target.searchParams.set('response_type','code');target.searchParams.set('scope','openid email profile');
 target.searchParams.set('state',state);target.searchParams.set('prompt','select_account');
 return new Response(null,{status:302,headers:{location:target.toString(),'set-cookie':'kin_oauth_state='+encodeURIComponent(state)+'; Path=/api/auth/google; Max-Age=600; HttpOnly; Secure; SameSite=Lax','cache-control':'no-store'}});
}
