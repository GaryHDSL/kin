import {json,currentUser} from '../../_lib/auth.js';
export async function onRequestGet({request,env}){
 const user=await currentUser(request,env);if(!user)return json({error:'Please sign in.'},401);
 const sql=user.role==='admin'
  ?'SELECT * FROM quotations ORDER BY created_at DESC LIMIT 200'
  :user.role==='client'
   ?'SELECT * FROM quotations WHERE user_id=? ORDER BY created_at DESC LIMIT 100'
   :'SELECT * FROM quotations WHERE created_by=? ORDER BY created_at DESC LIMIT 100';
 const rows=await env.DB.prepare(sql).bind(...(user.role==='admin'?[]:[user.id])).all();
 return json({quotations:rows.results||[]});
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