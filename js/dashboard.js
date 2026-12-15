import {apiGet,apiPost,showMessage} from './api.js';
const requestForm=document.getElementById('requestForm'),requestMessage=document.getElementById('requestMessage');
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function renderRows(el,rows,empty){el.innerHTML=rows.length?rows.join(''):('<p class="muted">'+empty+'</p>');}
let ready=false;
async function load(){
 const d=await apiGet('dashboard');ready=true;
 document.getElementById('accountEmail').textContent=d.user.email;
 document.getElementById('welcome').textContent='Welcome, '+(d.user.full_name||'Client');
 document.getElementById('statEnquiries').textContent=d.enquiries.length;
 document.getElementById('statQuotes').textContent=d.quotations.length;
 document.getElementById('statProjects').textContent=d.projects.length;
 document.getElementById('statTestimonials').textContent=d.testimonial_count;
 renderRows(document.getElementById('enquiryList'),d.enquiries.map(x=>'<div class="record-item"><strong>'+esc(x.service_type)+'</strong><small>'+esc(x.property_location||'Location not supplied')+' · '+new Date(x.created_at).toLocaleDateString()+'</small><span class="status-tag">'+esc(x.status)+'</span></div>'),'No enquiries yet. Submit your first request.');
 const rows=[...d.quotations.map(x=>'<div class="record-item"><strong>Quotation '+esc(x.reference||'')+'</strong><small>'+esc(x.currency)+' '+esc(x.total_amount??'To be confirmed')+'</small><span class="status-tag">'+esc(x.status)+'</span></div>'),...d.projects.map(x=>'<div class="record-item"><strong>'+esc(x.title)+'</strong><small>'+new Date(x.created_at).toLocaleDateString()+'</small><span class="status-tag">'+esc(x.status)+'</span></div>')];
 renderRows(document.getElementById('projectList'),rows,'No quotations or active projects have been added yet.');
}
try{await load();}catch(e){if(/sign in/i.test(e.message))location.replace('client-login.html');else showMessage(requestMessage,e.message,'error');}
requestForm.addEventListener('submit',async e=>{
 e.preventDefault();if(!ready)return;
 const d=new FormData(requestForm),intents=d.getAll('request_type'),services=d.getAll('extra_services');
 if(!intents.length){showMessage(requestMessage,'Please select what you would like to do.','error');return;}
 const service_type=[...intents,...services].join(' • ');
 const description=[d.get('description')||'',d.get('property_type')?'Property type: '+d.get('property_type'):'',d.get('budget')?'Estimated budget: '+d.get('budget'):'',services.length?'Additional services: '+services.join(', '):''].filter(Boolean).join('\n')||'Client submitted a property or service request.';
 showMessage(requestMessage,'Submitting your request…');
 try{await apiPost('enquiry',{service_type,property_location:d.get('property_location'),description});showMessage(requestMessage,'Your request has been submitted.','success');requestForm.reset();await load();}catch(err){showMessage(requestMessage,err.message,'error');}
});
const testimonialForm=document.getElementById('testimonialForm'),testimonialMessage=document.getElementById('testimonialMessage');
testimonialForm.addEventListener('submit',async e=>{
 e.preventDefault();const d=new FormData(testimonialForm);const url=String(d.get('project_url')||'').trim();
 if(url){try{const u=new URL(url);if(!['http:','https:'].includes(u.protocol))throw new Error();}catch{showMessage(testimonialMessage,'Please enter a valid http or https URL.','error');return;}}
 showMessage(testimonialMessage,'Submitting your testimonial…');
 try{await apiPost('testimonial',{display_name:d.get('display_name'),project_title:d.get('project_title'),testimonial:d.get('testimonial'),project_url:url});showMessage(testimonialMessage,'Thank you. Your testimonial has been submitted for review.','success');testimonialForm.reset();await load();}catch(err){showMessage(testimonialMessage,err.message,'error');}
});
document.getElementById('signOutBtn').addEventListener('click',async()=>{try{await apiGet('me');await apiPost('logout',{});}catch(e){}location.href='client-login.html';});
