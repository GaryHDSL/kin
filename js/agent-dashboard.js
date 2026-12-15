import {apiGet,apiPost,showMessage} from './api.js';
const form=document.getElementById('listingForm'),message=document.getElementById('listingMessage'),list=document.getElementById('agentListings');
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let allowed=false;
async function load(){
 const d=await apiGet('agent-listings');allowed=true;
 document.getElementById('accountEmail').textContent=d.user.email;
 document.getElementById('welcome').textContent='Welcome, '+(d.user.full_name||'Agent');
 const rows=d.properties||[];
 document.getElementById('totalCount').textContent=rows.length;
 document.getElementById('reviewCount').textContent=rows.filter(x=>x.status==='pending_review').length;
 document.getElementById('publishedCount').textContent=rows.filter(x=>x.status==='published').length;
 list.innerHTML=rows.length?rows.map(x=>'<article class="record-item"><strong>'+esc(x.title)+'</strong><small>'+esc(x.suburb)+', '+esc(x.city)+' · '+esc(x.listing_type==='rent'?'To rent':'For sale')+' · '+esc(x.currency)+' '+Number(x.price||0).toLocaleString('en-ZA')+'</small><span class="status-tag">'+esc(x.status.replaceAll('_',' '))+'</span></article>').join(''):'<p class="muted">You have not posted any properties yet.</p>';
}
try{await apiGet('me');await load();}catch(e){if(/sign in/i.test(e.message))location.replace('client-login.html');else{document.querySelector('.agent-grid').hidden=true;list.textContent='Your agent application is awaiting approval. You can sign in as a client while Core Webber reviews your application.';document.getElementById('welcome').textContent='Agent access pending';showMessage(message,e.message,'error');}}
form.addEventListener('submit',async e=>{
 e.preventDefault();if(!allowed)return;const d=new FormData(form);
 const urls=String(d.get('image_urls')||'').split(/\n|,/).map(x=>x.trim()).filter(Boolean);
 try{urls.forEach(x=>{const u=new URL(x);if(!['http:','https:'].includes(u.protocol))throw new Error();});}catch{showMessage(message,'Please enter valid http or https image URLs only.','error');return;}
 const payload={title:d.get('title'),description:d.get('description'),listing_type:d.get('listing_type'),property_type:d.get('property_type'),price:Number(d.get('price')),address:d.get('address'),suburb:d.get('suburb'),city:d.get('city'),bedrooms:d.get('bedrooms'),bathrooms:d.get('bathrooms'),image_urls:urls,features:String(d.get('features')||'').split(',').map(x=>x.trim()).filter(Boolean)};
 showMessage(message,'Submitting your property for review…');
 try{await apiPost('agent-listing',payload);showMessage(message,'Listing submitted. It will appear publicly after Core Webber approves it.','success');form.reset();await load();}catch(err){showMessage(message,err.message,'error');}
});
document.getElementById('signOutBtn').addEventListener('click',async()=>{try{await apiPost('logout',{});}catch(e){}location.href='client-login.html';});
