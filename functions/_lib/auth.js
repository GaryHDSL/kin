const encoder = new TextEncoder();
const b64 = bytes => btoa(String.fromCharCode(...new Uint8Array(bytes))).replace(/\+/g,"-").replace(/\//g,"_").replace(/=+$/,"");
const unb64 = value => Uint8Array.from(atob(value.replace(/-/g,"+").replace(/_/g,"/")), c=>c.charCodeAt(0));
export const json = (data,status=200,headers={}) => new Response(JSON.stringify(data),{status,headers:{"content-type":"application/json; charset=utf-8","cache-control":"no-store",...headers}});
export async function hashPassword(password){
 const salt=crypto.getRandomValues(new Uint8Array(16));
 const key=await crypto.subtle.importKey("raw",encoder.encode(password),"PBKDF2",false,["deriveBits"]);
 const bits=await crypto.subtle.deriveBits({name:"PBKDF2",salt,iterations:210000,hash:"SHA-256"},key,256);
 return `pbkdf2$${b64(salt)}$${b64(bits)}`;
}
export async function verifyPassword(password,stored){
 try{const [scheme,saltText,hashText]=stored.split("$");if(scheme!=="pbkdf2")return false;
 const key=await crypto.subtle.importKey("raw",encoder.encode(password),"PBKDF2",false,["deriveBits"]);
 const bits=await crypto.subtle.deriveBits({name:"PBKDF2",salt:unb64(saltText),iterations:210000,hash:"SHA-256"},key,256);
 const a=new Uint8Array(bits),b=unb64(hashText);return a.length===b.length&&a.every((v,i)=>v===b[i]);
 }catch{return false;}
}
export async function sha256(value){return b64(await crypto.subtle.digest("SHA-256",encoder.encode(value)));}
export function cookie(request,name){const part=(request.headers.get("cookie")||"").split(";").map(x=>x.trim()).find(x=>x.startsWith(name+"="));return part?decodeURIComponent(part.slice(name.length+1)):null;}
export function sessionCookie(token,maxAge=604800){return `kin_session=${encodeURIComponent(token)}; Path=/; Max-Age=${maxAge}; HttpOnly; Secure; SameSite=Lax`;}
export async function currentUser(request,env){
 const token=cookie(request,"kin_session");if(!token)return null;
 const row=await env.DB.prepare("SELECT u.id,u.full_name,u.email,u.role,u.status FROM sessions s JOIN users u ON u.id=s.user_id WHERE s.token_hash=? AND s.expires_at>datetime('now')").bind(await sha256(token)).first();
 return row||null;
}
export const badMethod=()=>json({error:"Method not allowed"},405,{allow:"POST"});
