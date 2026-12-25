import {json,hashPassword,randomToken,sha256,setCookie} from '../../_lib/auth.js';

export async function onRequestPost({request,env}) {
  if(!env?.DB?.prepare || typeof env.DB.batch!=='function') {
    return json({error:'The D1 account database is unavailable or not ready.'},503);
  }

  const configuredEmail=String(env.ADMIN_EMAIL||'').trim().toLowerCase();
  const setupToken=String(env.ADMIN_SETUP_TOKEN||'');
  if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(configuredEmail)||setupToken.length<24) {
    return json({error:'Administrator setup is not configured. Set ADMIN_EMAIL and a secure ADMIN_SETUP_TOKEN in the KIN Pages project secrets.'},503);
  }

  let data;
  try { data=await request.json(); }
  catch { return json({error:'Invalid request.'},400); }

  const email=String(data.email||'').trim().toLowerCase();
  const token=String(data.setup_token||'');
  const password=String(data.password||'');
  const name=String(data.full_name||'Platform Administrator').trim().slice(0,160);
  if(email!==configuredEmail||token.length<24||password.length<12||password.length>1024||name.length<2) {
    return json({error:'The setup details are invalid. Check the configured administrator email, setup token and password (minimum 12 characters).'},403);
  }

  try {
    // Compare digests rather than returning early on a character-by-character
    // token comparison. The setup secret is never logged or returned.
    const suppliedDigest=await sha256(token);
    const configuredDigest=await sha256(setupToken);
    if(suppliedDigest!==configuredDigest)return json({error:'The setup details are invalid.'},403);

    const existing=await env.DB.prepare('SELECT id,role FROM users WHERE lower(email)=?').bind(email).first();
    if(existing?.role==='admin')return json({error:'An administrator account already exists. Use the normal sign-in page.'},409);

    const id=existing?.id||crypto.randomUUID();
    const passwordHash=await hashPassword(password);
    const sessionToken=randomToken();
    const sessionHash=await sha256(sessionToken);
    const csrf=randomToken();

    // D1 batch is transactional. The lock is inserted only when no admin
    // exists; the following writes are conditional on that lock.
    const results=await env.DB.batch([
      env.DB.prepare("INSERT INTO admin_bootstrap(id) SELECT 1 WHERE NOT EXISTS (SELECT 1 FROM users WHERE role='admin') ON CONFLICT(id) DO NOTHING"),
      env.DB.prepare("INSERT INTO users(id,full_name,email,phone,password_hash,role,status) SELECT ?,?,?,COALESCE((SELECT phone FROM users WHERE lower(email)=?),''),?,'admin','active' WHERE EXISTS (SELECT 1 FROM admin_bootstrap WHERE id=1) ON CONFLICT(email) DO UPDATE SET full_name=excluded.full_name,password_hash=excluded.password_hash,role='admin',status='active',updated_at=datetime('now') WHERE users.role<>'admin'")
        .bind(id,name,email,email,passwordHash),
      env.DB.prepare("INSERT INTO sessions(id,user_id,token_hash,csrf_token,expires_at) SELECT ?,?,?,?,datetime('now','+7 days') WHERE EXISTS (SELECT 1 FROM admin_bootstrap WHERE id=1) AND EXISTS (SELECT 1 FROM users WHERE id=? AND role='admin' AND status='active')")
        .bind(crypto.randomUUID(),id,sessionHash,csrf,id)
    ]);

    const lockChanges=Number(results?.[0]?.meta?.changes||0);
    const userChanges=Number(results?.[1]?.meta?.changes||0);
    const sessionChanges=Number(results?.[2]?.meta?.changes||0);
    if(lockChanges!==1||userChanges!==1||sessionChanges!==1) {
      return json({error:'One-time administrator setup was already completed or could not be claimed. No new administrator session was issued.'},409);
    }

    return json({ok:true,message:'Administrator account created. Save your password securely.',user:{email,role:'admin'}},201,{'set-cookie':setCookie(sessionToken)});
  } catch(error) {
    console.error('KIN D1 administrator bootstrap failed:',error?.message||'database error');
    return json({error:'Administrator setup could not be completed. Check that the latest KIN D1 migrations have been applied.'},503);
  }
}
