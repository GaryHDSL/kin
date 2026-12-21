import {json,hashPassword,sha256} from '../../../_lib/auth.js';

export async function onRequestPost({request,env}) {
  let data;
  try { data=await request.json(); } catch { return json({error:'Invalid reset request.'},400); }
  const token=String(data.token||'').trim();
  const password=String(data.password||'');
  if(!token) return json({error:'This reset link is missing or invalid. Request a new link.'},400);
  if(password.length<10) return json({error:'Use a password of at least 10 characters.'},400);
  if(!env.DB?.pool) return json({error:'Password recovery is temporarily unavailable. Please try again later.'},503);

  const client=await env.DB.pool.connect();
  try {
    await client.query('BEGIN');
    const tokenHash=await sha256(token);
    // Lock the one-time token so two simultaneous submissions cannot both use it.
    const record=await client.query(
      "SELECT id,user_id FROM password_reset_tokens WHERE token_hash=$1 AND used_at IS NULL AND expires_at>now() FOR UPDATE",
      [tokenHash]
    );
    if(!record.rows[0]) {
      await client.query('ROLLBACK');
      return json({error:'This reset link is invalid or has expired. Request a new link.'},400);
    }

    const passwordHash=await hashPassword(password);
    const updated=await client.query(
      'UPDATE users SET password_hash=$1,updated_at=now() WHERE id=$2 RETURNING id',
      [passwordHash,record.rows[0].user_id]
    );
    if(!updated.rows[0]) {
      await client.query('ROLLBACK');
      return json({error:'The account for this reset link could not be found. Request a new link.'},400);
    }

    await client.query(
      'UPDATE password_reset_tokens SET used_at=now() WHERE id=$1 AND used_at IS NULL AND expires_at>now()',
      [record.rows[0].id]
    );
    await client.query('DELETE FROM sessions WHERE user_id=$1',[record.rows[0].user_id]);
    await client.query(
      'DELETE FROM password_reset_tokens WHERE user_id=$1 AND id<>$2',
      [record.rows[0].user_id,record.rows[0].id]
    );
    await client.query('COMMIT');
    return json({ok:true,message:'Your password has been updated. You can now sign in.'});
  } catch(error) {
    await client.query('ROLLBACK').catch(()=>{});
    console.error('KIN password reset confirmation failed:',error?.message||error);
    return json({error:'Your password could not be updated. Please request a new reset link.'},500);
  } finally {
    client.release();
  }
}
