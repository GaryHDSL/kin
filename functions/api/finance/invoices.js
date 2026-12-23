import {json,currentUser} from '../../_lib/auth.js';
import {sendClientEmail} from '../../_lib/email.js';
export async function onRequestGet({request,env}){
 const user=await currentUser(request,env);if(!user)return json({error:'Please sign in.'},401);
 const sql=user.role==='admin'
  ?'SELECT * FROM invoices ORDER BY created_at DESC LIMIT 200'
  :user.role==='client'
   ?'SELECT * FROM invoices WHERE user_id=? ORDER BY created_at DESC LIMIT 100'
   :'SELECT * FROM invoices WHERE created_by=? ORDER BY created_at DESC LIMIT 100';
 const rows=await env.DB.prepare(sql).bind(...(user.role==='admin'?[]:[user.id])).all();
 const invoices=rows.results||[];
 for(const invoice of invoices){const items=await env.DB.prepare('SELECT description,quantity,unit_price,line_total FROM invoice_items WHERE invoice_id=? ORDER BY id').bind(invoice.id).all();invoice.items=items.results||[];}
 return json({invoices});
}
export async function onRequestPost({request,env}){
 const user=await currentUser(request,env);if(!user||!['engineer','admin'].includes(user.role))return json({error:'Engineer or administrator access required.'},403);
 let d;try{d=await request.json();}catch{return json({error:'Invalid request.'},400);}
 const quoteId=String(d.quotation_id||'');const q=quoteId?await env.DB.prepare('SELECT * FROM quotations WHERE id=?').bind(quoteId).first():null;
 if(quoteId&&!q)return json({error:'Quotation not found.'},404);
 if(q&&q.status!=='accepted')return json({error:'Invoices can only be created from accepted quotations.'},409);
 if(q&&user.role!=='admin'&&q.created_by!==user.id)return json({error:'You can only invoice your own quotation.'},403);
 if(q){const existing=await env.DB.prepare('SELECT id,invoice_number,status,total FROM invoices WHERE quotation_id=? ORDER BY created_at DESC LIMIT 1').bind(q.id).first();if(existing)return json({ok:true,id:existing.id,invoice_number:existing.invoice_number,status:existing.status,total:existing.total,existing:true});}
 if(!q&&(!Array.isArray(d.items)||!d.items.length||d.items.length>50))return json({error:'Add at least one invoice item.'},400);
 const clientRef=String(d.user_id||d.client_email||'').trim();
 const client=q?{id:q.user_id}:await env.DB.prepare("SELECT id,full_name,email,phone FROM users WHERE (id=? OR lower(email)=lower(?)) AND role='client' AND status='active'").bind(clientRef,clientRef).first();
 if(!client)return json({error:'Select an active client.'},400);
 const items=q?null:d.items.map(x=>({description:String(x.description||'').trim().slice(0,500),quantity:Number(x.quantity||1),unit_price:Number(x.unit_price||0)}));
 if(items?.some(x=>!x.description||!Number.isFinite(x.quantity)||x.quantity<=0||!Number.isFinite(x.unit_price)||x.unit_price<0))return json({error:'Check invoice item descriptions, quantities and prices.'},400);
 const subtotal=q?Number(q.subtotal):Math.round(items.reduce((s,x)=>s+x.quantity*x.unit_price,0)*100)/100,vatRegistered=q?Boolean(q.vat_registered):Boolean(d.vat_registered),vatRate=q?Number(q.vat_rate||0):(vatRegistered?Number(d.vat_rate||0):0);if(!Number.isFinite(vatRate)||vatRate<0||vatRate>100||(!vatRegistered&&vatRate!==0))return json({error:'Enter a valid VAT rate and confirm VAT registration.'},400);const tax=q?Number(q.tax_amount):Math.round((subtotal*vatRate/100)*100)/100,total=Math.round((subtotal+tax)*100)/100;
 const id=crypto.randomUUID(),number='P2FP-I-'+new Date().getFullYear()+'-'+id.slice(0,8).toUpperCase();
 const clientDb=await env.DB.pool.connect();try{await clientDb.query('BEGIN');await clientDb.query("INSERT INTO invoices(id,invoice_number,quotation_id,user_id,created_by,status,currency,subtotal,tax_amount,total,due_date,notes,project_name,project_description,project_location,client_name,client_email,client_phone,engineer_name,engineer_company,engineer_email,engineer_phone,vat_registered,vat_rate,terms) VALUES($1,$2,$3,$4,$5,'draft',$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22,$23,$24,$25)",[id,number,q?.id||null,client.id,user.id,q?.currency||'ZAR',subtotal,tax,total,d.due_date||null,String(d.notes||''),q?.project_name||String(d.project_name||''),q?.project_description||String(d.project_description||''),q?.project_location||String(d.project_location||''),q?.client_name||String(d.client_name||client.full_name||''),q?.client_email||String(d.client_email||client.email||''),q?.client_phone||String(d.client_phone||client.phone||''),q?.engineer_name||String(d.engineer_name||user.full_name||''),q?.engineer_company||String(d.engineer_company||''),q?.engineer_email||String(d.engineer_email||user.email||''),q?.engineer_phone||String(d.engineer_phone||user.phone||''),q?.vat_registered??Boolean(d.vat_registered),q?.vat_rate??Number(d.vat_rate||0),q?.terms||String(d.terms||'')]);const invoiceItems=q?(await clientDb.query('SELECT description,quantity,unit_price,line_total FROM quotation_items WHERE quotation_id=$1',[q.id])).rows:items.map(x=>({...x,line_total:x.quantity*x.unit_price}));for(const x of invoiceItems)await clientDb.query('INSERT INTO invoice_items(id,invoice_id,description,quantity,unit_price,line_total) VALUES($1,$2,$3,$4,$5,$6)',[crypto.randomUUID(),id,x.description,x.quantity,x.unit_price,x.line_total]);await clientDb.query('COMMIT');}catch(e){await clientDb.query('ROLLBACK');throw e;}finally{clientDb.release();}
 return json({ok:true,id,invoice_number:number,total},201);
}

export async function onRequestPatch({request,env}){
 const user=await currentUser(request,env);if(!user)return json({error:'Please sign in.'},401);
 let d;try{d=await request.json();}catch{return json({error:'Invalid request.'},400);}
 const id=String(d.id||''),action=String(d.action||'');if(!id||!['send','record_payment'].includes(action))return json({error:'Choose an invoice and valid action.'},400);
 const invoice=await env.DB.prepare('SELECT id,invoice_number,user_id,created_by,status,total,amount_paid FROM invoices WHERE id=?').bind(id).first();if(!invoice)return json({error:'Invoice not found.'},404);
 if(user.role==='client')return json({error:'Clients cannot change invoice payment records.'},403);
 if(!['admin','engineer'].includes(user.role)||(user.role!=='admin'&&invoice.created_by!==user.id))return json({error:'You cannot manage this invoice.'},403);
 if(action==='send'){
  if(invoice.status!=='draft')return json({error:'Only draft invoices can be sent.'},409);
  await env.DB.prepare("UPDATE invoices SET status='issued',issued_at=now(),updated_at=now() WHERE id=?").bind(id).run();
  await env.DB.prepare("INSERT INTO notifications(id,user_id,title,message,channel,status,link_url) VALUES(?,?, 'New invoice', 'An engineer sent you an invoice.', 'in_app','unread','/client-dashboard.html')").bind(crypto.randomUUID(),invoice.user_id).run();
  const recipient=await env.DB.prepare('SELECT email,full_name FROM users WHERE id=?').bind(invoice.user_id).first();
  const mail=await sendClientEmail({to:recipient?.email,subject:'New KIN invoice '+invoice.invoice_number,text:'Hello '+(recipient?.full_name||'')+',\n\nAn invoice has been sent to your KIN Client Dashboard. Sign in to review the invoice and payment status.\n\nInvoice number: '+invoice.invoice_number+'\n\nKIN'});
  return json({ok:true,status:'issued',email_sent:mail.sent});
 }
 const amount=Number(d.amount),reference=String(d.reference||'').trim().slice(0,160);
 if(!Number.isFinite(amount)||amount<=0||!reference)return json({error:'Enter a positive payment amount and payment reference.'},400);
 const remaining=Number(invoice.total)-Number(invoice.amount_paid);if(amount>remaining+0.005)return json({error:'Payment exceeds the remaining invoice balance.'},409);
 const newPaid=Number(invoice.amount_paid)+amount,status=newPaid>=Number(invoice.total)-0.005?'paid':'part_paid';
 const client=await env.DB.pool.connect();try{await client.query('BEGIN');await client.query('UPDATE invoices SET amount_paid=$1,status=$2,updated_at=now() WHERE id=$3',[newPaid,status,id]);await client.query('INSERT INTO invoice_payments(id,invoice_id,recorded_by,amount,reference) VALUES($1,$2,$3,$4,$5)',[crypto.randomUUID(),id,user.id,amount,reference]);await client.query('COMMIT');}catch(error){await client.query('ROLLBACK');throw error;}finally{client.release();}
 return json({ok:true,status,amount_paid:newPaid});
}
