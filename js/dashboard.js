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
    parts.push('<h3>Quotations</h3>'+quoteRows.map(x=>'<article class="record-item"><strong>'+escapeHtml(x.quote_number)+'</strong><p>'+money(x.total)+' '+escapeHtml(x.currency||'ZAR')+'</p><small>Status: '+escapeHtml(x.status)+' · '+escapeHtml(date(x.created_at))+'</small>'+(x.notes?'<p>'+escapeHtml(x.notes)+'</p>':'')+'</article>').join(''));
  }
  if(invoiceRows.length){
    parts.push('<h3>Invoices</h3>'+invoiceRows.map(x=>'<article class="record-item"><strong>'+escapeHtml(x.invoice_number)+'</strong><p>'+money(x.total)+' '+escapeHtml(x.currency||'ZAR')+' · Paid: '+money(x.amount_paid)+'</p><small>Status: '+escapeHtml(x.status)+' · Due: '+escapeHtml(date(x.due_date))+'</small></article>').join(''));
  }
  projectList.innerHTML=parts.length?parts.join(''):'You do not have any service requests, quotations or invoices yet.';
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
  const results=await Promise.allSettled([loadEnquiries(),loadProjects(),loadTestimonials()]);
  if(results[0].status==='rejected')enquiryList.textContent='Your enquiries could not be loaded. Please refresh this section later.';
  if(results[1].status==='rejected')projectList.textContent='Your quotations and projects could not be loaded. Please refresh this section later.';
  if(results[2].status==='rejected'){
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
  try{await api('/api/service-requests','POST',{request_type:subject,description:details||subject,location:data.get('property_location')||'',budget:data.get('budget')||''});message.textContent='Your request has been submitted.';message.className='form-message success';form.reset();await Promise.all([loadEnquiries(),loadProjects()]);}
  catch(error){message.textContent=error.message;message.className='form-message error';}
});
document.getElementById('signOutBtn')?.addEventListener('click',async()=>{try{await api('/api/auth/logout','POST');}finally{location.href='client-login.html';}});
const testimonialForm=document.getElementById('testimonialForm'),testimonialMessage=document.getElementById('testimonialMessage');
testimonialForm?.addEventListener('submit',async event=>{
  event.preventDefault();if(!user)return;
  const data=Object.fromEntries(new FormData(testimonialForm));
  testimonialMessage.textContent='Submitting your testimonial…';testimonialMessage.className='form-message';
  try{
    await api('/api/testimonials','POST',data);
    testimonialMessage.textContent='Thank you. Your testimonial has been submitted for review.';
    testimonialMessage.className='form-message success';
    testimonialForm.reset();
    await loadTestimonials();
  }catch(error){testimonialMessage.textContent=error.message;testimonialMessage.className='form-message error';}
});