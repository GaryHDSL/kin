const COOKIE = "kin_session";
const SESSION_DAYS = 14;
const ITERATIONS = 310000;

const json = (data, status = 200, headers = {}) => new Response(JSON.stringify(data), {
  status, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", ...headers }
});
const b64url = bytes => btoa(String.fromCharCode(...new Uint8Array(bytes))).replace(/\+/g,"-").replace(/\//g,"_").replace(/=+$/,"");
const fromB64url = value => Uint8Array.from(atob(value.replace(/-/g,"+").replace(/_/g,"/")), c => c.charCodeAt(0));
const hex = bytes => [...new Uint8Array(bytes)].map(x=>x.toString(16).padStart(2,"0")).join("");
const digest = async value => hex(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value)));
const uuid = () => crypto.randomUUID();
const now = () => new Date().toISOString();
function cookie(request) {
  const raw = request.headers.get("Cookie") || "";
  const part = raw.split(";").map(x=>x.trim()).find(x=>x.startsWith(COOKIE+"="));
  return part ? decodeURIComponent(part.slice(COOKIE.length+1)) : "";
}
function cookieHeader(value, maxAge = SESSION_DAYS*86400) {
  return `${COOKIE}=${encodeURIComponent(value)}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${maxAge}`;
}
function originOK(request) {
  const origin = request.headers.get("Origin");
  return !origin || origin === new URL(request.url).origin;
}
async function passwordHash(password, saltBytes = crypto.getRandomValues(new Uint8Array(16))) {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(password), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits({name:"PBKDF2",hash:"SHA-256",salt:saltBytes,iterations:ITERATIONS},key,256);
  return `pbkdf2$${ITERATIONS}$${b64url(saltBytes)}$${b64url(bits)}`;
}
async function passwordMatches(password, stored) {
  try {
    const [scheme, rounds, salt, expected] = stored.split("$");
    if (scheme !== "pbkdf2" || Number(rounds) !== ITERATIONS) return false;
    const actual = await passwordHash(password, fromB64url(salt));
    return actual === stored;
  } catch { return false; }
}
async function createSession(db, userId) {
  const token = b64url(crypto.getRandomValues(new Uint8Array(32)));
  const csrf = b64url(crypto.getRandomValues(new Uint8Array(24)));
  const expires = new Date(Date.now()+SESSION_DAYS*86400000).toISOString();
  await db.prepare("INSERT INTO sessions (id,user_id,token_hash,csrf_token,expires_at) VALUES (?,?,?,?,?)")
    .bind(uuid(),userId,await digest(token),csrf,expires).run();
  return {token,csrf};
}
async function getSession(request, db) {
  const token = cookie(request);
  if (!token) return null;
  const row = await db.prepare("SELECT p.id,p.email,p.full_name,p.phone,p.role,s.csrf_token FROM sessions s JOIN profiles p ON p.id=s.user_id WHERE s.token_hash=? AND s.expires_at>? LIMIT 1")
    .bind(await digest(token),now()).first();
  return row ? {user:row,token} : null;
}
function requireCsrf(request, session) {
  return Boolean(session && request.headers.get("X-CSRF-Token") && request.headers.get("X-CSRF-Token") === session.user.csrf_token);
}
function parseJson(request) { return request.json().catch(()=>({})); }
function publicProfile(row) { return {id:row.id,email:row.email,full_name:row.full_name,phone:row.phone,role:row.role}; }

async function api(request, env) {
  const db = env.nova8i;
  if (!db) return json({error:"Database binding is unavailable."},503);
  const url = new URL(request.url), path = url.pathname, method = request.method;
  if (!originOK(request)) return json({error:"Request origin rejected."},403);
  const session = await getSession(request,db);

  if (path === "/api/health" && method === "GET") return json({ok:true,service:"KIN API"});
  if (path === "/api/auth/register" && method === "POST") {
    const d = await parseJson(request);
    const email = String(d.email||"").trim().toLowerCase(), password = String(d.password||"");
    const fullName = String(d.full_name||"").trim(), phone = String(d.phone||"").trim();
    const isAgent = d.user_type === "agent", agency = String(d.agency_name||"").trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || password.length < 10 || password.length > 200 || fullName.length < 2 || fullName.length > 120)
      return json({error:"Enter a valid email, full name and password of at least 10 characters."},400);
    if (phone.length > 40 || agency.length > 160 || (isAgent && !agency)) return json({error:"Please check your phone number and agency details."},400);
    const exists = await db.prepare("SELECT id FROM profiles WHERE email=? COLLATE NOCASE").bind(email).first();
    if (exists) return json({error:"An account with this email already exists. Please sign in."},409);
    const id = uuid(), hashed = await passwordHash(password);
    await db.prepare("INSERT INTO profiles (id,email,password_hash,full_name,phone,role) VALUES (?,?,?,?,?,'client')")
      .bind(id,email,hashed,fullName,phone).run();
    if (isAgent) await db.prepare("INSERT INTO agent_applications (id,user_id,agency_name,status) VALUES (?,?,?,'pending')")
      .bind(uuid(),id,agency).run();
    const auth = await createSession(db,id);
    const profile = {id,email,full_name:fullName,phone,role:"client"};
    return json({user:profile,csrf:auth.csrf,agent_application:isAgent?"pending":null},201,{"set-cookie":cookieHeader(auth.token)});
  }
  if (path === "/api/auth/login" && method === "POST") {
    const d = await parseJson(request), email = String(d.email||"").trim().toLowerCase(), password = String(d.password||"");
    const row = await db.prepare("SELECT * FROM profiles WHERE email=? COLLATE NOCASE").bind(email).first();
    if (!row || !(await passwordMatches(password,row.password_hash))) return json({error:"Email or password is incorrect."},401);
    const auth = await createSession(db,row.id);
    const app = row.role === "client" ? await db.prepare("SELECT status FROM agent_applications WHERE user_id=? ORDER BY created_at DESC LIMIT 1").bind(row.id).first() : null;
    return json({user:publicProfile(row),csrf:auth.csrf,agent_application:app?.status||null},200,{"set-cookie":cookieHeader(auth.token)});
  }
  if (path === "/api/auth/me" && method === "GET") {
    return session ? json({user:publicProfile(session.user),csrf:session.user.csrf_token}) : json({user:null},200);
  }
  if (path === "/api/auth/logout" && method === "POST") {
    if (!session || !requireCsrf(request,session)) return json({error:"Please sign in again."},401,{"set-cookie":cookieHeader("",0)});
    await db.prepare("DELETE FROM sessions WHERE token_hash=?").bind(await digest(session.token)).run();
    return json({ok:true},200,{"set-cookie":cookieHeader("",0)});
  }

  if (path === "/api/properties" && method === "GET") {
    const rows = await db.prepare("SELECT id,title,description,property_type,listing_type,price,currency,address,suburb,city,bedrooms,bathrooms,features_json,image_urls_json,status FROM properties WHERE status='published' ORDER BY created_at DESC LIMIT 100").all();
    const data = (rows.results||[]).map(p=>({...p,features:JSON.parse(p.features_json||"[]"),image_urls:JSON.parse(p.image_urls_json||"[]")})); 
    return json({properties:data});
  }

  if (path.startsWith("/api/") && !session) return json({error:"Please sign in to continue."},401);
  if (["POST","PUT","PATCH","DELETE"].includes(method) && !requireCsrf(request,session)) return json({error:"Session security check failed. Refresh and try again."},403);

  if (path === "/api/client/records" && method === "GET") {
    const id = session.user.id;
    const [enquiries,quotes,projects,testimonials] = await Promise.all([
      db.prepare("SELECT id,service_type,property_location,status,created_at FROM enquiries WHERE client_id=? ORDER BY created_at DESC LIMIT 10").bind(id).all(),
      db.prepare("SELECT id,reference,status,total_amount,currency,created_at FROM quotations WHERE client_id=? ORDER BY created_at DESC LIMIT 5").bind(id).all(),
      db.prepare("SELECT id,title,status,created_at FROM projects WHERE client_id=? ORDER BY created_at DESC LIMIT 5").bind(id).all(),
      db.prepare("SELECT id FROM testimonials WHERE client_id=?").bind(id).all()
    ]);
    return json({enquiries:enquiries.results||[],quotations:quotes.results||[],projects:projects.results||[],testimonial_count:testimonials.results?.length||0});
  }
  if (path === "/api/client/enquiries" && method === "POST") {
    const d=await parseJson(request), service=String(d.service_type||"").slice(0,1000), location=String(d.property_location||"").slice(0,300), description=String(d.description||"").slice(0,5000);
    if (!service || !description) return json({error:"Please select a service and describe your request."},400);
    await db.prepare("INSERT INTO enquiries (id,client_id,service_type,property_location,description,status) VALUES (?,?,?,?,?,'new')")
      .bind(uuid(),session.user.id,service,location,description).run();
    return json({ok:true},201);
  }
  if (path === "/api/client/testimonials" && method === "POST") {
    const d=await parseJson(request), name=String(d.display_name||"").trim().slice(0,80), body=String(d.testimonial||"").trim().slice(0,1500);
    if (!name || !body) return json({error:"Please enter your name and testimonial."},400);
    await db.prepare("INSERT INTO testimonials (id,client_id,author_name,body,project_title,project_url,status) VALUES (?,?,?,?,?,?,'pending')")
      .bind(uuid(),session.user.id,name,body,String(d.project_title||"").slice(0,120),String(d.project_url||"").slice(0,500)).run();
    return json({ok:true},201);
  }
  if (path === "/api/agent/properties" && method === "GET") {
    if (session.user.role !== "agent") return json({error:"Your agent application is awaiting Core Webber approval."},403);
    const rows=await db.prepare("SELECT id,title,listing_type,price,currency,suburb,city,status,created_at FROM properties WHERE agent_id=? ORDER BY created_at DESC").bind(session.user.id).all();
    return json({properties:rows.results||[]});
  }
  if (path === "/api/agent/properties" && method === "POST") {
    if (session.user.role !== "agent") return json({error:"Your agent application is awaiting Core Webber approval."},403);
    const d=await parseJson(request);
    const title=String(d.title||"").trim().slice(0,180), listing=String(d.listing_type||"");
    if (!title || !["sale","rent"].includes(listing) || !(Number(d.price)>=0)) return json({error:"Please enter a title, listing type and valid price."},400);
    const images=Array.isArray(d.image_urls)?d.image_urls.filter(x=>typeof x==="string" && /^https?:\/\//i.test(x)).slice(0,12):[];
    const features=Array.isArray(d.features)?d.features.map(x=>String(x).slice(0,80)).slice(0,30):[];
    await db.prepare("INSERT INTO properties (id,agent_id,title,description,listing_type,property_type,price,currency,address,suburb,city,bedrooms,bathrooms,features_json,image_urls_json,status) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,'pending_review')")
      .bind(uuid(),session.user.id,title,String(d.description||"").slice(0,5000),listing,String(d.property_type||"residential"),Number(d.price),"ZAR",String(d.address||"").slice(0,300),String(d.suburb||"").slice(0,120),String(d.city||"").slice(0,120),d.bedrooms===""||d.bedrooms==null?null:Number(d.bedrooms),d.bathrooms===""||d.bathrooms==null?null:Number(d.bathrooms),JSON.stringify(features),JSON.stringify(images)).run();
    return json({ok:true},201);
  }
  return json({error:"Not found."},404);
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname.startsWith("/api/")) {
      try { return await api(request,env); }
      catch (error) { console.error("KIN API error",error); return json({error:"The service could not complete this request. Please try again."},500); }
    }
    return env.ASSETS.fetch(request);
  }
};