const api=async(path,method='GET',data)=>{const r=await fetch(path,{method,headers:data?{'content-type':'application/json'}:{},body:data?JSON.stringify(data):undefined});const d=await r.json().catch(()=>({error:'Invalid response'}));if(!r.ok)throw Error(d.error||'Request failed');return d;};
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let state={},tab='overview';const host=document.getElementById('adminContent'),message=document.getElementById('adminMessage');
const cols={pages:['slug','title','page_type','header_html','body','footer_html','hero_image_url','seo_title','seo_description','status','sort_order'],services:['category','title','description','image_url','price_from','currency','status','sort_order'],products:['category','sku','title','description','image_url','price','currency','stock_quantity','status']};
const labels={pages:'Website page',services:'Service',products:'Farm product or spare part'};
async function load(){const me=await api('/api/auth/me');if(me.user?.role!=='admin'){location.replace('client-login.html');return;}document.getElementById('adminIdentity').textContent=me.user.full_name+' · '+me.user.email;state=await api('/api/admin/workspace');render();}
function render(){
 const title={overview:'Platform overview',pages:'Website content manager',services:'Services catalogue',products:'Farm parts & products',jobs:'Engineering jobs',users:'User accounts',applications:'Agent applications',enquiries:'Customer enquiries',finance:'Quotes & invoices',testimonials:'Testimonial moderation',notifications:'Notifications',properties:'Property approvals'}[tab];
 let html='<h2>'+title+'</h2>';
 if(tab==='overview'){const stats=[['Website pages',state.pages?.length],['Services',state.services?.length],['Products / spare parts',state.products?.length],['Engineering jobs',state.jobs?.length],['Users',state.users?.length],['Pending agent applications',(state.applications||[]).filter(x=>x.application_status==='pending').length],['New enquiries',(state.enquiries||[]).filter(x=>x.status==='new').length]];html+='<div class="admin-grid">'+stats.map(x=>'<article class="admin-card"><strong>'+esc(x[0])+'</strong><h2>'+Number(x[1]||0)+'</h2></article>').join('')+'</div><p class="admin-muted">All records are connected to the central KIN PostgreSQL database.</p>';}
 if(cols[tab])html+='<form id="recordForm" class="admin-card"><h3 id="recordFormTitle">Add '+labels[tab]+'</h3><input type="hidden" name="id"><div class="admin-grid">'+cols[tab].map(k=>'<label>'+esc(k.replaceAll('_',' '))+(k==='body'||k==='description'?'<textarea name="'+k+'" rows="'+(k==='body'||k==='header_html'||k==='footer_html'?12:3)+'"></textarea>':'<input name="'+k+'" '+(['price','price_from','sort_order','stock_quantity'].includes(k)?'type="number" step="any"':'')+' '+(['slug','title','category'].includes(k)?'required':'')+'>')+'</label>').join('')+'</div><p><button class="admin-action admin-primary" id="recordSave">Save '+labels[tab]+'</button> <button class="admin-action" type="button" id="recordCancel" hidden>Cancel edit</button></p></form>';
 if(tab==='jobs')html+='<form id="jobForm" class="admin-card"><h3>Create engineering job</h3><div class="admin-grid"><label>Job title<input name="title" required></label><label>Location<input name="location"></label><label>Job type<input name="job_type" value="engineering"></label><label>Agreed amount (ZAR)<input name="agreed_amount" type="number" min="0" step=".01" value="0"></label><label>Description<textarea name="description" rows="3"></textarea></label></div><p><button class="admin-action admin-primary">Publish job to engineer board</button></p></form>';
 let arr=state[tab]||[];
 if(tab==='properties')arr=state.properties||[];
 if(tab==='finance')arr=[...(state.quotations||[]).map(x=>({...x,record_type:'Quotation',number:x.quote_number})),...(state.invoices||[]).map(x=>({...x,record_type:'Invoice',number:x.invoice_number}))];
 if(['pages','services','products','jobs','users','applications','enquiries','finance','testimonials','notifications','properties'].includes(tab)){
  html+='<div class="admin-table-wrap"><table class="admin-table"><thead><tr><th>Record</th><th>Details</th><th>Status</th><th>Action</th></tr></thead><tbody>'+arr.map(x=>{
   const name=x.title||x.full_name||x.display_name||x.number||x.subject||x.agency_name||x.id;
   const details=x.slug||x.email||x.location||x.total||x.message||x.category||x.created_at||'';
   const status=x.status||x.application_status||'';
   let action='';
   if(cols[tab])action='<button class="admin-action" data-edit="'+esc(x.id)+'">Edit</button>';
   if(tab==='applications'&&status==='pending'){const phone=String(x.phone||'').replace(/\D/g,'');action='<button class="admin-action" data-review="approved" data-id="'+esc(x.id)+'">Approve</button> <button class="admin-action" data-review="rejected" data-id="'+esc(x.id)+'">Reject</button>'+(phone?' <a class="admin-action" href="https://wa.me/'+phone+'" target="_blank" rel="noopener">WhatsApp agent</a>':'');}
   if(tab==='testimonials'&&status==='pending')action='<button class="admin-action" data-testimonial="approved" data-id="'+esc(x.id)+'">Approve</button> <button class="admin-action" data-testimonial="rejected" data-id="'+esc(x.id)+'">Reject</button>';
   if(tab==='properties'&&status==='pending'){const phone=String(x.owner_phone||'').replace(/\D/g,'');action='<button class="admin-action" data-property="published" data-id="'+esc(x.id)+'">Approve</button> <button class="admin-action" data-property="archived" data-id="'+esc(x.id)+'">Reject</button>'+(phone?' <a class="admin-action" href="https://wa.me/'+phone+'" target="_blank" rel="noopener">WhatsApp agent</a>':'');}
   if(tab==='jobs')action='<span class="admin-muted">'+(x.engineer_name?esc(x.engineer_name):'Unassigned')+'</span>';
   return '<tr><td><strong>'+esc(name)+'</strong>'+(x.record_type?'<small> · '+esc(x.record_type)+'</small>':'')+'</td><td>'+esc(String(details).slice(0,180))+'</td><td>'+esc(status)+'</td><td>'+action+'</td></tr>';
  }).join('')+'</tbody></table></div>';
 }
 host.innerHTML=html||'<p>No records yet.</p>';
 const form=document.getElementById('recordForm');
 form?.addEventListener('submit',async e=>{e.preventDefault();const d=Object.fromEntries(new FormData(form));d.kind=tab;const editing=Boolean(d.id);try{await api('/api/admin/workspace',editing?'PUT':'POST',d);message.textContent=labels[tab]+' saved.';message.className='admin-msg success';await load();}catch(err){message.textContent=err.message;message.className='admin-msg error';}});
 document.getElementById('recordCancel')?.addEventListener('click',()=>render());
 document.getElementById('jobForm')?.addEventListener('submit',async e=>{e.preventDefault();try{await api('/api/engineer/jobs','POST',Object.fromEntries(new FormData(e.currentTarget)));message.textContent='Engineering job created.';message.className='admin-msg success';await load();}catch(err){message.textContent=err.message;message.className='admin-msg error';}});
}
document.querySelectorAll('[data-tab]').forEach(b=>b.addEventListener('click',()=>{tab=b.dataset.tab;document.querySelectorAll('[data-tab]').forEach(x=>x.classList.toggle('active',x===b));render();}));
host.addEventListener('click',async e=>{
 const edit=e.target.closest('button[data-edit]');
 if(edit){const row=(state[tab]||[]).find(x=>x.id===edit.dataset.edit),form=document.getElementById('recordForm');if(!row||!form)return;for(const [k,v] of Object.entries(row)){const input=form.elements.namedItem(k);if(input)input.value=v??'';}form.elements.id.value=row.id;document.getElementById('recordFormTitle').textContent='Edit '+labels[tab];document.getElementById('recordSave').textContent='Save changes';document.getElementById('recordCancel').hidden=false;form.scrollIntoView({behavior:'smooth'});return;}
 const b=e.target.closest('button[data-review],button[data-testimonial],button[data-property]');if(!b)return;
 try{if(b.dataset.property)await api('/api/properties','PUT',{id:b.dataset.id,status:b.dataset.property});if(b.dataset.review)await api('/api/admin/agent-applications','PUT',{id:b.dataset.id,status:b.dataset.review});if(b.dataset.testimonial)await api('/api/admin/testimonials','PUT',{id:b.dataset.id,status:b.dataset.testimonial});message.textContent='Record updated.';message.className='admin-msg success';await load();}catch(err){message.textContent=err.message;message.className='admin-msg error';}
});
document.getElementById('signOutBtn').addEventListener('click',async()=>{try{await api('/api/auth/logout','POST');}finally{location.href='client-login.html';}});
load().catch(e=>{message.textContent=e.message;message.className='admin-msg error';});
