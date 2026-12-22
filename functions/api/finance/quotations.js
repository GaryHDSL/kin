import {json,currentUser} from '../../_lib/auth.js';
import {sendClientEmail} from '../../_lib/email.js';
export async function onRequestGet({request,env}){
 const user=await currentUser(request,env);if(!user)return json({error:'Please sign in.'},401);
 const sql=user.role==='admin'
  ?'SELECT * FROM quotations ORDER BY created_at DESC LIMIT 200'
  :user.role==='client'
   ?'SELECT * FROM quotations WHERE user_id=? ORDER BY created_at DESC LIMIT 100'
   :'SELECT * FROM quotations WHERE created_by=? ORDER BY created_at DESC LIMIT 100';
 const rows=await env.DB.prepare(sql).bind(...(user.role==='admin'?[]:[user.id])).all();
 const quotations=rows.results||[];
 for(const q of quotations){const items=await env.DB.prepare('SELECT description,quantity,unit_price,line_total FROM quotation_items WHERE quotation_id=? ORDER BY id').bind(q.id).all();q.items=items.results||[];}
 return json({quotations});
}
export async function onRequestPost({request,env}){
 const user=await currentUser(request,env);if(!user||!['engineer','admin'].includes(user.role))return json({error:'Engineer or administrator access required.'},403);
 let d;try{d=await request.json();}catch{return json({error:'Invalid request.'},400);}
 const clientRef=String(d.user_id||d.client_email||'').trim(),items=Array.isArray(d.items)?d.items:[],notes=String(d.notes||'');
 const client=await env.DB.prepare("SELECT id FROM users WHERE (id=? OR lower(email)=lower(?)) AND status='active'").bind(clientRef,clientRef).first();
 const clientId=client?.id||'';
 if(!client||!items.length||items.length>50)return json({error:'Select a client and add at least one quotation item.'},400);
 const clean=items.map(x=>({description:String(x.description||'').trim().slice(0,500),quantity:Number(x.quantity||1),unit_price:Number(x.unit_price||0)}));
 if(clean.some(x=>!x.description||!Number.isFinite(x.quantity)||x.quantity<=0||!Number.isFinite(x.unit_price)||x.unit_price<0))return json({error:'Check the quotation item descriptions, quantities and prices.'},400);
 const subtotal=clean.reduce((s,x)=>s+x.quantity*x.unit_price,0),tax=Math.max(0,Number(d.tax_amount)||0),total=subtotal+tax,id=crypto.randomUUID(),number='P2FP-Q-'+new Date().getFullYear()+'-'+id.slice(0,8).toUpperCase();
 const clientDb=await env.DB.pool.connect();try{await clientDb.query('BEGIN');await clientDb.query("INSERT INTO quotations(id,quote_number,user_id,created_by,status,currency,subtotal,tax_amount,total,notes,valid_until) VALUES($1,$2,$3,$4,'draft','ZAR',$5,$6,$7,$8,$9)",[id,number,clientId,user.id,subtotal,tax,total,notes,d.valid_until||null]);for(const x of clean)await clientDb.query('INSERT INTO quotation_items(id,quotation_id,description,quantity,unit_price,line_total) VALUES($1,$2,$3,$4,$5,$6)',[crypto.randomUUID(),id,x.description,x.quantity,x.unit_price,x.quantity*x.unit_price]);await clientDb.query('COMMIT');}catch(e){await clientDb.query('ROLLBACK');throw e;}finally{clientDb.release();}
 return json({ok:true,id,quote_number:number,total},201);
}

export async function onRequestPatch({request,env}){
 const user=await currentUser(request,env);if(!user)return json({error:'Please sign in.'},401);
 let d;try{d=await request.json();}catch{return json({error:'Invalid request.'},400);}
 const id=String(d.id||''),action=String(d.action||'');
 if(!id||!['send','accept','decline','view','delete'].includes(action))return json({error:'Choose a quotation and valid action.'},400);
 const q=await env.DB.prepare('SELECT id,quote_number,user_id,created_by,status,valid_until FROM quotations WHERE id=?').bind(id).first();
 if(!q)return json({error:'Quotation not found.'},404);
 if(user.role==='client'){
  if(q.user_id!==user.id)return json({error:'Quotation not found.'},404);
  if(action==='view'){
   await env.DB.prepare("UPDATE quotations SET viewed_at=COALESCE(viewed_at,now()),updated_at=now() WHERE id=?").bind(id).run();
   return json({ok:true,status:q.status});
  }
  if(!['accept','decline'].includes(action)||q.status!=='sent')return json({error:'This quotation is not awaiting your response.'},409);
  const status=action==='accept'?'accepted':'rejected';
  await env.DB.prepare('UPDATE quotations SET status=?,responded_at=now(),updated_at=now() WHERE id=? AND user_id=? AND status=\'sent\'').bind(status,id,user.id).run();
  return json({ok:true,status});
 }
 if(!['engineer','admin'].includes(user.role)||(user.role!=='admin'&&q.created_by!==user.id))return json({error:'You cannot manage this quotation.'},403);
 if(action==='delete'){
  if(q.status!=='draft')return json({error:'Only draft quotations can be deleted.'},409);
  await env.DB.prepare('DELETE FROM quotations WHERE id=?').bind(id).run();return json({ok:true});
 }
 if(action==='send'){
  if(q.status!=='draft')return json({error:'Only draft quotations can be sent.'},409);
  await env.DB.prepare("UPDATE quotations SET status='sent',issued_at=now(),updated_at=now() WHERE id=?").bind(id).run();
  await env.DB.prepare("INSERT INTO notifications(id,user_id,title,message,channel,status,link_url) VALUES(?,?, 'New quotation', 'An engineer sent you a quotation.', 'in_app','unread','/client-dashboard.html')").bind(crypto.randomUUID(),q.user_id).run();
  const client=await env.DB.prepare('SELECT email,full_name FROM users WHERE id=?').bind(q.user_id).first();
  const mail=await sendClientEmail({to:client?.email,subject:'New KIN quotation '+q.quote_number,text:'Hello '+(client?.full_name||'')+',\n\nA quotation has been sent to your KIN Client Dashboard. Sign in to review, download, accept or decline it.\n\nQuotation number: '+q.quote_number+'\n\nKIN'});
  return json({ok:true,status:'sent',email_sent:mail.sent});
 }
 return json({error:'Unsupported action.'},400);
}
