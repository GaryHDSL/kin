import {json,currentUser} from '../../_lib/auth.js';
export async function onRequestGet({request,env}){
 const user=await currentUser(request,env);if(!user)return json({error:'Please sign in.'},401);
 const sql=user.role==='admin'
  ?'SELECT * FROM invoices ORDER BY created_at DESC LIMIT 200'
  :user.role==='client'
   ?'SELECT * FROM invoices WHERE user_id=? ORDER BY created_at DESC LIMIT 100'
   :'SELECT * FROM invoices WHERE created_by=? ORDER BY created_at DESC LIMIT 100';
 const rows=await env.DB.prepare(sql).bind(...(user.role==='admin'?[]:[user.id])).all();
 return json({invoices:rows.results||[]});
}
export async function onRequestPost({request,env}){
 const user=await currentUser(request,env);if(!user||!['engineer','admin'].includes(user.role))return json({error:'Engineer or administrator access required.'},403);
 let d;try{d=await request.json();}catch{return json({error:'Invalid request.'},400);}
 const quoteId=String(d.quotation_id||'');const q=await env.DB.prepare('SELECT * FROM quotations WHERE id=?').bind(quoteId).first();
 if(!q)return json({error:'Quotation not found.'},404);
 if(user.role!=='admin'&&q.created_by!==user.id)return json({error:'You can only invoice your own quotation.'},403);
 const id=crypto.randomUUID(),number='P2FP-I-'+new Date().getFullYear()+'-'+id.slice(0,8).toUpperCase();
 const clientDb=await env.DB.pool.connect();try{await clientDb.query('BEGIN');await clientDb.query("INSERT INTO invoices(id,invoice_number,quotation_id,user_id,created_by,status,currency,subtotal,tax_amount,total,due_date,notes) VALUES($1,$2,$3,$4,$5,'draft',$6,$7,$8,$9,$10,$11)",[id,number,q.id,q.user_id,user.id,q.currency,q.subtotal,q.tax_amount,q.total,d.due_date||null,String(d.notes||'')]);const items=await clientDb.query('SELECT description,quantity,unit_price,line_total FROM quotation_items WHERE quotation_id=$1',[q.id]);for(const x of items.rows)await clientDb.query('INSERT INTO invoice_items(id,invoice_id,description,quantity,unit_price,line_total) VALUES($1,$2,$3,$4,$5,$6)',[crypto.randomUUID(),id,x.description,x.quantity,x.unit_price,x.line_total]);await clientDb.query('COMMIT');}catch(e){await clientDb.query('ROLLBACK');throw e;}finally{clientDb.release();}
 return json({ok:true,id,invoice_number:number,total:q.total},201);
}