(() => {
  const maxSize=5*1024*1024,maxFiles=10,maxTotal=30*1024*1024;
  const allowed=new Set(['application/pdf','image/jpeg','image/png','image/webp','image/gif','application/vnd.openxmlformats-officedocument.wordprocessingml.document']);
  const extMime={pdf:'application/pdf',jpg:'image/jpeg',jpeg:'image/jpeg',png:'image/png',webp:'image/webp',gif:'image/gif',docx:'application/vnd.openxmlformats-officedocument.wordprocessingml.document'};
  const states=new WeakMap();
  const style=document.createElement('style');
  style.textContent='.kin-upload{margin:12px 0;padding:12px;border:1px dashed #aab9ae;border-radius:10px;background:#f8fbf9}.kin-upload-controls{display:flex;gap:10px;align-items:center;flex-wrap:wrap}.kin-upload-button{border:1px solid #287344;border-radius:8px;padding:10px 14px;background:#fff;color:#205638;font:inherit;font-weight:700;cursor:pointer;min-height:44px}.kin-upload-button:focus-visible,.kin-upload-remove:focus-visible{outline:3px solid #e39a26;outline-offset:2px}.kin-upload-status{font-size:13px;color:#53645a}.kin-upload-error{color:#a12626!important}.kin-upload-assets-title{margin:12px 0 0;color:#205638;font-size:13px;font-weight:800}.kin-upload-list{display:grid;gap:8px;margin:8px 0 0;padding:0;list-style:none}.kin-upload-item{display:flex;gap:10px;align-items:center;min-width:0;padding:8px;background:#fff;border:1px solid #e1e8e3;border-radius:8px}.kin-upload-preview{width:54px;height:54px;flex:0 0 54px;object-fit:cover;border-radius:6px;background:#edf2ee}.kin-upload-fileicon{display:grid;place-items:center;width:54px;height:54px;flex:0 0 54px;border-radius:6px;background:#edf2ee;color:#315267;font-weight:800}.kin-upload-info{flex:1;min-width:0;font-size:13px}.kin-upload-name{overflow-wrap:anywhere;font-weight:700}.kin-upload-meta{color:#66756b;margin-top:2px}.kin-upload-remove{min-width:40px;min-height:40px;border:0;border-radius:8px;background:#f6eeee;color:#8d2929;font-size:20px;cursor:pointer}@media(max-width:520px){.kin-upload{padding:9px}.kin-upload-button{width:100%}.kin-upload-item{align-items:flex-start}.kin-upload-remove{margin-left:auto}}';
  document.head.append(style);

  const getMime=file=>file.type||extMime[file.name.split('.').pop().toLowerCase()]||'';
  const readBase64=file=>new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(String(reader.result).split(',')[1]||'');reader.onerror=()=>reject(new Error('Could not read '+file.name+'.'));reader.readAsDataURL(file);});
  const status=(state,text,error=false)=>{state.status.textContent=text;state.status.classList.toggle('kin-upload-error',error);};
  function render(state){
    state.urls.forEach(url=>URL.revokeObjectURL(url));state.urls=[];
    state.list.replaceChildren();
    [...state.files.map((file,index)=>({file,index,uploaded:false})),...state.assets.map(asset=>({file:asset.file,asset,uploaded:true}))].forEach(entry=>{
      const {file,index,asset,uploaded}=entry;
      const item=document.createElement('li');item.className='kin-upload-item';
      if(getMime(file).startsWith('image/')){const img=document.createElement('img');img.className='kin-upload-preview';img.alt='Preview of '+file.name;img.src=URL.createObjectURL(file);state.urls.push(img.src);item.append(img);}
      else{const icon=document.createElement('span');icon.className='kin-upload-fileicon';icon.textContent=file.type==='application/pdf'?'PDF':'FILE';item.append(icon);}
      const info=document.createElement('div');info.className='kin-upload-info';
      const name=document.createElement('div');name.className='kin-upload-name';name.textContent=file.name;
      const meta=document.createElement('div');meta.className='kin-upload-meta';meta.textContent=(file.size/1024).toFixed(0)+' KB';info.append(name,meta);
      const remove=document.createElement('button');remove.type='button';remove.className='kin-upload-remove';remove.setAttribute('aria-label','Remove '+file.name);remove.textContent='Remove';remove.disabled=state.busy;
      remove.addEventListener('click',()=>{state.files.splice(index,1);render(state);status(state,state.files.length?state.files.length+' file(s) selected. Submit this form to upload.':'Choose up to '+maxFiles+' files, '+(maxSize/1024/1024)+' MB each.');});
      item.append(info,remove);state.list.append(item);
    });
  }
  function create(form){
    if(states.has(form))return states.get(form);
    const box=document.createElement('div');box.className='kin-upload';
    const controls=document.createElement('div');controls.className='kin-upload-controls';
    const button=document.createElement('button');button.type='button';button.className='kin-upload-button';button.textContent='Upload Files';
    const retry=document.createElement('button');retry.type='button';retry.className='kin-upload-button';retry.textContent='Retry saving file references';retry.hidden=true;
    const input=document.createElement('input');input.type='file';input.multiple=true;input.accept='.pdf,.jpg,.jpeg,.png,.webp,.gif,.docx,application/pdf,image/jpeg,image/png,image/webp,image/gif,application/vnd.openxmlformats-officedocument.wordprocessingml.document';input.hidden=true;input.setAttribute('aria-label','Choose files to upload');
    const message=document.createElement('span');message.className='kin-upload-status';message.setAttribute('role','status');message.setAttribute('aria-live','polite');
    const list=document.createElement('ul');list.className='kin-upload-list';
    controls.append(button,retry,input,message);box.append(controls,list);const submitButton=form.querySelector('button[type="submit"],input[type="submit"]');if(submitButton)form.insertBefore(box,submitButton);else form.append(box);
    const state={form,box,button,retry,input,status:message,list,files:[],assets:[],ids:[],busy:false,bypass:false,urls:[],pendingTarget:null,activation:null};states.set(form,state);
    button.addEventListener('click',()=>{if(!state.busy)input.click();});
    retry.addEventListener('click',()=>{if(state.pendingTarget){const ids=state.ids.slice();attach(form,state.pendingTarget.type,state.pendingTarget.id).then(result=>form.dispatchEvent(new CustomEvent('kin:files-uploaded',{detail:{ids,activated:Boolean(result.activated),status:result.status||null,missing:result.missing||[]}}))).catch(error=>status(state,error.message,true));}});
    input.addEventListener('change',()=>{
      const chosen=[...input.files],all=[...state.files,...chosen];
      if(all.length+state.ids.length>maxFiles){status(state,'You can upload up to '+maxFiles+' files per form.',true);input.value='';return;}
      const total=all.reduce((n,f)=>n+f.size,0);
      if(total>maxTotal){status(state,'Combined file size must be 30 MB or less.',true);input.value='';return;}
      for(const file of chosen){const mime=getMime(file);if(!allowed.has(mime)){status(state,file.name+': upload a PDF, JPG, PNG, WebP, GIF or DOCX file.',true);input.value='';return;}if(file.size>maxSize){status(state,file.name+': file is larger than the 5 MB limit.',true);input.value='';return;}}
      state.files=all;input.value='';render(state);status(state,state.files.length+' file(s) selected. Submit this form to upload.');
    });
    form.addEventListener('reset',()=>{setTimeout(()=>{state.files=[];state.assets=[];state.ids=[];state.pendingTarget=null;state.retry.hidden=true;state.busy=false;state.bypass=false;button.disabled=false;render(state);status(state,'Choose up to '+maxFiles+' files, '+(maxSize/1024/1024)+' MB each.');},0);});
    form.addEventListener('submit',event=>{
      if(state.bypass){state.bypass=false;return;}if(!state.files.length)return;
      event.preventDefault();event.stopImmediatePropagation();
      const submitter=event.submitter;state.busy=true;button.disabled=true;uploadSelected(state).then(()=>{state.bypass=true;state.busy=false;button.disabled=false;if(submitter)form.requestSubmit(submitter);else form.requestSubmit();}).catch(error=>{state.busy=false;button.disabled=false;status(state,error.message||'File upload failed. Check your connection and retry.',true);render(state);});
    },true);
    status(state,'Choose up to '+maxFiles+' files, '+(maxSize/1024/1024)+' MB each.');
    return state;
  }
  function xhrUpload(payload,onProgress){
    return new Promise((resolve,reject)=>{
      const xhr=new XMLHttpRequest();xhr.open('POST','/api/documents');xhr.setRequestHeader('content-type','application/json');
      xhr.upload.onprogress=e=>{if(e.lengthComputable)onProgress(Math.round(e.loaded/e.total*100));};
      xhr.onerror=()=>reject(new Error('Network error while uploading. Check your connection and retry.'));
      xhr.onload=()=>{let result={};try{result=JSON.parse(xhr.responseText);}catch{}if(xhr.status<200||xhr.status>=300)reject(new Error(result.error||'Upload failed (HTTP '+xhr.status+').'));else resolve(result);};
      xhr.send(JSON.stringify(payload));
    });
  }
  async function uploadSelected(state){
    const purpose=state.form.elements.namedItem('purpose')?.value||'dashboard';
    const title=state.form.elements.namedItem('title')?.value?.trim()||'';
    const pending=state.files.slice();state.files=[];
    for(let i=0;i<pending.length;i++){
      const file=pending[i];
      try{
        const base64=await readBase64(file);
        const uploaded=await xhrUpload({title:title?(pending.length===1?title:title+' - '+file.name):file.name,file_name:file.name,mime_type:getMime(file),file_base64:base64,purpose},progress=>status(state,'Uploading '+file.name+' ('+(i+1)+'/'+pending.length+') — '+progress+'%'));
        if(!uploaded.id)throw new Error('Server did not return a file reference.');state.ids.push(uploaded.id);state.assets.push({file,id:uploaded.id});
      }catch(error){state.files=[...pending.slice(i),...state.files];render(state);throw new Error(file.name+': '+error.message);}
    }
    const uploadedIds=state.ids.slice();render(state);status(state,state.ids.length+' file(s) uploaded securely. Saving form...');
    if(state.form.id==='documentsForm'){
      const me=await fetch('/api/auth/me',{cache:'no-store'}).then(response=>response.json());
      if(!me.user?.id)throw new Error('Your session expired. Sign in again before saving these documents.');
      state.activation=await attach(state.form,'user',me.user.id);
    }
    state.form.dispatchEvent(new CustomEvent('kin:files-uploaded',{detail:{ids:uploadedIds,activated:Boolean(state.activation?.activated),status:state.activation?.status||null,missing:state.activation?.missing||[]}}));
  }
  async function attach(form,entityType,entityId){
    const state=states.get(form);if(!state?.ids.length)return {attached:0};
    state.pendingTarget={type:entityType,id:entityId};
    const response=await fetch('/api/attachments',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({entity_type:entityType,entity_id:entityId,document_ids:state.ids})});
    const result=await response.json().catch(()=>({error:'Could not save file references.'}));
    if(!response.ok){state.retry.hidden=false;status(state,result.error||'Could not attach uploaded files. Retry when the connection is available.',true);throw new Error(result.error||'Could not attach uploaded files.');}
    const attached=state.ids.length;state.ids=[];state.pendingTarget=null;state.retry.hidden=true;state.activation=result;status(state,attached+' file(s) attached to this record.');return {...result,attached};
  }
  function bind(root=document){root.querySelectorAll('form').forEach(create);}
  bind();
  new MutationObserver(records=>records.forEach(record=>record.addedNodes.forEach(node=>{if(node.nodeType!==1)return;if(node.matches('form'))create(node);bind(node);}))).observe(document.documentElement,{childList:true,subtree:true});
  window.KINUpload={attach,bind};
})();
