const api=async(path,method='GET',data)=>{const r=await fetch(path,{method,headers:data?{'content-type':'application/json'}:{},body:data?JSON.stringify(data):undefined});const d=await r.json().catch(()=>({error:'Invalid server response.'}));if(!r.ok)throw Error(d.error||'Request failed');return d;};
const form=document.getElementById('requestForm'),message=document.getElementById('requestMessage');
const enquiryList=document.getElementById('enquiryList'),projectList=document.getElementById('projectList');
let user=null;
const escapeHtml=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
async function loadEnquiries(){
  const d=await api('/api/enquiries');
  const rows=d.enquiries||[];
  document.getElementById('statEnquiries').textContent=rows.length;
  if(!rows.length){enquiryList.textContent='You have not submitted any enquiries yet.';return;}
  enquiryList.innerHTML=rows.map(x=>'<article class="record-item"><strong>'+escapeHtml(x.subject)+'</strong><p>'+escapeHtml(x.message)+'</p><small>'+escapeHtml(x.status)+' · '+escapeHtml(new Date(x.created_at).toLocaleDateString())+'</small></article>').join('');
}
try{
  const d=await api('/api/auth/me');user=d.user;
  if(!user)location.replace('client-login.html');
  else{
    document.getElementById('accountEmail').textContent=user.email;
    document.getElementById('welcome').textContent='Welcome, '+user.full_name;
    await loadEnquiries();
    projectList.textContent='Quotations and project tracking will appear here when those modules are released.';
  }
}catch(error){location.replace('client-login.html');}
form?.addEventListener('submit',async event=>{
  event.preventDefault();if(!user)return;
  const data=new FormData(form);
  const subject=data.getAll('request_type').join(', ')||'Client service request';
  const details=[data.get('description')||'',data.get('property_type')?'Property type: '+data.get('property_type'):'',data.get('budget')?'Estimated budget: '+data.get('budget'):'',data.get('property_location')?'Location: '+data.get('property_location'):'',data.getAll('extra_services').join(', ')].filter(Boolean).join('\n');
  message.textContent='Submitting your request…';message.className='form-message';
  try{await api('/api/service-requests','POST',{request_type:subject,description:details||subject,location:data.get('property_location')||'',budget:data.get('budget')||''});message.textContent='Your request has been submitted.';message.className='form-message success';form.reset();await loadEnquiries();}
  catch(error){message.textContent=error.message;message.className='form-message error';}
});
document.getElementById('signOutBtn')?.addEventListener('click',async()=>{try{await api('/api/auth/logout','POST');}finally{location.href='client-login.html';}});
const testimonialForm=document.getElementById('testimonialForm'),testimonialMessage=document.getElementById('testimonialMessage');
testimonialForm?.addEventListener('submit',event=>{event.preventDefault();if(testimonialMessage){testimonialMessage.textContent='Testimonial submissions are not yet available.';testimonialMessage.className='form-message error';}});
