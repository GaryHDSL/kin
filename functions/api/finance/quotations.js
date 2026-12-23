import {json,currentUser} from '../../_lib/auth.js';
import {sendClientEmail} from '../../_lib/email.js';
import {createQuotationPdf} from '../../_lib/quotation-pdf.js';

const own = (user, q) => user.role === 'admin' || (user.role === 'engineer' && q.created_by === user.id);
const cleanText = (value, max = 1000) => String(value ?? '').trim().slice(0, max);
const roundMoney = value => Math.round((value + Number.EPSILON) * 100) / 100;
const booleanValue = value => value === true || value === 'true' || value === 'on' || value === 1;

export function normalizeDraft(data) {
  const items = Array.isArray(data.items) ? data.items : [];
  if (items.length > 50) throw new Error('Add no more than 50 quotation items.');
  const cleanItems = items.filter(item => String(item.description ?? '').trim()).map(item => {
    const description = cleanText(item.description, 500);
    const quantity = Number(item.quantity);
    const unitPrice = Number(item.unit_price);
    if (!description || !Number.isFinite(quantity) || quantity <= 0 || quantity > 1000000 ||
        !Number.isFinite(unitPrice) || unitPrice < 0 || unitPrice > 100000000) {
      throw new Error('Check each item description, quantity and unit price.');
    }
    const storedQuantity=roundMoney(quantity),storedPrice=roundMoney(unitPrice);
    return {description, quantity:storedQuantity, unit_price:storedPrice, line_total:roundMoney(storedQuantity*storedPrice)};
  });
  const subtotal = roundMoney(cleanItems.reduce((sum, item) => sum + item.line_total, 0));
  const vatRegistered = booleanValue(data.vat_registered);
  if (!vatRegistered && Number(data.vat_rate || 0) !== 0) throw new Error('VAT rate must be zero when the engineer is not VAT registered.');
  const vatNumber = vatRegistered ? cleanText(data.vat_number, 30).replace(/\s/g,'') : '';
  if (vatRegistered && !/^4\d{9}$/.test(vatNumber)) throw new Error('Enter a 10-digit South African VAT registration number before charging VAT.');
  const vatRate = vatRegistered ? Number(data.vat_rate) : 0;
  if (!Number.isFinite(vatRate) || vatRate < 0 || vatRate > 100) throw new Error('Enter a VAT rate between 0 and 100 percent.');
  const taxAmount = roundMoney(subtotal * vatRate / 100);
  const validUntil = data.valid_until ? String(data.valid_until) : null;
  if (validUntil && (!/^\d{4}-\d{2}-\d{2}$/.test(validUntil) || Number.isNaN(Date.parse(validUntil)) || new Date(validUntil).toISOString().slice(0,10) !== validUntil)) throw new Error('Enter a valid quotation expiry date.');
  return {
    items: cleanItems, subtotal, vat_registered: vatRegistered, vat_number:vatNumber, vat_rate: vatRate, tax_amount: taxAmount,
    total: roundMoney(subtotal + taxAmount), valid_until: validUntil,
    project_name: cleanText(data.project_name, 180), project_description: cleanText(data.project_description, 5000),
    project_location: cleanText(data.project_location, 300), client_email: cleanText(data.client_email, 254).toLowerCase(),
    client_name: cleanText(data.client_name, 180), client_phone: cleanText(data.client_phone, 80),
    engineer_name: cleanText(data.engineer_name, 180), engineer_company: cleanText(data.engineer_company, 180),
    engineer_email: cleanText(data.engineer_email, 254).toLowerCase(), engineer_phone: cleanText(data.engineer_phone, 80),
    terms: cleanText(data.terms, 4000), notes: cleanText(data.notes, 4000)
  };
}

async function getRecord(env, id) {
  const quote = await env.DB.prepare('SELECT * FROM quotations WHERE id=?').bind(id).first();
  if (!quote) return null;
  const rows = await env.DB.prepare('SELECT description,quantity,unit_price,line_total FROM quotation_items WHERE quotation_id=? ORDER BY id').bind(id).all();
  quote.items = rows.results || [];
  if (!quote.client_name || !quote.client_email) {
    const client = await env.DB.prepare('SELECT full_name,email,phone FROM users WHERE id=?').bind(quote.user_id).first();
    quote.client_name ||= client?.full_name || '';
    quote.client_email ||= client?.email || '';
    quote.client_phone ||= client?.phone || '';
  }
  return quote;
}

async function resolveClient(env, email) {
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return null;
  return env.DB.prepare("SELECT id,full_name,email,phone FROM users WHERE lower(email)=lower(?) AND role='client' AND status='active'").bind(email).first();
}

async function replaceItems(client, id, items) {
  await client.query('DELETE FROM quotation_items WHERE quotation_id=$1', [id]);
  for (const item of items) {
    await client.query('INSERT INTO quotation_items(id,quotation_id,description,quantity,unit_price,line_total) VALUES($1,$2,$3,$4,$5,$6)',
      [crypto.randomUUID(), id, item.description, item.quantity, item.unit_price, item.line_total]);
  }
}

export async function onRequestGet({request,env}) {
  const user = await currentUser(request, env);
  if (!user) return json({error:'Please sign in.'}, 401);
  const url = new URL(request.url);
  const downloadId = url.searchParams.get('download');
  if (downloadId) {
    const quote = await getRecord(env, downloadId);
    if (!quote || (user.role === 'client' ? quote.user_id !== user.id : !own(user, quote))) return json({error:'Quotation not found.'}, 404);
    const pdf = createQuotationPdf(quote);
    return new Response(pdf, {status:200, headers:{
      'content-type':'application/pdf',
      'content-disposition':`attachment; filename="${quote.quote_number}.pdf"`,
      'cache-control':'private, no-store'
    }});
  }
  if (user.role === 'client') await env.DB.prepare("UPDATE quotations SET viewed_at=COALESCE(viewed_at,now()) WHERE user_id=? AND status='sent'").bind(user.id).run();
  await env.DB.prepare("UPDATE quotations SET status='expired',updated_at=now() WHERE status='sent' AND valid_until < CURRENT_DATE").bind().run();
  const sql = user.role === 'admin'
    ? 'SELECT * FROM quotations ORDER BY updated_at DESC LIMIT 200'
    : user.role === 'client'
      ? 'SELECT * FROM quotations WHERE user_id=? ORDER BY updated_at DESC LIMIT 100'
      : 'SELECT * FROM quotations WHERE created_by=? ORDER BY updated_at DESC LIMIT 100';
  const rows = await env.DB.prepare(sql).bind(...(user.role === 'admin' ? [] : [user.id])).all();
  const quotations = [];
  for (const row of rows.results || []) quotations.push(await getRecord(env, row.id));
  return json({quotations});
}

export async function onRequestPost({request,env}) {
  const user = await currentUser(request, env);
  if (!user || !['engineer','admin'].includes(user.role)) return json({error:'Engineer or administrator access required.'}, 403);
  let data; try { data = await request.json(); } catch { return json({error:'Invalid request.'}, 400); }
  let draft; try { draft = normalizeDraft(data); } catch (error) { return json({error:error.message}, 400); }
  const client = draft.client_email ? await resolveClient(env, draft.client_email) : null;
  if (draft.client_email && !client && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(draft.client_email)) return json({error:'Enter a valid client email address.'}, 400);
  const id = crypto.randomUUID();
  const number = `KIN-Q-${new Date().getFullYear()}-${id.replaceAll('-','').slice(0,12).toUpperCase()}`;
  const snapshot = {
    client_name:draft.client_name || client?.full_name || '', client_email:client?.email || draft.client_email, client_phone:draft.client_phone || client?.phone || '',
    engineer_name:draft.engineer_name || user.full_name, engineer_email:draft.engineer_email || user.email,
    engineer_phone:draft.engineer_phone || user.phone || '', engineer_company:draft.engineer_company
  };
  const db = await env.DB.pool.connect();
  try {
    await db.query('BEGIN');
    await db.query("INSERT INTO quotations(id,quote_number,user_id,created_by,status,currency,subtotal,tax_amount,total,notes,valid_until,project_name,project_description,project_location,client_name,client_email,client_phone,engineer_name,engineer_company,engineer_email,engineer_phone,vat_registered,vat_number,vat_rate,terms,delivery_status) VALUES($1,$2,$3,$4,'draft','ZAR',$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22,$23,'not_sent')",
      [id,number,client?.id||null,user.id,draft.subtotal,draft.tax_amount,draft.total,draft.notes,draft.valid_until,draft.project_name,draft.project_description,draft.project_location,snapshot.client_name,snapshot.client_email,snapshot.client_phone,snapshot.engineer_name,snapshot.engineer_company,snapshot.engineer_email,snapshot.engineer_phone,draft.vat_registered,draft.vat_number,draft.vat_rate,draft.terms]);
    await replaceItems(db, id, draft.items);
    await db.query('COMMIT');
  } catch (error) { await db.query('ROLLBACK'); throw error; } finally { db.release(); }
  return json({ok:true,id,quote_number:number,total:draft.total,status:'draft'}, 201);
}

export async function onRequestPatch({request,env}) {
  const user = await currentUser(request, env);
  if (!user) return json({error:'Please sign in.'}, 401);
  let data; try { data = await request.json(); } catch { return json({error:'Invalid request.'}, 400); }
  const id = String(data.id || ''), action = String(data.action || '');
  if (!id) return json({error:'Choose a quotation.'}, 400);
  const q = await env.DB.prepare('SELECT * FROM quotations WHERE id=?').bind(id).first();
  if (!q) return json({error:'Quotation not found.'}, 404);

  if (user.role === 'client') {
    if (q.user_id !== user.id) return json({error:'Quotation not found.'}, 404);
    if (action === 'view') {
      await env.DB.prepare("UPDATE quotations SET viewed_at=COALESCE(viewed_at,now()),updated_at=now() WHERE id=?").bind(id).run();
      return json({ok:true,status:q.status});
    }
    if (!['accept','decline'].includes(action) || q.status !== 'sent') return json({error:'This quotation is not awaiting your response.'}, 409);
    if (q.valid_until && new Date(q.valid_until) < new Date(new Date().toISOString().slice(0,10))) {
      await env.DB.prepare("UPDATE quotations SET status='expired',updated_at=now() WHERE id=? AND status='sent'").bind(id).run();
      return json({error:'This quotation has expired.'}, 409);
    }
    const status = action === 'accept' ? 'accepted' : 'declined';
    const db=await env.DB.pool.connect();
    try{
      await db.query('BEGIN');
      const updated=await db.query("UPDATE quotations SET status=$1,responded_at=now(),updated_at=now() WHERE id=$2 AND user_id=$3 AND status='sent' RETURNING id",[status,id,user.id]);
      if(!updated.rows.length){await db.query('ROLLBACK');return json({error:'This quotation is no longer awaiting a response.'},409);}
      await db.query("INSERT INTO notifications(id,user_id,title,message,channel,status,link_url) VALUES($1,$2,$3,$4,'in_app','unread','/engineer-dashboard.html')",
        [crypto.randomUUID(),q.created_by,'Quotation '+status,`${q.quote_number} was ${status} by the client.`]);
      await db.query('COMMIT');
    }catch(error){await db.query('ROLLBACK');throw error;}finally{db.release();}
    return json({ok:true,status});
  }
  if (!['engineer','admin'].includes(user.role) || !own(user,q)) return json({error:'You cannot manage this quotation.'}, 403);

  if (action === 'save') {
    if (q.status !== 'draft') return json({error:'Only draft quotations can be edited.'}, 409);
    let draft; try { draft = normalizeDraft(data); } catch (error) { return json({error:error.message}, 400); }
    const client = draft.client_email ? await resolveClient(env,draft.client_email) : null;
    if (draft.client_email && !client && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(draft.client_email)) return json({error:'Enter a valid client email address.'}, 400);
    const db = await env.DB.pool.connect();
    try {
      await db.query('BEGIN');
      await db.query("UPDATE quotations SET user_id=$1,subtotal=$2,tax_amount=$3,total=$4,notes=$5,valid_until=$6,project_name=$7,project_description=$8,project_location=$9,client_name=$10,client_email=$11,client_phone=$12,engineer_name=$13,engineer_company=$14,engineer_email=$15,engineer_phone=$16,vat_registered=$17,vat_number=$18,vat_rate=$19,terms=$20,updated_at=now() WHERE id=$21 AND status='draft'",
        [client?.id||null,draft.subtotal,draft.tax_amount,draft.total,draft.notes,draft.valid_until,draft.project_name,draft.project_description,draft.project_location,draft.client_name||client?.full_name||'',client?.email||draft.client_email,draft.client_phone||client?.phone||'',draft.engineer_name||user.full_name,draft.engineer_company,draft.engineer_email||user.email,draft.engineer_phone||user.phone||'',draft.vat_registered,draft.vat_number,draft.vat_rate,draft.terms,id]);
      await replaceItems(db,id,draft.items); await db.query('COMMIT');
    } catch (error) { await db.query('ROLLBACK'); throw error; } finally { db.release(); }
    return json({ok:true,id,quote_number:q.quote_number,total:draft.total,status:'draft'});
  }
  if (action === 'duplicate') {
    const copy = await getRecord(env,id); const newId = crypto.randomUUID();
    const number = `KIN-Q-${new Date().getFullYear()}-${newId.replaceAll('-','').slice(0,12).toUpperCase()}`;
    const db = await env.DB.pool.connect();
    try {
      await db.query('BEGIN');
      await db.query("INSERT INTO quotations(id,quote_number,user_id,created_by,status,currency,subtotal,tax_amount,total,notes,valid_until,project_name,project_description,project_location,client_name,client_email,client_phone,engineer_name,engineer_company,engineer_email,engineer_phone,vat_registered,vat_number,vat_rate,terms,delivery_status,duplicated_from) VALUES($1,$2,$3,$4,'draft','ZAR',$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22,$23,'not_sent',$24)",
        [newId,number,copy.user_id,user.id,copy.subtotal,copy.tax_amount,copy.total,copy.notes,copy.valid_until,copy.project_name,copy.project_description,copy.project_location,copy.client_name,copy.client_email,copy.client_phone,copy.engineer_name,copy.engineer_company,copy.engineer_email,copy.engineer_phone,copy.vat_registered,copy.vat_number,copy.vat_rate,copy.terms,id]);
      await replaceItems(db,newId,copy.items.map(item=>({...item,line_total:Number(item.line_total)}))); await db.query('COMMIT');
    } catch (error) { await db.query('ROLLBACK'); throw error; } finally { db.release(); }
    return json({ok:true,id:newId,quote_number:number,status:'draft'},201);
  }
  if (action === 'delete') {
    if (q.status !== 'draft') return json({error:'Only draft quotations can be deleted.'}, 409);
    await env.DB.prepare('DELETE FROM quotations WHERE id=?').bind(id).run();
    return json({ok:true,status:'deleted'});
  }
  if (action === 'send') {
    if (q.status !== 'draft') return json({error:'Only draft quotations can be sent.'}, 409);
    const record = await getRecord(env,id);
    if (!record.project_name || !record.client_email || !record.items.length) return json({error:'Complete the project name, client email and at least one quotation item before sending.'}, 400);
    if(record.valid_until&&new Date(record.valid_until).toISOString().slice(0,10)<new Date().toISOString().slice(0,10))return json({error:'Set the expiry date to today or a future date before sending.'},400);
    const activeClient=await resolveClient(env,record.client_email);
    if(!activeClient)return json({error:'The client must use an active KIN client account before this quotation can be sent.'},400);
    const db = await env.DB.pool.connect();
    try {
      await db.query('BEGIN');
      const sent = await db.query("UPDATE quotations SET user_id=$2,status='sent',issued_at=now(),sent_at=now(),delivery_status='dashboard_sent',updated_at=now() WHERE id=$1 AND status='draft' RETURNING id",[id,activeClient.id]);
      if (!sent.rows.length) { await db.query('ROLLBACK'); return json({error:'This draft was already changed.'},409); }
      await db.query("INSERT INTO notifications(id,user_id,title,message,channel,status,link_url) VALUES($1,$2,$3,$4,'in_app','unread',$5)",
        [crypto.randomUUID(),record.user_id,'New quotation',`Quotation ${record.quote_number} is ready to review.`,'/client-dashboard.html']);
      await db.query('COMMIT');
    } catch (error) { await db.query('ROLLBACK'); throw error; } finally { db.release(); }
    const pdf = createQuotationPdf({...record,issued_at:new Date().toISOString()});
    const mail = await sendClientEmail({to:record.client_email,subject:'KIN quotation '+record.quote_number,
      text:`Hello ${record.client_name || 'there'},\n\nYour quotation ${record.quote_number} is available in your KIN Client Dashboard. The quotation PDF is attached.\n\nPlace to Find Properties`,
      attachments:[{filename:`${record.quote_number}.pdf`,content:pdf.toString('base64')}]});
    const delivery = mail.sent ? 'email_sent' : 'email_failed';
    await env.DB.prepare('UPDATE quotations SET delivery_status=?,updated_at=now() WHERE id=?').bind(delivery,id).run();
    return json({ok:true,status:'sent',delivery_status:delivery,email_sent:mail.sent});
  }
  return json({error:'Unsupported quotation action.'}, 400);
}
