const api=async(path,method='GET',data)=>{const r=await fetch(path,{method,headers:data?{'content-type':'application/json'}:{},body:data?JSON.stringify(data):undefined});const d=await r.json().catch(()=>({error:'Invalid server response.'}));if(!r.ok)throw Error(d.error||'Request failed');return d;};
const form=document.getElementById('listingForm');
const message=document.getElementById('listingMessage');
const list=document.getElementById('agentListings');
const money=value=>'R'+Number(value||0).toLocaleString('en-ZA',{maximumFractionDigits:0});
let user=null;
const escapeHtml=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function renderListings(rows){
  document.getElementById('totalCount').textContent=rows.length;
  document.getElementById('reviewCount').textContent=rows.filter(x=>x.status==='pending').length;
  document.getElementById('publishedCount').textContent=rows.filter(x=>x.status==='published').length;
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
