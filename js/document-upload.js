const list=document.getElementById('documentsList'),msg=document.getElementById('documentsMessage');
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let filesUploaded=false;
const required={agent:['identity','proof_of_address','agency_credentials'],engineer:['identity','proof_of_address','engineering_qualification']};
const labels={identity:'Identity document',proof_of_address:'Proof of address',agency_credentials:'Agency / business credentials',engineering_qualification:'Engineering qualification'};
async function loadDocs(){
 if(!list)return;
 try{
  const [r,auth]=await Promise.all([fetch('/api/documents'),fetch('/api/auth/me',{cache:'no-store'})]);
  const d=await r.json(),me=await auth.json(),user=me.user;
  if(!r.ok)throw Error(d.error||'Could not load documents');
  const docs=d.documents||[];
  const needed=required[user?.role]||[];
  const uploaded=new Set(docs.filter(x=>Boolean(x.linked_to_account)).map(x=>x.purpose));
  const progress=needed.map(key=>(uploaded.has(key)?'✓ ':'○ ')+labels[key]).join(' · ');
  list.innerHTML=(docs.length?docs.map(x=>'<p><a href="/api/documents?download='+encodeURIComponent(x.id)+'">'+esc(x.title)+'</a> <small>· '+esc(x.file_name)+' · '+esc(labels[x.purpose]||x.purpose)+' · '+Math.ceil(Number(x.file_size||0)/1024)+' KB · '+(x.linked_to_account?'linked to account':'waiting for secure account link')+'</small></p>').join(''):'<p class="muted">No documents uploaded yet.</p>')+(needed.length?'<p class="muted"><strong>Verification checklist:</strong> '+esc(progress)+'</p>':'');
 }catch(error){list.textContent=error.message;}
}
document.getElementById('documentsForm')?.addEventListener('kin:files-uploaded',event=>{
 filesUploaded=true;
 if(msg){msg.textContent=event.detail?.activated?'All required documents are uploaded. Your account is now active. Reloading your dashboard…':'Documents uploaded and linked securely. Complete any remaining verification documents shown below.';msg.className='form-message success';}
 loadDocs();
 if(event.detail?.activated)setTimeout(()=>location.reload(),1400);
});
document.getElementById('documentsForm')?.addEventListener('submit',event=>{
 if(filesUploaded){filesUploaded=false;return;}
 if(event.defaultPrevented)return;
 if(msg){msg.textContent='Select Upload Files to add your verification documents.';msg.className='form-message error';}
});
loadDocs();
