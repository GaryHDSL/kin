const json = (data, status = 200, headers = {}) => new Response(JSON.stringify(data), {
  status, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", ...headers }
});
const id = () => crypto.randomUUID();
const enc = new TextEncoder();
const b64url = bytes => btoa(String.fromCharCode(...new Uint8Array(bytes))).replace(/\+/g,"-").replace(/\//g,"_").replace(/=+$/,"");
const fromB64url = value => Uint8Array.from(atob(value.replace(/-/g,"+").replace(/_/g,"/")), c => c.charCodeAt(0));
async function digest(value) {
  const bytes = await crypto.subtle.digest("SHA-256", enc.encode(value));
  return b64url(bytes);
}
async function passwordHash(password, salt = b64url(crypto.getRandomValues(new Uint8Array(16)))) {
  const key = await crypto.subtle.importKey("raw", enc.encode(password), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits({ name:"PBKDF2", salt:enc.encode(salt), iterations:310000, hash:"SHA-256" }, key, 256);
  return salt + "." + b64url(bits);
}
async function passwordVerify(password, stored) {
  const [salt, expected] = String(stored || "").split(".");
  if (!salt || !expected) return false;
  const actual = await passwordHash(password, salt);
  return actual.split(".")[1] === expected;
}
function cookie(request, name) {
  const part = (request.headers.get("Cookie") || "").split(";").map(x => x.trim()).find(x => x.startsWith(name + "="));
  return part ? decodeURIComponent(part.slice(name.length + 1)) : "";
}
function secureCookie(value, maxAge) {
  return "kin_session=" + encodeURIComponent(value) + "; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=" + maxAge;
}
function clearCookie() {
  return "kin_session=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0";
}
async function body(request) {
  try { return await request.json(); } catch { return {}; }
}
async function currentUser(request, env) {
  const token = cookie(request, "kin_session");
  if (!token) return null;
  const row = await env.nova8i.prepare(
    "SELECT p.id,p.email,p.full_name,p.phone,p.role,s.csrf_token FROM sessions s JOIN profiles p ON p.id=s.user_id WHERE s.token_hash=? AND s.expires_at > datetime('now')"
  ).bind(await digest(token)).first();
  return row || null;
}
function sameOrigin(request) {
  const origin = request.headers.get("Origin");
  if (!origin) return true;
  return new URL(origin).host === new URL(request.url).host;
}
async function requireUser(request, env) {
  const user = await currentUser(request, env);
  if (!user) throw new Error("AUTH_REQUIRED");
  if (!sameOrigin(request)) throw new Error("BAD_ORIGIN");
  return user;
}
async function handleApi(request, env) {
  if (!env.nova8i) return json({ error:"D1 database binding nova8i is missing." }, 503);
  const url = new URL(request.url);
  const action = url.searchParams.get("action") || url.pathname.split("/").filter(Boolean).pop() || "";
  try {
    if (request.method === "GET" && action === "properties") {
      const rows = await env.nova8i.prepare(
        "SELECT id,title,description,property_type,listing_type,price,currency,address,suburb,city,bedrooms,bathrooms,parking_spaces,floor_size,erf_size,features_json,image_urls_json,created_at FROM properties WHERE status='published' ORDER BY created_at DESC LIMIT 100"
      ).all();
      return json({ properties:(rows.results || []).map(row => ({ ...row, features:safeArray(row.features_json), image_urls:safeArray(row.image_urls_json) })) });
    }
    if (request.method === "GET" && action === "me") {
      const user = await currentUser(request, env);
      return json({ user: user ? { id:user.id,email:user.email,full_name:user.full_name,phone:user.phone,role:user.role } : null, csrf:user?.csrf_token || null });
    }
    if (request.method === "POST" && action === "register") {
      if (!sameOrigin(request)) return json({error:"Invalid request origin."},403);
      const data = await body(request), email = String(data.email || "").trim().toLowerCase();
      const fullName = String(data.full_name || "").trim(), password = String(data.password || "");
      if (!fullName || !/^\S+@\S+\.\S+$/.test(email) || password.length < 10) return json({error:"Enter your name, a valid email and a password of at least 10 characters."},422);
      const userId=id(), token=b64url(crypto.getRandomValues(new Uint8Array(32))), csrf=id();
      try {
        await env.nova8i.prepare("INSERT INTO profiles(id,email,password_hash,full_name,phone) VALUES(?,?,?,?,?)")
          .bind(userId,email,await passwordHash(password),fullName,String(data.phone || "")).run();
      } catch { return json({error:"An account with this email may already exist."},409); }
      await env.nova8i.prepare("INSERT INTO sessions(id,user_id,token_hash,csrf_token,expires_at) VALUES(?,?,?,?,datetime('now','+7 days'))")
        .bind(id(),userId,await digest(token),csrf).run();
      return json({message:"Account created.",user:{id:userId,email,full_name:fullName,role:"client"}},201,{ "set-cookie":secureCookie(token,604800) });
    }
    if (request.method === "POST" && action === "login") {
      if (!sameOrigin(request)) return json({error:"Invalid request origin."},403);
      const data=await body(request), email=String(data.email || "").trim().toLowerCase();
      const user=await env.nova8i.prepare("SELECT id,email,password_hash,full_name,phone,role FROM profiles WHERE email=?").bind(email).first();
      if (!user || !(await passwordVerify(String(data.password || ""),user.password_hash))) return json({error:"Email or password is incorrect."},401);
      const token=b64url(crypto.getRandomValues(new Uint8Array(32))), csrf=id();
      await env.nova8i.prepare("INSERT INTO sessions(id,user_id,token_hash,csrf_token,expires_at) VALUES(?,?,?,?,datetime('now','+7 days'))")
        .bind(id(),user.id,await digest(token),csrf).run();
      return json({message:"Signed in.",user:{id:user.id,email:user.email,full_name:user.full_name,role:user.role},csrf},200,{ "set-cookie":secureCookie(token,604800) });
    }
    if (request.method === "POST" && action === "logout") {
      const user=await requireUser(request,env), data=await body(request);
      if (!data.csrf || data.csrf !== user.csrf_token) return json({error:"Security token expired. Refresh and try again."},403);
      const token=cookie(request,"kin_session");
      await env.nova8i.prepare("DELETE FROM sessions WHERE token_hash=?").bind(await digest(token)).run();
      return json({message:"Signed out."},200,{ "set-cookie":clearCookie() });
    }
    if (request.method === "POST" && action === "agent-register") {
      if (!sameOrigin(request)) return json({error:"Invalid request origin."},403);
      const data=await body(request), email=String(data.email||"").trim().toLowerCase(), fullName=String(data.full_name||"").trim(), agency=String(data.agency_name||"").trim(), password=String(data.password||"");
      if (!fullName || !agency || !/^\S+@\S+\.\S+$/.test(email) || password.length<10) return json({error:"Complete all fields and use a password of at least 10 characters."},422);
      const userId=id();
      try {
        await env.nova8i.batch([
          env.nova8i.prepare("INSERT INTO profiles(id,email,password_hash,full_name,phone) VALUES(?,?,?,?,?)").bind(userId,email,await passwordHash(password),fullName,String(data.phone||"")),
          env.nova8i.prepare("INSERT INTO agent_applications(id,user_id,agency_name) VALUES(?,?,?)").bind(id(),userId,agency)
        ]);
      } catch { return json({error:"An account with this email may already exist."},409); }
      return json({message:"Agent application submitted for approval."},201);
    }
    if (request.method === "GET" && action === "agent-listings") {
      const user=await requireUser(request,env);
      if (user.role!=="agent") return json({error:"Agent approval is required."},403);
      const rows=await env.nova8i.prepare("SELECT id,title,listing_type,price,currency,suburb,city,status,created_at FROM properties WHERE agent_id=? ORDER BY created_at DESC").bind(user.id).all();
      return json({listings:rows.results || []});
    }
    if (request.method === "POST" && action === "agent-listings") {
      const user=await requireUser(request,env), data=await body(request);
      if (user.role!=="agent") return json({error:"Agent approval is required."},403);
      const title=String(data.title||"").trim();
      if (!title || !["sale","rent"].includes(data.listing_type)) return json({error:"A title and valid listing type are required."},422);
      await env.nova8i.prepare("INSERT INTO properties(id,agent_id,title,description,property_type,listing_type,price,currency,address,suburb,city,bedrooms,bathrooms,features_json,image_urls_json,status) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,'pending_review')")
        .bind(id(),user.id,title,String(data.description||""),String(data.property_type||"residential"),data.listing_type,Number(data.price||0),"ZAR",String(data.address||""),String(data.suburb||""),String(data.city||""),data.bedrooms===""?null:Number(data.bedrooms),data.bathrooms===""?null:Number(data.bathrooms),JSON.stringify(Array.isArray(data.features)?data.features:[]),JSON.stringify(Array.isArray(data.image_urls)?data.image_urls:[])).run();
      return json({message:"Listing submitted for review."},201);
    }
    if (request.method === "POST" && action === "enquiries") {
      const user=await requireUser(request,env), data=await body(request);
      const description=String(data.description||"").trim(), service=String(data.service_type||"").trim();
      if (!description || !service) return json({error:"Describe the service you need."},422);
      await env.nova8i.prepare("INSERT INTO enquiries(id,client_id,property_id,service_type,property_location,description) VALUES(?,?,?,?,?,?)")
        .bind(id(),user.id,data.property_id||null,service,String(data.property_location||""),description).run();
      return json({message:"Enquiry submitted."},201);
    }
    if (request.method === "GET" && action === "enquiries") {
      const user=await requireUser(request,env);
      const rows=await env.nova8i.prepare("SELECT id,service_type,property_location,description,status,created_at FROM enquiries WHERE client_id=? ORDER BY created_at DESC LIMIT 50").bind(user.id).all();
      return json({enquiries:rows.results || []});
    }
    return json({error:"API route not found."},404);
  } catch (error) {
    if (error.message==="AUTH_REQUIRED") return json({error:"Please sign in to continue."},401);
    if (error.message==="BAD_ORIGIN") return json({error:"Invalid request origin."},403);
    console.error("KIN API error",error);
    return json({error:"The request could not be completed."},500);
  }
}
function safeArray(value) {
  try { const parsed=JSON.parse(value || "[]"); return Array.isArray(parsed)?parsed:[]; } catch { return []; }
}


export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === "/api" || url.pathname.startsWith("/api/")) {
      return handleApi(request, env);
    }
    if (!env.ASSETS) {
      return new Response("KIN static assets binding ASSETS is not configured.", { status: 503 });
    }
    return env.ASSETS.fetch(request);
  }
};
