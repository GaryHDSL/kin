let csrfToken = '';
export async function apiGet(action) {
 const r=await fetch('api/?action='+encodeURIComponent(action),{credentials:'same-origin',headers:{'Accept':'application/json'}});
 const d=await r.json().catch(()=>({error:'Unexpected server response.'}));
 if(!r.ok)throw new Error(d.error||'Request failed.'); if(d.csrf)csrfToken=d.csrf; return d;
}
export async function apiPost(action,payload={}) {
 const h={'Content-Type':'application/json','Accept':'application/json'}; if(csrfToken)h['X-CSRF-Token']=csrfToken;
 const r=await fetch('api/?action='+encodeURIComponent(action),{method:'POST',credentials:'same-origin',headers:h,body:JSON.stringify(payload)});
 const d=await r.json().catch(()=>({error:'Unexpected server response.'})); if(!r.ok)throw new Error(d.error||'Request failed.'); if(d.csrf)csrfToken=d.csrf; return d;
}
export function showMessage(el,msg,kind=''){if(!el)return;el.textContent=msg;el.className='form-message'+(kind?' '+kind:'');}
