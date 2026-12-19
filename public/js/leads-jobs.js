import { supabase, isSupabaseConfigured, showMessage } from './supabase.js';
const $=id=>document.getElementById(id), esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let user=null, profile=null, selectedContact=null, selectedJob=null, conversations=[];
const profileForm=$('leadProfileForm'), jobForm=$('jobForm'), messageForm=$('messageForm');
if(!isSupabaseConfigured){$('setupNotice').textContent='Supabase is not configured. Add your project URL and anon key in js/supabase-config.js, then run supabase/leads-jobs.sql in the Supabase SQL Editor.';disableForms();}
else{
 const {data:{session}}=await supabase.auth.getSession();
 if(!session){location.replace('client-login.html');}
 else{
  user=session.user;$('accountEmail').textContent=user.email;
  await loadProfile();await loadConversations();await loadJobs();await loadLeads();
 }
}
function disableForms(){[profileForm,jobForm,messageForm].forEach(f=>f.querySelectorAll('input,select,textarea,button').forEach(x=>x.disabled=true));$('jobsList').textContent='Database setup required.';$('leadsList').textContent='Database setup required.';}
async function loadProfile(){
 const {data,error}=await supabase.from('lead_accounts').select('*').eq('user_id',user.id).maybeSingle();
 if(error){$('setupNotice').textContent='Leads database setup is required before this workspace can be used: '+error.message;return;}
 profile=data;
 if(data){for(const [key,value] of Object.entries(data)){const field=profileForm.elements.namedItem(key);if(field)field.value=Array.isArray(value)?value.join(', '):(value??'');}}
 else{$('setupNotice').textContent='Complete your professional profile to appear in the leads directory and start connecting.';}
}
profileForm.addEventListener('submit',async e=>{
 e.preventDefault();if(!user)return;const d=new FormData(profileForm);
 const payload={user_id:user.id,account_type:d.get('account_type'),display_name:String(d.get('display_name')).trim(),business_name:String(d.get('business_name')||'').trim(),phone:String(d.get('phone')||'').trim(),location:String(d.get('location')||'').trim(),services:String(d.get('services')||'').split(',').map(x=>x.trim()).filter(Boolean),bio:String(d.get('bio')||'').trim(),is_active:true,updated_at:new Date().toISOString()};
 showMessage($('profileMessage'),'Saving profile…');
 const {error}=await supabase.from('lead_accounts').upsert(payload,{onConflict:'user_id'});
 if(error){showMessage($('profileMessage'),'Could not save profile: '+error.message,'error');return;}
 profile=payload;showMessage($('profileMessage'),'Your leads account has been saved. You can now be found in the directory.','success');await loadLeads();
});
jobForm.addEventListener('submit',async e=>{
 e.preventDefault();if(!user)return;const d=new FormData(jobForm);
 if(!String(d.get('description')).trim()||String(d.get('description')).trim().length<20){showMessage($('jobMessage'),'Please provide at least 20 characters describing the opportunity.','error');return;}
 showMessage($('jobMessage'),'Publishing opportunity…');
 const {error}=await supabase.from('job_posts').insert({owner_id:user.id,title:String(d.get('title')).trim(),category:d.get('category'),description:String(d.get('description')).trim(),location:String(d.get('location')||'').trim(),employment_type:d.get('employment_type'),budget:String(d.get('budget')||'').trim(),contact_email:user.email,status:'open'});
 if(error){showMessage($('jobMessage'),'Could not publish job: '+error.message,'error');return;}
 showMessage($('jobMessage'),'Your opportunity is now published. Interested people can apply and message you.','success');jobForm.reset();await loadJobs();
});
async function loadJobs(){
 const {data,error}=await supabase.from('job_posts').select('id,owner_id,title,category,description,location,employment_type,budget,created_at').eq('status','open').order('created_at',{ascending:false}).limit(60);
 if(error){$('jobsList').textContent='Could not load jobs: '+error.message;return;}
 $('jobCount').textContent=(data?.length||0)+' open';$('jobsList').innerHTML='';
 if(!data?.length){$('jobsList').innerHTML='<p class="muted">No open opportunities yet. Be the first to post one.</p>';return;}
 data.forEach(job=>{
  const el=document.createElement('article');el.className='job-card';
  const head=document.createElement('div');head.className='job-card-head';
  const title=document.createElement('h3');title.textContent=job.title;head.append(title);
  const meta=document.createElement('p');meta.className='job-meta';meta.textContent=[job.category,job.location||'Location not specified',job.employment_type,job.budget].filter(Boolean).join(' · ');
  const desc=document.createElement('p');desc.className='job-description';desc.textContent=job.description;
  const actions=document.createElement('div');actions.className='job-actions';
  if(job.owner_id!==user.id){const apply=document.createElement('button');apply.type='button';apply.className='btn btn-accent';apply.textContent='Apply for this job';apply.addEventListener('click',()=>applyForJob(job));actions.append(apply);}
  const msg=document.createElement('button');msg.type='button';msg.className='text-action';
  if(job.owner_id===user.id){const related=conversations.find(c=>c.job_id===job.id);msg.textContent=related?'Open applicant conversation':'No applicant messages yet';msg.disabled=!related;msg.addEventListener('click',()=>related&&openConversation(related.other,job.id,job.title));}
  else{msg.textContent='Message about this job';msg.addEventListener('click',()=>openConversation(job.owner_id,job.id,job.title));}
  actions.append(msg);
  el.append(head,meta,desc,actions);$('jobsList').append(el);
 });
}
async function applyForJob(job){
 const note=window.prompt('Write a short application message (at least 10 characters):');
 if(note===null)return;if(note.trim().length<10){window.alert('Please write at least 10 characters.');return;}
 const {error}=await supabase.from('job_applications').insert({job_id:job.id,applicant_id:user.id,cover_message:note.trim()});
 if(error){window.alert(error.code==='23505'?'You have already applied for this job.':'Application could not be sent: '+error.message);return;}
 await supabase.from('job_messages').insert({job_id:job.id,sender_id:user.id,recipient_id:job.owner_id,body:'Job application for "'+job.title+'": '+note.trim()});
 await openConversation(job.owner_id,job.id,job.title);window.alert('Your application has been submitted. You can continue the conversation in Messages.');
}
async function loadLeads(){
 const {data,error}=await supabase.from('lead_accounts').select('user_id,account_type,display_name,business_name,phone,location,services,bio').eq('is_active',true).neq('user_id',user.id).order('display_name').limit(100);
 if(error){$('leadsList').textContent='Could not load directory: '+error.message;return;}
 window.leadDirectory=data||[];renderLeads();
}
function renderLeads(){
 const q=($('leadSearch').value||'').toLowerCase();const rows=(window.leadDirectory||[]).filter(x=>[x.display_name,x.business_name,x.location,x.bio,(x.services||[]).join(' '),x.account_type].join(' ').toLowerCase().includes(q));
 $('leadsList').innerHTML='';
 if(!rows.length){$('leadsList').innerHTML='<p class="muted">No matching leads yet. Try another skill or location.</p>';return;}
 rows.forEach(lead=>{
  const card=document.createElement('article');card.className='lead-card';
  const h=document.createElement('h3');h.textContent=lead.business_name||lead.display_name;
  const type=document.createElement('span');type.className='status-tag';type.textContent=lead.account_type.replaceAll('_',' ');
  const details=document.createElement('p');details.className='job-meta';details.textContent=[lead.display_name,lead.location,(lead.services||[]).join(', ')].filter(Boolean).join(' · ');
  const bio=document.createElement('p');bio.className='job-description';bio.textContent=lead.bio||'Professional profile';
  const button=document.createElement('button');button.type='button';button.className='text-action';button.textContent='Message this contact';button.addEventListener('click',()=>openConversation(lead.user_id,null,lead.business_name||lead.display_name));
  card.append(h,type,details,bio,button);$('leadsList').append(card);
 });
}
$('leadSearch').addEventListener('input',renderLeads);
async function loadConversations(){
 const {data,error}=await supabase.from('job_messages').select('id,job_id,sender_id,recipient_id,body,created_at').or('sender_id.eq.'+user.id+',recipient_id.eq.'+user.id).order('created_at',{ascending:false}).limit(200);
 if(error){$('conversationList').textContent='Could not load messages: '+error.message;return;}
 const seen=new Map();(data||[]).forEach(m=>{const other=m.sender_id===user.id?m.recipient_id:m.sender_id;const key=other+'|'+(m.job_id||'direct');if(!seen.has(key))seen.set(key,{other,job_id:m.job_id,last:m});});
 conversations=[...seen.values()];renderConversations();
}
function renderConversations(){
 $('conversationList').innerHTML='';
 if(!conversations.length){$('conversationList').innerHTML='<p class="muted">No messages yet. Start a conversation from a job or lead profile.</p>';return;}
 conversations.forEach(c=>{const b=document.createElement('button');b.type='button';b.className='conversation-item';b.textContent=(c.other===selectedContact?'● ':'')+(c.job_id?'Job discussion':'Direct message')+' · '+new Date(c.last.created_at).toLocaleDateString();b.addEventListener('click',()=>openConversation(c.other,c.job_id,c.job_id?'Job discussion':'Direct message'));$('conversationList').append(b);});
}
async function openConversation(contact,jobId,title){
 selectedContact=contact;selectedJob=jobId;$('threadTitle').textContent=title||'Conversation';messageForm.elements.body.disabled=false;messageForm.querySelector('button').disabled=false;
 let query=supabase.from('job_messages').select('id,sender_id,recipient_id,body,created_at').or('and(sender_id.eq.'+user.id+',recipient_id.eq.'+contact+'),and(sender_id.eq.'+contact+',recipient_id.eq.'+user.id+')');
 if(jobId)query=query.eq('job_id',jobId);else query=query.is('job_id',null);
 const {data,error}=await query.order('created_at',{ascending:true}).limit(100);
 if(error){$('messageThread').textContent='Could not load conversation: '+error.message;return;}
 $('messageThread').innerHTML='';
 (data||[]).filter(m=>!jobId||true).forEach(m=>{const bubble=document.createElement('div');bubble.className='message-bubble '+(m.sender_id===user.id?'sent':'received');const body=document.createElement('p');body.textContent=m.body;const time=document.createElement('small');time.textContent=new Date(m.created_at).toLocaleString();bubble.append(body,time);$('messageThread').append(bubble);});
 if(!(data||[]).length)$('messageThread').innerHTML='<p class="muted">Start the conversation with a message.</p>';
 $('messageThread').scrollTop=$('messageThread').scrollHeight;renderConversations();
}
messageForm.addEventListener('submit',async e=>{
 e.preventDefault();if(!selectedContact)return;const body=messageForm.elements.body.value.trim();if(!body)return;
 const {error}=await supabase.from('job_messages').insert({job_id:selectedJob,sender_id:user.id,recipient_id:selectedContact,body});
 if(error){showMessage($('messageStatus'),'Message not sent: '+error.message,'error');return;}
 messageForm.reset();showMessage($('messageStatus'),'Message sent.','success');await openConversation(selectedContact,selectedJob,$('threadTitle').textContent);await loadConversations();
});
$('signOutBtn').addEventListener('click',async()=>{await supabase.auth.signOut();location.href='client-login.html';});
