const api=async(path,method='GET',data)=>{const response=await fetch(path,{method,headers:data?{'content-type':'application/json'}:{},body:data?JSON.stringify(data):undefined});const result=await response.json().catch(()=>({error:'Invalid server response.'}));if(!response.ok)throw Error(result.error||'Request failed.');return result;};
const esc=value=>String(value??'').replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
const money=value=>'R '+Number(value||0).toLocaleString('en-ZA',{minimumFractionDigits:2,maximumFractionDigits:2});
const jobsList=document.getElementById('jobsList'),jobsMessage=document.getElementById('jobsMessage');
const quoteForm=document.getElementById('quoteForm'),quoteMessage=document.getElementById('quoteMessage');
const financeRecords=document.getElementById('financeRecords');
let currentUser=null,quotationRows=[],invoiceRows=[];

const assignedClientsList=document.getElementById('assignedClientsList'),assignedClientsMessage=document.getElementById('assignedClientsMessage');
function renderAssignedClients(rows){
 if(!assignedClientsList)return;
 if(!rows.length){assignedClientsList.innerHTML='<p class="eng-muted">No client requests have been assigned to you yet. Once an administrator assigns a client request, it will appear here.</p>';return;}
 assignedClientsList.innerHTML=rows.map(client=>'<article class="eng-job"><h3>'+esc(client.request_type||'Client project')+'</h3><p><strong>Client:</strong> '+esc(client.full_name||'')+' · <a href="mailto:'+esc(client.email||'')+'">'+esc(client.email||'')+'</a> '+(client.phone? ' · <a href="tel:'+esc(client.phone)+'">'+esc(client.phone)+'</a>':'')+'</p><p><strong>Project details:</strong><br>'+esc(client.description||'No description supplied')+'</p><p><strong>Location:</strong> '+esc(client.location||'Not supplied')+' · <strong>Budget:</strong> '+(client.budget==null?'Not supplied':money(client.budget))+'</p><p><small>Received '+esc(client.created_at||'')+' · Request #'+esc(client.id)+'</small></p><label>Project status <select class="eng-input" data-client-status="'+esc(client.id)+'">'+['new','reviewing','quoted','in_progress','completed','cancelled'].map(v=>'<option value="'+v+'" '+(client.status===v?'selected':'')+'>'+v.replace('_',' ')+'</option>').join('')+'</select></label> <button class="eng-button" type="button" data-client-save="'+esc(client.id)+'">Save progress</button></article>').join('');
}
async function loadAssignedClients(){
 const data=await api('/api/engineer/clients');
 renderAssignedClients(data.clients||[]);
}
assignedClientsList?.addEventListener('click',async event=>{
 const button=event.target.closest('button[data-client-save]');if(!button)return;
 const id=button.dataset.clientSave,status=assignedClientsList.querySelector('[data-client-status="'+id+'"]').value;
 button.disabled=true;assignedClientsMessage.textContent='Updating client project…';
 try{await api('/api/engineer/clients','PATCH',{id,status});assignedClientsMessage.textContent='Client project status updated.';await loadAssignedClients();}
 catch(error){assignedClientsMessage.textContent=error.message;button.disabled=false;}
});

function renderJobs(rows,updates=[]){
  if(!rows.length){jobsList.textContent='No jobs are currently available.';return;}
  jobsList.innerHTML=rows.map(job=>{
    const history=updates.filter(update=>update.job_id===job.id);
    const actions=job.status==='open'?'<button data-action="accept" data-id="'+esc(job.id)+'">Accept job</button>':'';
    const canReport=job.assigned_engineer_id===currentUser?.id&&['assigned','in_progress'].includes(job.status);
    const report=canReport?'<form class="job-progress-form" data-job-progress="'+esc(job.id)+'"><h4>Submit job progress</h4><label>Progress (%)<input name="progress_percent" type="number" min="0" max="99" value="'+Number(job.progress_percent||0)+'"></label><label>Work completed<textarea name="work_completed" rows="2"></textarea></label><label>Outstanding tasks<textarea name="outstanding_tasks" rows="2"></textarea></label><label>Problems / issues<textarea name="issues" rows="2"></textarea></label><label>Delay reason<textarea name="delay_reason" rows="2"></textarea></label><label>Next action<textarea name="next_action" rows="2"></textarea></label><label>Additional notes<textarea name="notes" rows="2"></textarea></label><button type="submit" data-progress-action="update_progress">Save progress update</button> <button type="submit" data-progress-action="complete">Submit completion report</button></form>':'';
    return '<article class="eng-job"><strong>'+esc(job.title)+'</strong><p>'+esc(job.description||'')+'</p><p>'+esc(job.location||'Location to be confirmed')+' · '+esc(job.job_type)+' · '+money(job.agreed_amount)+'</p><small>Status: '+esc(job.status)+' · Progress: '+Number(job.progress_percent||0)+'%'+(job.engineer_name?' · '+esc(job.engineer_name):'')+'</small><p>'+actions+'</p>'+report+(history.length?'<details><summary>Progress history ('+history.length+')</summary>'+history.map(u=>'<p>'+esc(u.created_at)+' · '+Number(u.progress_percent||0)+'% · '+esc(u.work_completed||u.notes||u.update_type)+'</p>').join('')+'</details>':'')+'</article>';
  }).join('');
}

function itemRow(item={description:'',quantity:1,unit_price:0}){
  const row=document.createElement('tr');row.className='quote-item-row';
  row.innerHTML='<td><label class="sr-only">Item description</label><input class="quote-item-description" maxlength="500" value="'+esc(item.description)+'" placeholder="Professional services, materials or labour"></td><td><label class="sr-only">Quantity</label><input class="quote-item-quantity" type="number" min="0.01" max="1000000" step="0.01" value="'+esc(item.quantity)+'"></td><td><label class="sr-only">Unit price in rand</label><input class="quote-item-price" type="number" min="0" max="100000000" step="0.01" value="'+esc(item.unit_price)+'"></td><td class="quote-line-total">'+money(Number(item.quantity||0)*Number(item.unit_price||0))+'</td><td><button class="quote-remove-item" type="button" aria-label="Remove item">Remove</button></td>';
  row.addEventListener('input',updateTotals);row.querySelector('.quote-remove-item').addEventListener('click',()=>{if(document.querySelectorAll('.quote-item-row').length<=1){row.querySelector('.quote-item-description').value='';row.querySelector('.quote-item-quantity').value='1';row.querySelector('.quote-item-price').value='0';}else row.remove();updateTotals();});
  return row;
}
function itemPayload(){return [...document.querySelectorAll('.quote-item-row')].map(row=>({description:row.querySelector('.quote-item-description').value.trim(),quantity:Number(row.querySelector('.quote-item-quantity').value),unit_price:Number(row.querySelector('.quote-item-price').value)}));}
function updateTotals(){
  const items=itemPayload();let subtotal=0;
  document.querySelectorAll('.quote-item-row').forEach((row,index)=>{const item=items[index],raw=Number(item.quantity||0)*Number(item.unit_price||0),line=Math.round((raw+Number.EPSILON)*100)/100;subtotal+=Number.isFinite(line)?line:0;row.querySelector('.quote-line-total').textContent=money(line);});
  subtotal=Math.round((subtotal+Number.EPSILON)*100)/100;
  const registered=document.getElementById('quoteVatRegistered').checked,rate=registered?Number(document.getElementById('quoteVatRate').value||0):0;
  const vat=Math.round((subtotal*rate/100+Number.EPSILON)*100)/100;
  document.getElementById('quoteSubtotal').textContent=money(subtotal);document.getElementById('quoteVatLabel').textContent=registered?'VAT ('+rate.toFixed(2)+'%)':'VAT (not charged)';document.getElementById('quoteVatAmount').textContent=money(vat);document.getElementById('quoteTotal').textContent=money(subtotal+vat);
}
function formPayload(){
  const data=Object.fromEntries(new FormData(quoteForm));
  const registered=document.getElementById('quoteVatRegistered').checked;
  return {...data,vat_registered:registered,vat_rate:registered?Number(document.getElementById('quoteVatRate').value||0):0,items:itemPayload()};
}
function clearQuoteForm(){quoteForm.reset();document.getElementById('quoteId').value='';document.getElementById('quoteVatRate').disabled=true;document.getElementById('quoteItemsBody').replaceChildren(itemRow());document.getElementById('sendQuoteButton').hidden=true;document.getElementById('cancelQuoteEdit').hidden=true;document.getElementById('saveQuoteButton').textContent='Save draft';quoteMessage.textContent='';updateTotals();}
function startEdit(quote){
  if(quote.status!=='draft')return;
  document.getElementById('quoteId').value=quote.id;
  for(const key of ['project_name','project_location','project_description','client_name','client_email','client_phone','valid_until','engineer_name','engineer_company','engineer_email','engineer_phone','terms','notes']){const field=quoteForm.elements.namedItem(key);if(field)field.value=quote[key]||'';}
  document.getElementById('quoteVatRegistered').checked=Boolean(quote.vat_registered);document.getElementById('quoteVatNumber').disabled=!quote.vat_registered;document.getElementById('quoteVatNumber').value=quote.vat_number||'';document.getElementById('quoteVatRate').disabled=!quote.vat_registered;document.getElementById('quoteVatRate').value=Number(quote.vat_rate||15);
  document.getElementById('quoteItemsBody').replaceChildren(...(quote.items||[]).map(itemRow));
  document.getElementById('saveQuoteButton').textContent='Save draft changes';document.getElementById('sendQuoteButton').hidden=false;document.getElementById('cancelQuoteEdit').hidden=false;quoteMessage.textContent='Editing draft '+quote.quote_number+'.';updateTotals();document.getElementById('quotationEditor').scrollIntoView({behavior:'smooth',block:'start'});
}
function quoteCard(quote){
  const status=quote.status==='rejected'?'declined':quote.status;
  const emailState=quote.delivery_status==='email_sent'?'Email accepted by provider':quote.delivery_status==='email_failed'?'Email delivery not confirmed':'Dashboard delivery';
  const actions=[];
  if(status==='draft')actions.push('<button type="button" class="eng-button" data-quote-action="edit" data-id="'+esc(quote.id)+'">Edit draft</button>','<button type="button" class="eng-button" data-quote-action="send" data-id="'+esc(quote.id)+'">Send to client</button>','<button type="button" class="eng-button eng-button-secondary" data-quote-action="delete" data-id="'+esc(quote.id)+'">Delete draft</button>');
  actions.push('<a class="eng-button eng-button-secondary" href="/api/finance/quotations?download='+encodeURIComponent(quote.id)+'">Download PDF</a>','<button type="button" class="eng-button eng-button-secondary" data-quote-action="preview" data-id="'+esc(quote.id)+'">View / print</button>');
  actions.push('<button type="button" class="eng-button eng-button-secondary" data-quote-action="duplicate" data-id="'+esc(quote.id)+'">Duplicate</button>');
  if(status==='accepted'&&!invoiceRows.some(invoice=>invoice.quotation_id===quote.id))actions.push('<button type="button" class="eng-button" data-quote-action="invoice" data-id="'+esc(quote.id)+'">Convert to invoice</button>');
  const items=(quote.items||[]).map(item=>'<li>'+esc(item.description)+' · '+esc(item.quantity)+' × '+money(item.unit_price)+' = '+money(item.line_total)+'</li>').join('');
  return '<article class="quote-record"><div class="quote-record-top"><div><span class="quote-number">'+esc(quote.quote_number)+'</span><h4>'+esc(quote.project_name||'Project quotation')+'</h4></div><span class="quote-status quote-status-'+esc(status)+'">'+esc(status)+'</span></div><p class="eng-muted">'+esc(quote.client_name||quote.client_email)+' · '+money(quote.total)+' · '+(quote.valid_until?'Valid to '+esc(quote.valid_until):'No expiry date')+'</p><ul class="quote-record-items">'+items+'</ul><small class="quote-delivery">'+(status==='sent'?esc(emailState):'Updated '+esc(new Date(quote.updated_at||quote.created_at).toLocaleDateString('en-ZA')))+(quote.responded_at?' · Responded '+esc(new Date(quote.responded_at).toLocaleDateString('en-ZA')):'')+'</small><div class="quote-record-actions">'+actions.join('')+'</div></article>';
}
function renderFinance(){
  if(!financeRecords)return;
  const quoteMarkup=quotationRows.length?quotationRows.map(quoteCard).join(''):'<p class="eng-muted">No quotations yet. Save a draft to begin.</p>';
  const invoices=invoiceRows.map(invoice=>'<article class="quote-record"><div class="quote-record-top"><div><span class="quote-number">'+esc(invoice.invoice_number)+'</span><h4>Invoice</h4></div><span class="quote-status">'+esc(invoice.status)+'</span></div><p>'+money(invoice.total)+' · Paid '+money(invoice.amount_paid)+' · Due '+esc(invoice.due_date||'Not set')+'</p><div class="quote-record-actions"><button type="button" class="eng-button eng-button-secondary" data-invoice-preview="'+esc(invoice.id)+'">View / print invoice</button>'+(invoice.status==='draft'?'<button type="button" class="eng-button" data-invoice-send="'+esc(invoice.id)+'">Send to client</button>':'')+'</div></article>').join('');
  financeRecords.innerHTML=quoteMarkup+(invoices?'<h3 class="quote-invoices-heading">Invoices</h3>'+invoices:'');
}

async function load(){
  const auth=await api('/api/auth/me');if(!auth.user){location.replace('client-login.html');return;}if(!['engineer','admin'].includes(auth.user.role)){location.replace('client-dashboard.html');return;}
  currentUser=auth.user;document.getElementById('welcome').textContent='Welcome, '+currentUser.full_name;document.getElementById('accountEmail').textContent=currentUser.email;if(currentUser.status==='active'&&currentUser.role==='engineer'){const verification=document.getElementById('verificationPanel');if(verification)verification.hidden=true;}
  const verification=document.getElementById('verificationPanel');if(verification)verification.hidden=true;document.querySelectorAll('main.eng-wrap>.eng-card').forEach(section=>{if(section.id!=='verificationPanel')section.hidden=true;});if(verification)verification.hidden=false;const notice=document.createElement('section');notice.className='eng-card';notice.innerHTML='<span class="section-label">DOCUMENT VERIFICATION</span><h2>Complete your Engineer verification</h2><p>Your account activates automatically after your identity document, proof of address and engineering qualification have all been uploaded and linked. No administrator activation is required.</p>';document.querySelector('main.eng-wrap')?.insertBefore(notice,verification||null);return;}
  for(const [field,value] of [['engineer_name',currentUser.full_name],['engineer_email',currentUser.email],['engineer_phone',currentUser.phone||'']])if(!quoteForm.elements.namedItem(field).value)quoteForm.elements.namedItem(field).value=value;for(const [field,value] of [['engineer_name',currentUser.full_name],['engineer_email',currentUser.email],['engineer_phone',currentUser.phone||'']])if(invoiceForm.elements.namedItem(field)&&!invoiceForm.elements.namedItem(field).value)invoiceForm.elements.namedItem(field).value=value;
  const [jobs,quotes,invoices]=await Promise.all([api('/api/engineer/jobs'),api('/api/finance/quotations'),api('/api/finance/invoices')]);renderJobs(jobs.jobs||[],jobs.updates||[]);quotationRows=quotes.quotations||[];invoiceRows=invoices.invoices||[];renderFinance();await loadAssignedClients();
}

document.getElementById('addQuoteItem').addEventListener('click',()=>{document.getElementById('quoteItemsBody').append(itemRow());updateTotals();});
document.getElementById('quoteItemsBody').append(itemRow());
document.getElementById('quoteVatRegistered').addEventListener('change',event=>{document.getElementById('quoteVatNumber').disabled=!event.target.checked;document.getElementById('quoteVatRate').disabled=!event.target.checked;updateTotals();});
document.getElementById('quoteVatRate').addEventListener('input',updateTotals);
quoteForm.addEventListener('input',event=>{if(event.target.matches('.quote-item-quantity,.quote-item-price'))updateTotals();});
document.getElementById('cancelQuoteEdit').addEventListener('click',clearQuoteForm);
quoteForm.addEventListener('submit',async event=>{
  event.preventDefault();quoteMessage.textContent='Saving quotation draft…';
  try{const id=document.getElementById('quoteId').value,payload=formPayload();const result=id?await api('/api/finance/quotations','PATCH',{...payload,id,action:'save'}):await api('/api/finance/quotations','POST',payload);if(window.KINUpload)await window.KINUpload.attach(quoteForm,'quotation',result.id||id);const savedMessage='Draft '+result.quote_number+' saved. You can edit, send, download or duplicate it below.';if(!id)clearQuoteForm();quoteMessage.textContent=savedMessage;await load();}
  catch(error){quoteMessage.textContent=error.message;}
});
document.getElementById('sendQuoteButton').addEventListener('click',async()=>{const id=document.getElementById('quoteId').value;if(!id)return;const button=document.getElementById('sendQuoteButton');button.disabled=true;quoteMessage.textContent='Sending quotation…';try{const result=await api('/api/finance/quotations','PATCH',{id,action:'send'});quoteMessage.textContent=result.email_sent?'Quotation '+(quotationRows.find(item=>item.id===id)?.quote_number||'')+' sent to the client with a PDF attachment.':'Quotation sent to the client dashboard. Email delivery could not be confirmed.';clearQuoteForm();await load();}catch(error){quoteMessage.textContent=error.message;}finally{button.disabled=false;}});

financeRecords.addEventListener('click',async event=>{
  const button=event.target.closest('[data-quote-action],[data-invoice-send],[data-invoice-preview]');if(!button)return;const id=button.dataset.id||button.dataset.invoiceSend||button.dataset.invoicePreview;
  try{
    if(button.dataset.invoicePreview){const invoice=invoiceRows.find(item=>item.id===id);if(invoice)window.KINFinancePrint?.open('invoice',invoice);return;}
    if(button.dataset.quoteAction==='edit'){const quote=quotationRows.find(item=>item.id===id);if(quote)startEdit(quote);return;}
    if(button.dataset.quoteAction==='preview'){const quote=quotationRows.find(item=>item.id===id);if(quote)window.KINFinancePrint?.open('quote',quote);return;}
    button.disabled=true;
    if(button.dataset.quoteAction==='send'){
      const result=await api('/api/finance/quotations','PATCH',{id,action:'send'});
      quoteMessage.textContent=result.email_sent?'Quotation sent to the client with a PDF attachment.':'Quotation sent to the client dashboard. Email delivery could not be confirmed.';
    }else if(button.dataset.quoteAction==='delete')await api('/api/finance/quotations','PATCH',{id,action:'delete'});
    else if(button.dataset.quoteAction==='duplicate'){const result=await api('/api/finance/quotations','PATCH',{id,action:'duplicate'});quoteMessage.textContent='Draft '+result.quote_number+' created from the selected quotation.';}
    else if(button.dataset.quoteAction==='invoice'){const result=await api('/api/finance/invoices','POST',{quotation_id:id});quoteMessage.textContent='Invoice '+result.invoice_number+' created from the accepted quotation.';}
    else if(button.dataset.invoiceSend){const result=await api('/api/finance/invoices','PATCH',{id,action:'send'});quoteMessage.textContent=result.email_sent?'Invoice sent to the client.':'Invoice sent to the client dashboard; email delivery could not be confirmed.';}
    await load();
  }catch(error){quoteMessage.textContent=error.message;button.disabled=false;}
});

jobsList.addEventListener('submit',async event=>{const form=event.target.closest('form[data-job-progress]');if(!form)return;event.preventDefault();const button=event.submitter,action=button?.dataset.progressAction||'update_progress';button.disabled=true;jobsMessage.textContent=action==='complete'?'Submitting completion report…':'Saving progress report…';try{await api('/api/engineer/jobs','PATCH',{id:form.dataset.jobProgress,action,...Object.fromEntries(new FormData(form))});jobsMessage.textContent=action==='complete'?'Completion report submitted.':'Progress report saved.';await load();}catch(error){jobsMessage.textContent=error.message;button.disabled=false;}});
jobsList.addEventListener('click',async event=>{const button=event.target.closest('button[data-action]');if(!button)return;button.disabled=true;jobsMessage.textContent='Saving job assignment…';try{await api('/api/engineer/jobs','PATCH',{id:button.dataset.id,action:button.dataset.action});jobsMessage.textContent='Job assigned to your account.';await load();}catch(error){jobsMessage.textContent=error.message;button.disabled=false;}});
const jobCount=document.getElementById('jobCount');function calculateTarget(){const count=Math.max(1,Number(jobCount.value)||1);document.getElementById('targetAverage').textContent='Average required per completed job: '+money(25000/count);}jobCount.addEventListener('input',calculateTarget);
document.getElementById('signOutBtn').addEventListener('click',async()=>{try{await api('/api/auth/logout','POST');}finally{location.href='client-login.html';}});
load().catch(error=>{jobsMessage.textContent=error.message;});
window.addEventListener('focus',()=>load().catch(()=>{}));
window.setInterval(()=>{if(document.visibilityState==='visible')load().catch(()=>{});},60000);

const invoiceForm=document.getElementById('invoiceForm'),invoiceMessage=document.getElementById('invoiceMessage'),invoiceItemsBody=document.getElementById('invoiceItemsBody');
function invoiceItemRow(item={description:'',quantity:1,unit_price:0}){
 const row=document.createElement('tr');row.className='quote-item-row';
 row.innerHTML='<td><label class="sr-only">Item description</label><input class="quote-item-description" maxlength="500" value="'+esc(item.description)+'" placeholder="Professional services, materials or labour"></td><td><label class="sr-only">Quantity</label><input class="quote-item-quantity" type="number" min="0.01" max="1000000" step="0.01" value="'+esc(item.quantity)+'"></td><td><label class="sr-only">Unit price in rand</label><input class="quote-item-price" type="number" min="0" max="100000000" step="0.01" value="'+esc(item.unit_price)+'"></td><td class="quote-line-total">'+money(Number(item.quantity||0)*Number(item.unit_price||0))+'</td><td><button class="quote-remove-item" type="button" aria-label="Remove invoice item">Remove</button></td>';
 row.addEventListener('input',updateInvoiceTotals);row.querySelector('.quote-remove-item').addEventListener('click',()=>{if(invoiceItemsBody.querySelectorAll('.quote-item-row').length<=1){row.querySelector('.quote-item-description').value='';row.querySelector('.quote-item-quantity').value='1';row.querySelector('.quote-item-price').value='0';}else row.remove();updateInvoiceTotals();});return row;
}
function invoiceItemPayload(){return [...invoiceItemsBody.querySelectorAll('.quote-item-row')].map(row=>({description:row.querySelector('.quote-item-description').value.trim(),quantity:Number(row.querySelector('.quote-item-quantity').value),unit_price:Number(row.querySelector('.quote-item-price').value)}));}
function updateInvoiceTotals(){
 let subtotal=0;const items=invoiceItemPayload();invoiceItemsBody.querySelectorAll('.quote-item-row').forEach((row,i)=>{const line=Math.round((items[i].quantity*items[i].unit_price+Number.EPSILON)*100)/100;subtotal+=Number.isFinite(line)?line:0;row.querySelector('.quote-line-total').textContent=money(line);});
 const registered=document.getElementById('invoiceVatRegistered').checked,rate=registered?Number(document.getElementById('invoiceVatRate').value||0):0,vat=Math.round((subtotal*rate/100+Number.EPSILON)*100)/100;
 document.getElementById('invoiceSubtotal').textContent=money(subtotal);document.getElementById('invoiceVatLabel').textContent=registered?'VAT ('+rate.toFixed(2)+'%)':'VAT (not charged)';document.getElementById('invoiceVatAmount').textContent=money(vat);document.getElementById('invoiceTotal').textContent=money(subtotal+vat);
}
document.getElementById('addInvoiceItem').addEventListener('click',()=>{invoiceItemsBody.append(invoiceItemRow());updateInvoiceTotals();});
invoiceItemsBody.append(invoiceItemRow());
document.getElementById('invoiceVatRegistered').addEventListener('change',e=>{document.getElementById('invoiceVatRate').disabled=!e.target.checked;updateInvoiceTotals();});
document.getElementById('invoiceVatRate').addEventListener('input',updateInvoiceTotals);
invoiceForm?.addEventListener('submit',async event=>{
 event.preventDefault();const data=Object.fromEntries(new FormData(invoiceForm)),quoteId=String(data.quotation_id||'').trim(),items=invoiceItemPayload();
 const registered=document.getElementById('invoiceVatRegistered').checked;
 const payload={...data,quotation_id:quoteId||undefined,items,vat_registered:registered,vat_rate:registered?Number(data.vat_rate||0):0,due_date:data.due_date||null};
 invoiceMessage.textContent='Saving invoice draft…';
 try{const result=await api('/api/finance/invoices','POST',payload);if(window.KINUpload)await window.KINUpload.attach(invoiceForm,'invoice',result.id);invoiceMessage.textContent='Invoice '+result.invoice_number+' saved as a draft.';invoiceForm.reset();invoiceItemsBody.replaceChildren(invoiceItemRow());document.getElementById('invoiceVatRate').disabled=true;updateInvoiceTotals();await load();}
 catch(error){invoiceMessage.textContent=error.message;}
});
