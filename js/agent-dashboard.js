const api=async(path,method='GET',data)=>{const r=await fetch(path,{method,headers:data?{'content-type':'application/json'}:{},body:data?JSON.stringify(data):undefined});const raw=await r.text();let d={};try{d=raw?JSON.parse(raw):{};}catch{const detail=r.status>=500?'The server could not complete this request. Please try again shortly.':'The server returned an unreadable response.';throw Error(detail+' (HTTP '+r.status+')');}if(!r.ok)throw Error(d.error||d.message||('Request failed (HTTP '+r.status+').'));return d;};
const form=document.getElementById('listingForm');
const message=document.getElementById('listingMessage');
const list=document.getElementById('agentListings');
const listingToggle=document.getElementById('toggleListingForm');
const cancelListing=document.getElementById('cancelListingForm');
function setListingFormOpen(open){
 if(!form||!listingToggle)return;
 form.hidden=!open;
 listingToggle.hidden=open;
 listingToggle.setAttribute('aria-expanded',String(open));
 if(open){form.scrollIntoView({behavior:'smooth',block:'start'});form.querySelector('input,select,textarea')?.focus({preventScroll:true});}
}
listingToggle?.addEventListener('click',()=>setListingFormOpen(true));
cancelListing?.addEventListener('click',()=>{form?.reset();setListingFormOpen(false);if(message)message.textContent='';});
const money=value=>'R'+Number(value||0).toLocaleString('en-ZA',{maximumFractionDigits:0});
let user=null;
const escapeHtml=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const agentEnquiries=document.getElementById('agentEnquiries'),agentAppointments=document.getElementById('agentAppointments');
const dateInput=value=>value?new Date(value).toISOString().slice(0,16):'';
async function loadAgentEnquiries(){
 if(!agentEnquiries)return;
 const status=document.getElementById('agentEnquiriesMessage');
 try{
  const data=await api('/api/agent/enquiries'),rows=data.enquiries||[];
  agentEnquiries.innerHTML=rows.length?rows.map(x=>'<article class="record-item"><strong>'+escapeHtml(x.subject||'Property enquiry')+'</strong><p>'+escapeHtml(x.full_name)+' · <a href="mailto:'+escapeHtml(x.email)+'">'+escapeHtml(x.email)+'</a>'+(x.phone?' · '+escapeHtml(x.phone):'')+'</p>'+(x.property_title?'<p>Property: '+escapeHtml(x.property_title)+'</p>':'')+'<p>'+escapeHtml(x.message)+'</p><label>Status <select data-agent-enquiry-status="'+escapeHtml(x.id)+'">'+['new','reviewing','responded','closed'].map(s=>'<option value="'+s+'" '+(x.status===s?'selected':'')+'>'+s+'</option>').join('')+'</select></label> <label>Follow-up <input type="datetime-local" data-agent-follow-up="'+escapeHtml(x.id)+'" value="'+escapeHtml(dateInput(x.follow_up_at))+'"></label> <button type="button" data-agent-enquiry-save="'+escapeHtml(x.id)+'">Save follow-up</button><form data-viewing-enquiry="'+escapeHtml(x.id)+'"><label>Viewing date and time<input type="datetime-local" name="scheduled_at" required></label><label>Viewing notes<input name="notes" maxlength="2000" placeholder="Meeting point or access notes"></label><button type="submit">Schedule viewing</button></form></article>').join(''):'<p>No customer enquiries are assigned to you.</p>';
  if(status)status.textContent='';
 }catch(error){agentEnquiries.innerHTML='<p class="muted">Enquiries could not be loaded. '+escapeHtml(error.message)+'</p>';if(status)status.textContent='Check your agent access and refresh this section.';}
}
async function loadAgentAppointments(){
 if(!agentAppointments)return;
 const status=document.getElementById('agentAppointmentsMessage');
 try{
  const data=await api('/api/agent/appointments'),rows=data.appointments||[];
  agentAppointments.innerHTML=rows.length?rows.map(x=>'<article class="record-item"><strong>'+escapeHtml(x.property_title||x.subject||'Property viewing')+'</strong><p>'+escapeHtml(x.client_name||'Customer')+' · '+escapeHtml(x.client_email||'')+'</p><p>'+escapeHtml(new Date(x.scheduled_at).toLocaleString('en-ZA'))+'</p><label>Status <select data-agent-appointment-status="'+escapeHtml(x.id)+'">'+['scheduled','confirmed','completed','cancelled','no_show'].map(s=>'<option value="'+s+'" '+(x.status===s?'selected':'')+'>'+s.replace('_',' ')+'</option>').join('')+'</select></label> <button type="button" data-agent-appointment-save="'+escapeHtml(x.id)+'">Update viewing</button><p>'+escapeHtml(x.notes||'')+'</p></article>').join(''):'<p>No viewings are scheduled.</p>';
  if(status)status.textContent='';
 }catch(error){agentAppointments.innerHTML='<p class="muted">Appointments could not be loaded. '+escapeHtml(error.message)+'</p>';if(status)status.textContent='Check your agent access and refresh this section.';}
}
agentEnquiries?.addEventListener('click',async event=>{
 const save=event.target.closest('[data-agent-enquiry-save]');
 if(save){const id=save.dataset.agentEnquirySave,status=agentEnquiries.querySelector('[data-agent-enquiry-status="'+id+'"]').value,follow_up_at=agentEnquiries.querySelector('[data-agent-follow-up="'+id+'"]').value;try{await api('/api/agent/enquiries','PATCH',{id,status,follow_up_at});document.getElementById('agentEnquiriesMessage').textContent='Enquiry follow-up saved.';await loadAgentEnquiries();}catch(error){document.getElementById('agentEnquiriesMessage').textContent=error.message;}return;}
});
agentAppointments?.addEventListener('click',async event=>{const button=event.target.closest('[data-agent-appointment-save]');if(!button)return;const id=button.dataset.agentAppointmentSave,status=agentAppointments.querySelector('[data-agent-appointment-status="'+id+'"]').value;button.disabled=true;try{await api('/api/agent/appointments','PATCH',{id,status});document.getElementById('agentAppointmentsMessage').textContent='Viewing updated.';await loadAgentAppointments();}catch(error){document.getElementById('agentAppointmentsMessage').textContent=error.message;button.disabled=false;}});
agentEnquiries?.addEventListener('submit',async event=>{const form=event.target.closest('form[data-viewing-enquiry]');if(!form)return;event.preventDefault();const data=Object.fromEntries(new FormData(form));try{await api('/api/agent/appointments','POST',{enquiry_id:form.dataset.viewingEnquiry,...data});document.getElementById('agentAppointmentsMessage').textContent='Viewing scheduled.';form.reset();await loadAgentAppointments();}catch(error){document.getElementById('agentAppointmentsMessage').textContent=error.message;}});
function renderListings(rows){
  document.getElementById('totalCount').textContent=rows.length;
  document.getElementById('reviewCount').textContent=rows.filter(x=>x.status==='pending').length;
  document.getElementById('publishedCount').textContent=rows.filter(x=>x.status==='published').length;
  if(!rows.length){list.textContent='You have not submitted any properties yet.';return;}
  list.innerHTML=rows.map(p=>'<article class="record-item"><strong>'+escapeHtml(p.title)+'</strong><p>'+escapeHtml(p.suburb)+', '+escapeHtml(p.city)+' · '+money(p.price)+'</p><small>Status: '+escapeHtml(p.status)+'</small><p><button type="button" data-edit-property="'+escapeHtml(p.id)+'">Edit listing</button></p></article>').join('');
}
try{
  const d=await api('/api/auth/me');
  user=d.user;
  if(!user){location.replace('client-login.html');}
  else{
    document.getElementById('welcome').textContent='Welcome, '+user.full_name;
    document.getElementById('accountEmail').textContent=user.email;
    if(user.status==='pending'&&user.role==='agent'){
      form.hidden=true;if(listingToggle)listingToggle.hidden=true;
      const grids=document.querySelectorAll('.agent-grid');
      if(grids[0])grids[0].hidden=true;
      if(grids[1]){if(grids[1].children[0])grids[1].children[0].hidden=true;if(grids[1].children[1])grids[1].children[1].hidden=true;}
      const grid=grids[1]||grids[0];
      const notice=document.createElement('section');notice.className='dash-panel';
      notice.innerHTML='<span class="section-label">DOCUMENT VERIFICATION</span><h2>Complete your Agent verification</h2><p>Upload your identity document, proof of address and agency / business credentials in the document panel below. Your account activates automatically when all three required documents are uploaded and linked.</p>';
      document.querySelector('main.dashboard')?.insertBefore(notice,grid||null);
    }else if(!['agent','admin'].includes(user.role)){
      form.hidden=true;if(listingToggle)listingToggle.hidden=true;
      message.textContent='Your agent application must be approved before you can submit property listings.';
      message.className='form-message error';
      list.textContent='Your application is awaiting approval. Please contact support if you need an update.';
    }else{
      // Load each dashboard area independently: a failed enquiry or appointment API
      // must never make a successfully loaded property inventory appear broken.
      const inventory=async()=>{
        try{
          const result=await api('/api/properties?mine=1');
          renderListings(result.properties||[]);
        }catch(error){
          list.innerHTML='<p class="muted">Your property inventory could not be loaded: '+escapeHtml(error.message)+'</p><button type="button" id="retryAgentListings">Retry loading listings</button>';
          ['totalCount','reviewCount','publishedCount'].forEach(id=>{const el=document.getElementById(id);if(el)el.textContent='—';});
        }
      };
      await inventory();
      document.getElementById('retryAgentListings')?.addEventListener('click',inventory);
      if(user.role==='agent')await Promise.allSettled([loadAgentEnquiries(),loadAgentAppointments()]);
    }
  }
}catch(error){
  const text='Your session could not be verified: '+error.message+'. Please sign in again.';
  if(list){list.innerHTML='<p class="muted">'+escapeHtml(text)+'</p>';}
  console.error('Agent dashboard authentication failed:',error);
}
list?.addEventListener('click',async event=>{const button=event.target.closest('[data-edit-property]');if(!button)return;try{const result=await api('/api/properties?mine=1'),p=(result.properties||[]).find(x=>x.id===button.dataset.editProperty);if(!p)throw Error('Listing not found.');for(const [key,value] of Object.entries(p)){const input=form.elements.namedItem(key);if(input)input.value=value??'';}form.dataset.editId=p.id;form.querySelector('[type="submit"]').textContent='Save listing changes for review';form.scrollIntoView({behavior:'smooth'});}catch(error){message.textContent=error.message;message.className='form-message error';}});
form?.addEventListener('submit',async event=>{
  event.preventDefault();if(!user||!['agent','admin'].includes(user.role))return;
  const data=Object.fromEntries(new FormData(form));
  message.textContent='Submitting property for review…';message.className='form-message';
  try{const editing=Boolean(form.dataset.editId),saved=editing?await api('/api/properties','PUT',{...data,id:form.dataset.editId}):await api('/api/properties','POST',data);if(window.KINUpload)await window.KINUpload.attach(form,'property',saved.id);message.textContent='Property saved for review.';message.className='form-message success';delete form.dataset.editId;form.querySelector('[type="submit"]').textContent='Submit listing for review';form.reset();setListingFormOpen(false);const result=await api('/api/properties?mine=1');renderListings(result.properties||[]);}
  catch(error){message.textContent=error.message;message.className='form-message error';}
});
document.getElementById('signOutBtn')?.addEventListener('click',async()=>{try{await api('/api/auth/logout','POST');}finally{location.href='client-login.html';}});
