const list=document.getElementById('documentsList'),msg=document.getElementById('documentsMessage');
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
async function loadDocs(){if(!list)return;try{const r=await fetch('/api/documents');const d=await r.json();if(!r.ok)throw Error(d.error||'Could not load documents');list.innerHTML=(d.documents||[]).length?(d.documents||[]).map(x=>'<p><a href="/api/documents?download='+encodeURIComponent(x.id)+'">'+esc(x.title)+'</a> <small>· '+esc(x.file_name)+' · '+Math.ceil(Number(x.file_size||0)/1024)+' KB</small></p>').join(''):'<p class="muted">No documents uploaded yet.</p>';}catch(error){list.textContent=error.message;}}
let filesUploaded=false;
document.getElementById('documentsForm')?.addEventListener('kin:files-uploaded',()=>{filesUploaded=true;if(msg){msg.textContent='Files uploaded securely to your private KIN documents.';msg.className='form-message success';}loadDocs();});
document.getElementById('documentsForm')?.addEventListener('submit',event=>{event.preventDefault();if(filesUploaded){filesUploaded=false;return;}if(msg){msg.textContent='Select Upload Files to add documents to your private KIN account.';msg.className='form-message error';}});
loadDocs();
