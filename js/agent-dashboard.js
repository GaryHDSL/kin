const api=async(path,method='GET',data)=>{const r=await fetch(path,{method,headers:data?{'content-type':'application/json'}:{},body:data?JSON.stringify(data):undefined});const d=await r.json().catch(()=>({error:'Invalid server response.'}));if(!r.ok)throw Error(d.error||'Request failed');return d;};
const form=document.getElementById('listingForm');
const message=document.getElementById('listingMessage');
const list=document.getElementById('agentListings');
const money=value=>'R'+Number(value||0).toLocaleString('en-ZA',{maximumFractionDigits:0});
let user=null;
const escapeHtml=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const agentEnquiries=document.getElementById('agentEnquiries'),agentAppointments=document.getElementById('agentAppointments');
const dateInput=value=>value?new Date(value).toISOString().slice(0,16):'';
async function loadAgentEnquiries(){
 const data=await api('/api/agent/enquiries'),rows=data.enquiries||[];
 if(!agentEnquiries)return;
 agentEnquiries.innerHTML=rows.length?rows.map(x=>'<article class="record-item"><strong>'+escapeHtml(x.subject||'Property enquiry')+'</strong><p>'+escapeHtml(x.full_name)+' · <a href="mailto:'+escapeHtml(x.email)+'">'+escapeHtml(x.email)+'</a>'+(x.phone?' · '+escapeHtml(x.phone):'')+'</p>'+(x.property_title?'<p>Property: '+escapeHtml(x.property_title)+'</p>':'')+'<p>'+escapeHtml(x.message)+'</p><label>Status <select data-agent-enquiry-status="'+escapeHtml(x.id)+'">'+['new','reviewing','responded','closed'].map(s=>'<option value="'+s+'" '+(x.status===s?'selected':'')+'>'+s+'</option>').join('')+'</select></label> <label>Follow-up <input type="datetime-local" data-agent-follow-up="'+escapeHtml(x.id)+'" value="'+escapeHtml(dateInput(x.follow_up_at))+'"></label> <button type="button" data-agent-enquiry-save="'+escapeHtml(x.id)+'">Save follow-up</button><form data-viewing-enquiry="'+escapeHtml(x.id)+'"><label>Viewing date and time<input type="datetime-local" name="scheduled_at" required></label><label>Viewing notes<input name="notes" maxlength="2000" placeholder="Meeting point or access notes"></label><button type="submit">Schedule viewing</button></form></article>').join(''):'<p>No customer enquiries are assigned to you.</p>';
}
async function loadAgentAppointments(){
 const data=await api('/api/agent/appointments'),rows=data.appointments||[];
 if(!agentAppointments)return;
 agentAppointments.innerHTML=rows.length?rows.map(x=>'<article class="record-item"><strong>'+escapeHtml(x.property_title||x.subject||'Property viewing')+'</strong><p>'+escapeHtml(x.client_name||'Customer')+' · '+escapeHtml(x.client_email||'')+'</p><p>'+escapeHtml(new Date(x.scheduled_at).toLocaleString('en-ZA'))+'</p><label>Status <select data-agent-appointment-status="'+escapeHtml(x.id)+'">'+['scheduled','confirmed','completed','cancelled','no_show'].map(s=>'<option value="'+s+'" '+(x.status===s?'selected':'')+'>'+s.replace('_',' ')+'</option>').join('')+'</select></label> <button type="button" data-agent-appointment-save="'+escapeHtml(x.id)+'">Update viewing</button><p>'+escapeHtml(x.notes||'')+'</p></article>').join(''):'<p>No viewings are scheduled.</p>';
}
agentEnquiries?.addEventListener('click',async event=>{
 const save=event.target.closest('[data-agent-enquiry-save]');
 if(save){const id=save.dataset.agentEnquirySave,status=agentEnquiries.querySelector('[data-agent-enquiry-status="'+id+'"]').value,follow_up_at=agentEnquiries.querySelector('[data-agent-follow-up="'+id+'"]').value;try{await api('/api/agent/enquiries','PATCH',{id,status,follow_up_at});document.getElementById('agentEnquiriesMessage').textContent='Enquiry follow-up saved.';await loadAgentEnquiries();}catch(error){document.getElementById('agentEnquiriesMessage').textContent=error.message;}return;}
});
agentAppointments?.addEventListener('click',async event=>{const button=event.target.closest('[data-agent-appointment-save]');if(!button)return;const id=button.dataset.agentAppointmentSave,status=agentAppointments.querySelector('[data-agent-appointment-status="'+id+'"]').value;button.disabled=true;try{await api('/api/agent/appointments','PATCH',{id,status});document.getElementById('agentAppointmentsMessage').textContent='Viewing updated.';await loadAgentAppointments();}catch(error){document.getElementById('agentAppointmentsMessage').textContent=error.message;button.disabled=false;}});
agentEnquiries?.addEventListener('submit',async event=>{const form=event.target.closest('form[data-viewing-enquiry]');if(!form)return;event.preventDefault();const data=Object.fromEntries(new FormData(form));try{await api('/api/agent/appointments','POST',{enquiry_id:form.dataset.viewingEnquiry,...data});document.getElementById('agentAppointmentsMessage').textContent='Viewing scheduled.';form.reset();await loadAgentAppointments();}catch(error){document.getElementById('agentAppointmentsMessage').textContent=error.message;}});
function renderAgentActivity(rows){
 const host=document.getElementById('agentActivityChart');if(!host)return;
 const values=[{label:'All listings',value:rows.length,color:'#17658c'},{label:'Under review',value:rows.filter(x=>x.status==='pending').length,color:'#c28b35'},{label:'Published',value:rows.filter(x=>x.status==='published').length,color:'#238b75'},{label:'Other status',value:rows.filter(x=>!['pending','published'].includes(x.status)).length,color:'#718096'}];
 const max=Math.max(1,...values.map(x=>x.value));
 host.innerHTML=values.map(x=>'<div class="portal-chart-row"><span>'+escapeHtml(x.label)+'</span><div class="portal-chart-track"><i style="width:'+Math.max(x.value?3:0,x.value/max*100)+'%;background:'+x.color+'"></i></div><strong>'+x.value+'</strong></div>').join('');
}
function renderListings(rows){
  document.getElementById('totalCount').textContent=rows.length;
  document.getElementById('reviewCount').textContent=rows.filter(x=>x.status==='pending').length;
  document.getElementById('publishedCount').textContent=rows.filter(x=>x.status==='published').length;
  renderAgentActivity(rows);
  if(!rows.length){list.textContent='You have not submitted any properties yet.';return;}
  list.innerHTML=rows.map(p=>'<article class="record-item"><strong>'+escapeHtml(p.title)+'</strong><p>'+escapeHtml(p.suburb)+', '+escapeHtml(p.city)+' ? '+money(p.price)+'</p><small>Status: '+escapeHtml(p.status)+'</small><p><button type="button" data-edit-property="'+escapeHtml(p.id)+'">Edit listing</button></p></article>').join('');
}
try{
  const d=await api('/api/auth/me');user=d.user;
  if(!user){location.replace('client-login.html');}
  else{
    document.getElementById('welcome').textContent='Welcome, '+user.full_name;
    document.getElementById('accountEmail').textContent=user.email;
    if(user.status==='pending'&&user.role==='agent'){
      form.hidden=true;
      const grid=document.querySelector('.agent-grid');if(grid)grid.hidden=true;
      const notice=document.createElement('section');notice.className='dash-panel';notice.innerHTML='<span class="section-label">ADMIN APPROVAL</span><h2>Your agent dashboard is ready</h2><p>Your account is awaiting administrator approval. Posting properties and other agent services will unlock after approval.</p>';
      document.querySelector('main.dashboard')?.insertBefore(notice,grid||null);
    }else if(!['agent','admin'].includes(user.role)){
      form.hidden=true;
      message.textContent='Your agent application must be approved before you can submit property listings.';
      message.className='form-message error';
      list.textContent='Your application is awaiting approval. Please contact Core Webber if you need an update.';
    }else{
      const result=await api('/api/properties?mine=1');
      renderListings(result.properties||[]);
      if(user.role==='agent')await Promise.all([loadAgentEnquiries(),loadAgentAppointments()]);
    }
  }
}catch(error){message.textContent=error.message;message.className='form-message error';}
list?.addEventListener('click',async event=>{const button=event.target.closest('[data-edit-property]');if(!button)return;try{const result=await api('/api/properties?mine=1'),p=(result.properties||[]).find(x=>x.id===button.dataset.editProperty);if(!p)throw Error('Listing not found.');for(const [key,value] of Object.entries(p)){const input=form.elements.namedItem(key);if(input)input.value=value??'';}form.dataset.editId=p.id;form.querySelector('[type="submit"]').textContent='Save listing changes for review';form.scrollIntoView({behavior:'smooth'});}catch(error){message.textContent=error.message;message.className='form-message error';}});
form?.addEventListener('submit',async event=>{
  event.preventDefault();if(!user||!['agent','admin'].includes(user.role))return;
  const data=Object.fromEntries(new FormData(form));
  message.textContent='Submitting property for review…';message.className='form-message';
  try{const editing=Boolean(form.dataset.editId),saved=editing?await api('/api/properties','PUT',{...data,id:form.dataset.editId}):await api('/api/properties','POST',data);if(window.KINUpload)await window.KINUpload.attach(form,'property',saved.id);message.textContent='Property saved for review.';message.className='form-message success';delete form.dataset.editId;form.querySelector('[type="submit"]').textContent='Submit listing for review ?';form.reset();const result=await api('/api/properties?mine=1');renderListings(result.properties||[]);}
  catch(error){message.textContent=error.message;message.className='form-message error';}
});
document.getElementById('signOutBtn')?.addEventListener('click',async()=>{try{await api('/api/auth/logout','POST');}finally{location.href='client-login.html';}});
