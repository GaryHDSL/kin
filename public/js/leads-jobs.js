const $=id=>document.getElementById(id);
const csrf=document.querySelector('meta[name="csrf-token"]')?.content||'';
const profileForm=$('leadProfileForm'),jobForm=$('jobForm'),messageForm=$('messageForm');
let currentUserId=null, selectedContact=null, selectedJob=null, allMessages=[];
async function api(path,method='GET',data=null){
 const response=await fetch(path,{method,credentials:'same-origin',headers:{Accept:'application/json','Content-Type':'application/json','X-CSRF-TOKEN':csrf,'X-Requested-With':'XMLHttpRequest'},body:data?JSON.stringify(data):undefined});
 if(response.redirected){location.href=response.url;throw Error('Please sign in to continue.');}
 const result=await response.json().catch(()=>({message:'The server returned an invalid response.'}));
 if(!response.ok)throw Error(result.message||result.error||'Request failed.');
 return result;
}
function note(id,message,error=false){const el=$(id);if(el){el.textContent=message;el.classList.toggle('error',error);}}
function esc(v){return String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));}
async function start(){
 try{
  const p=await api('/api/leads-jobs/profile');currentUserId=p.profile?.user_id||null;
  if(p.profile&&profileForm){for(const [k,v] of Object.entries(p.profile)){const el=profileForm.elements.namedItem(k);if(el)el.value=Array.isArray(v)?v.join(', '):(v??'');}}
  await Promise.all([loadJobs(),loadLeads(),loadMessages()]);
 }catch(e){note('setupNotice',e.message,true);if(/sign in|unauthenticated/i.test(e.message))location.href='/client-login.html';}
}
profileForm?.addEventListener('submit',async e=>{
 e.preventDefault();const d=Object.fromEntries(new FormData(profileForm).entries());
 try{const r=await api('/api/leads-jobs/profile','POST',d);note('profileMessage',r.message);await loadLeads();}
 catch(err){note('profileMessage',err.message,true);}
});
jobForm?.addEventListener('submit',async e=>{
 e.preventDefault();const d=Object.fromEntries(new FormData(jobForm).entries());
 try{const r=await api('/api/job-posts','POST',d);note('jobMessage',r.message);jobForm.reset();await loadJobs();}
 catch(err){note('jobMessage',err.message,true);}
});
async function loadJobs(){
 const d=await api('/api/job-posts');const box=$('jobsList');if(!box)return;
 $('jobCount').textContent=(d.jobs?.length||0)+' open';
 box.innerHTML='';
 if(!d.jobs?.length){box.textContent='No open opportunities yet.';return;}
 d.jobs.forEach(job=>{
  const card=document.createElement('article');card.className='job-card';
  const title=document.createElement('h3');title.textContent=job.title;
  const meta=document.createElement('p');meta.className='job-meta';meta.textContent=[job.category,job.location,job.employment_type,job.budget].filter(Boolean).join(' · ');
  const desc=document.createElement('p');desc.className='job-description';desc.textContent=job.description;
  const apply=document.createElement('button');apply.type='button';apply.className='btn btn-accent';apply.textContent='Apply for this job';apply.onclick=async()=>{const message=prompt('Write your application message (at least 10 characters):');if(!message||message.trim().length<10)return;try{const r=await api('/api/job-posts/'+job.id+'/apply','POST',{cover_message:message.trim()});note('jobMessage',r.message);}catch(e){note('jobMessage',e.message,true);}};
  const msg=document.createElement('button');msg.type='button';msg.className='text-action';msg.textContent='Message employer';msg.onclick=()=>openConversation(job.owner_id,job.id,job.title);
  card.append(title,meta,desc,apply,msg);box.append(card);
 });
}
async function loadLeads(){
 const d=await api('/api/leads');const box=$('leadsList');if(!box)return;box.innerHTML='';
 if(!d.leads?.length){box.textContent='No professional profiles are listed yet.';return;}
 d.leads.forEach(lead=>{
  const card=document.createElement('article');card.className='lead-card';
  const h=document.createElement('h3');h.textContent=lead.business_name||lead.display_name;
  const meta=document.createElement('p');meta.className='job-meta';meta.textContent=[lead.display_name,lead.location,(lead.services||[]).join(', ')].filter(Boolean).join(' · ');
  const bio=document.createElement('p');bio.textContent=lead.bio||'Professional profile';
  const button=document.createElement('button');button.type='button';button.className='text-action';button.textContent='Message this contact';button.onclick=()=>openConversation(lead.user_id,null,lead.business_name||lead.display_name);
  card.append(h,meta,bio,button);box.append(card);
 });
}
async function loadMessages(){
 const d=await api('/api/leads-jobs/messages');allMessages=d.messages||[];
 const box=$('conversationList');if(!box)return;box.innerHTML='';
 if(!allMessages.length){box.textContent='No messages yet. Start a conversation from a job or lead profile.';return;}
 const seen=new Map();
 allMessages.forEach(m=>{const other=String(m.sender_id)===String(currentUserId)?m.recipient_id:m.sender_id;const key=String(other)+'|'+(m.job_id||'');if(!seen.has(key))seen.set(key,{other,job_id:m.job_id,last:m});});
 seen.forEach(c=>{const b=document.createElement('button');b.type='button';b.className='conversation-item';b.textContent='Conversation · '+new Date(c.last.created_at).toLocaleDateString();b.onclick=()=>openConversation(c.other,c.job_id,'Conversation');box.append(b);});
}
function openConversation(contact,jobId,title){
 selectedContact=contact;selectedJob=jobId;$('threadTitle').textContent=title||'Conversation';
 const body=$('messageForm')?.elements?.body;if(body)body.disabled=false;
 const button=messageForm?.querySelector('button');if(button)button.disabled=false;
 renderThread();
}
function renderThread(){
 const box=$('messageThread');if(!box)return;box.innerHTML='';
 allMessages.filter(m=>(String(m.sender_id)===String(selectedContact)||String(m.recipient_id)===String(selectedContact))&&String(m.job_id||'')===String(selectedJob||'')).sort((a,b)=>new Date(a.created_at)-new Date(b.created_at)).forEach(m=>{const p=document.createElement('p');p.textContent=(String(m.sender_id)===String(currentUserId)?'You: ':'Them: ')+m.body;box.append(p);});
}
messageForm?.addEventListener('submit',async e=>{
 e.preventDefault();const body=String(new FormData(messageForm).get('body')||'').trim();if(!selectedContact||!body)return;
 try{await api('/api/leads-jobs/messages','POST',{recipient_id:selectedContact,job_id:selectedJob,body});messageForm.reset();await loadMessages();renderThread();}
 catch(err){note('messageStatus',err.message,true);}
});
$('leadSearch')?.addEventListener('input',()=>{const q=$('leadSearch').value.toLowerCase();document.querySelectorAll('.lead-card').forEach(card=>card.hidden=!card.textContent.toLowerCase().includes(q));});
start();
