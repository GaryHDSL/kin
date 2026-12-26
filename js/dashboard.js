const api=async(path,method='GET',data)=>{const r=await fetch(path,{method,headers:data?{'content-type':'application/json'}:{},body:data?JSON.stringify(data):undefined});const d=await r.json().catch(()=>({error:'Invalid server response.'}));if(!r.ok)throw Error(d.error||'Request failed');return d;};
const form=document.getElementById('requestForm'),message=document.getElementById('requestMessage');
const enquiryList=document.getElementById('enquiryList'),projectList=document.getElementById('projectList');
let user=null;
const escapeHtml=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const money=value=>'R'+Number(value||0).toLocaleString('en-ZA',{minimumFractionDigits:2,maximumFractionDigits:2});
const date=value=>value?new Date(value).toLocaleDateString('en-ZA'):'—';
async function loadEnquiries(){
  const d=await api('/api/enquiries'),rows=d.enquiries||[];
  document.getElementById('statEnquiries').textContent=rows.length;
  if(!rows.length){enquiryList.textContent='You have not submitted any enquiries yet.';return;}
  enquiryList.innerHTML=rows.map(x=>'<article class="record-item"><strong>'+escapeHtml(x.subject)+'</strong><p>'+escapeHtml(x.message)+'</p><small>'+escapeHtml(x.status)+' · '+escapeHtml(date(x.created_at))+'</small></article>').join('');
}
async function loadProjects(){
  const [requests,quotes,invoices]=await Promise.all([
    api('/api/service-requests'),api('/api/finance/quotations'),api('/api/finance/invoices')
  ]);
  const requestRows=requests.requests||[],quoteRows=quotes.quotations||[],invoiceRows=invoices.invoices||[];
  document.getElementById('statProjects').textContent=requestRows.filter(x=>['in_progress','quoted','reviewing'].includes(x.status)).length;
  document.getElementById('statQuotes').textContent=quoteRows.length;
  const parts=[];
  if(requestRows.length){
    parts.push('<h3>Service requests & projects</h3>'+requestRows.map(x=>'<article class="record-item"><strong>'+escapeHtml(x.request_type)+'</strong><p>'+escapeHtml(x.description)+'</p><small>Status: '+escapeHtml(x.status)+' · '+escapeHtml(date(x.created_at))+(x.budget?' · Budget: '+money(x.budget):'')+'</small></article>').join(''));
  }
  if(quoteRows.length){
    parts.push('<h3>Quotations</h3>'+quoteRows.map(x=>'<article class="record-item"><strong>'+escapeHtml(x.quote_number)+'</strong><p>'+escapeHtml(x.project_name||'Project quotation')+' · '+money(x.total)+' '+escapeHtml(x.currency||'ZAR')+'</p><small>Status: '+escapeHtml(x.status==='rejected'?'declined':x.status)+' · Issued '+escapeHtml(date(x.issued_at||x.created_at))+(x.valid_until?' · Expires '+escapeHtml(date(x.valid_until)):'')+'</small>'+(x.project_description?'<p>'+escapeHtml(x.project_description)+'</p>':'')+'<div class="record-actions"><a class="btn btn-outline" href="/api/finance/quotations?download='+encodeURIComponent(x.id)+'">Download PDF</a><button type="button" data-print-type="quote" data-id="'+escapeHtml(x.id)+'">View / print</button>'+(x.status==='sent'?'<button type="button" data-quote-action="accept" data-id="'+escapeHtml(x.id)+'">Accept quotation</button> <button type="button" data-quote-action="decline" data-id="'+escapeHtml(x.id)+'">Decline quotation</button>':'')+'</div></article>').join(''));
  }
  if(invoiceRows.length){
    parts.push('<h3>Invoices</h3>'+invoiceRows.map(x=>'<article class="record-item"><strong>'+escapeHtml(x.invoice_number)+'</strong><p>'+money(x.total)+' '+escapeHtml(x.currency||'ZAR')+' ? Paid: '+money(x.amount_paid)+'</p><small>Status: '+escapeHtml(x.status)+' ? Due: '+escapeHtml(date(x.due_date))+'</small><p><button type="button" data-print-type="invoice" data-id="'+escapeHtml(x.id)+'">Download / print</button></p>'+(x.items||[]).map(item=>'<p>'+escapeHtml(item.description)+' ? '+escapeHtml(item.quantity)+' ? '+money(item.unit_price)+'</p>').join('')+'</article>').join(''));
  }
  projectList.innerHTML=parts.length?parts.join(''):'You do not have any service requests, quotations or invoices yet.';
}
projectList?.addEventListener('click',async event=>{const button=event.target.closest('[data-quote-action],[data-print-type]');if(!button)return;try{if(button.dataset.printType){const path=button.dataset.printType==='invoice'?'/api/finance/invoices':'/api/finance/quotations',data=await api(path),rows=button.dataset.printType==='invoice'?data.invoices:data.quotations,record=(rows||[]).find(x=>x.id===button.dataset.id);if(!record)throw Error('Document not found.');window.KINFinancePrint?.open(button.dataset.printType,record);return;}button.disabled=true;const result=await api('/api/finance/quotations','PATCH',{id:button.dataset.id,action:button.dataset.quoteAction});if(!result.ok)throw Error('The quotation response was not saved.');await loadProjects();}catch(error){button.disabled=false;window.alert(error.message);}});
async function loadClientJobApplications(){
  const [opportunities,activity]=await Promise.all([api('/api/marketplace?kind=opportunities'),api('/api/marketplace?kind=applications')]);
  const select=document.getElementById('clientJobOpportunity');
  const applied=opportunities.applications||[];
  const available=(opportunities.opportunities||[]).filter(job=>job.status==='approved'&&job.posted_by!==user.id&&!applied.some(item=>item.opportunity_id===job.id));
  select.innerHTML='<option value="">Choose a job opportunity</option>'+available.map(job=>'<option value="'+escapeHtml(job.id)+'">'+escapeHtml(job.title)+' — '+escapeHtml(job.industry)+' · '+escapeHtml(job.location)+'</option>').join('');
  if(!available.length)select.innerHTML='<option value="">No new approved jobs available</option>';
  const rows=activity.applications||[];
  const mine=rows.filter(item=>item.applicant_id===user.id);
  const host=document.getElementById('clientJobApplications');
  host.innerHTML=mine.length?mine.map(item=>'<article class="record-item"><strong>'+escapeHtml(item.title)+'</strong><p>'+escapeHtml(item.message||'Application submitted')+'</p><small>Status: '+escapeHtml(item.status)+' · '+escapeHtml(date(item.created_at))+'</small></article>').join(''):'<p class="muted">You have not applied for a job yet.</p>';
  const form=document.getElementById('jobApplicationForm');
  const submit=form.querySelector('button[type="submit"]');
  submit.disabled=!available.length;
}
async function loadTestimonials(){
  const d=await api('/api/testimonials'),rows=d.testimonials||[];
  document.getElementById('statTestimonials').textContent=rows.length;
  const form=document.getElementById('testimonialForm');
  const note=document.getElementById('testimonialMessage');
  if(rows.length&&note)note.textContent='Your submitted testimonials are listed below. New submissions are reviewed before publication.';
  let list=document.getElementById('testimonialList');
  if(!list){list=document.createElement('div');list.id='testimonialList';list.className='record-list';form?.after(list);}
  list.innerHTML=rows.length?rows.map(x=>'<article class="record-item"><strong>'+escapeHtml(x.project_title||'Your testimonial')+'</strong><p>'+escapeHtml(x.testimonial)+'</p><small>Status: '+escapeHtml(x.status)+' · '+escapeHtml(date(x.created_at))+'</small></article>').join(''):'No testimonials submitted yet.';
}
// Verify the login session separately from dashboard data loading. A failed
// enquiry, quotation, invoice or testimonial request must not sign out a
// correctly authenticated client.
try{
  const d=await api('/api/auth/me');
  user=d.user;
}catch(error){
  location.replace('client-login.html');
}
if(user){
  document.getElementById('accountEmail').textContent=user.email;
  document.getElementById('welcome').textContent='Welcome, '+user.full_name;
  if(user.status==='pending'&&user.role!=='client'){
    document.querySelectorAll('.dashboard-grid,.client-overview').forEach(section=>section.hidden=true);
    const notice=document.createElement('section');notice.className='dash-panel';notice.innerHTML='<span class="section-label">ADMIN APPROVAL</span><h2>Your account is awaiting approval</h2><p>Your selected dashboard is available, but KIN service functions remain locked until an administrator approves your account.</p>';
    document.querySelector('.dashboard-heading')?.before(notice);
  }
  const results=user.status==='active'?await Promise.allSettled([loadEnquiries(),loadProjects(),loadTestimonials(),loadClientJobApplications()]):[];
  if(results[0]?.status==='rejected')enquiryList.textContent='Your enquiries could not be loaded. Please refresh this section later.';
  if(results[1]?.status==='rejected')projectList.textContent='Your quotations and projects could not be loaded. Please refresh this section later.';
  if(results[3]?.status==='rejected'){const host=document.getElementById('clientJobApplications');if(host)host.textContent='Job opportunities could not be loaded. Please try again later.';}
  if(results[2]?.status==='rejected'){
    const note=document.getElementById('testimonialMessage');
    if(note)note.textContent='Your testimonials could not be loaded. Please try again later.';
  }
}
form?.addEventListener('submit',async event=>{
  event.preventDefault();if(!user)return;
  const data=new FormData(form);
  const subject=data.getAll('request_type').join(', ')||'Client service request';
  const details=[data.get('description')||'',data.get('property_type')?'Property type: '+data.get('property_type'):'',data.get('budget')?'Estimated budget: '+data.get('budget'):'',data.get('property_location')?'Location: '+data.get('property_location'):'',data.getAll('extra_services').join(', ')].filter(Boolean).join('\n');
  message.textContent='Submitting your request…';message.className='form-message';
  try{const saved=await api('/api/service-requests','POST',{request_type:subject,description:details||subject,location:data.get('property_location')||'',budget:data.get('budget')||''});if(window.KINUpload)await window.KINUpload.attach(form,'service_request',saved.id);message.textContent='Your request has been submitted.';message.className='form-message success';form.reset();await Promise.all([loadEnquiries(),loadProjects()]);}
  catch(error){message.textContent=error.message;message.className='form-message error';}
});
document.getElementById('jobApplicationForm')?.addEventListener('submit',async event=>{
  event.preventDefault();if(!user)return;
  const jobApplicationForm=event.currentTarget,data=new FormData(jobApplicationForm),note=document.getElementById('jobApplicationMessage');
  const opportunityId=String(data.get('opportunity_id')||''),applicationMessage=String(data.get('message')||'').trim();
  if(!opportunityId||applicationMessage.length<10){note.textContent='Choose a job and write an application message of at least 10 characters.';note.className='form-message error';return;}
  const submit=jobApplicationForm.querySelector('button[type="submit"]');submit.disabled=true;note.textContent='Submitting your application…';note.className='form-message';
  try{
    const saved=await api('/api/marketplace','POST',{action:'apply',opportunity_id:opportunityId,message:applicationMessage});
    if(window.KINUpload)await window.KINUpload.attach(jobApplicationForm,'opportunity_application',saved.id);
    note.textContent='Your job application has been submitted successfully.';note.className='form-message success';jobApplicationForm.reset();await loadClientJobApplications();
  }catch(error){note.textContent=error.message;note.className='form-message error';}
  finally{submit.disabled=false;}
});
document.getElementById('signOutBtn')?.addEventListener('click',async()=>{try{await api('/api/auth/logout','POST');}finally{location.href='client-login.html';}});
const testimonialForm=document.getElementById('testimonialForm'),testimonialMessage=document.getElementById('testimonialMessage');
testimonialForm?.addEventListener('submit',async event=>{
  event.preventDefault();if(!user)return;
  const data=Object.fromEntries(new FormData(testimonialForm));
  testimonialMessage.textContent='Submitting your testimonial…';testimonialMessage.className='form-message';
  try{
    const saved=await api('/api/testimonials','POST',data);if(window.KINUpload)await window.KINUpload.attach(testimonialForm,'testimonial',saved.id);
    testimonialMessage.textContent='Thank you. Your testimonial has been submitted for review.';
    testimonialMessage.className='form-message success';
    testimonialForm.reset();
    await loadTestimonials();
  }catch(error){testimonialMessage.textContent=error.message;testimonialMessage.className='form-message error';}
});
