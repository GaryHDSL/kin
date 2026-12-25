const form=document.getElementById('registerForm');
const message=document.getElementById('message');
const googleRegister=document.getElementById('googleRegister');
const agencyInput=form.querySelector('input[name="agency_name"]');
function syncAccountType(){
  const role=form.querySelector('input[name="role"]:checked')?.value||'client';
  if(agencyInput) agencyInput.required=role==='agent';
  googleRegister.href='/api/auth/google?from='+(role==='agent'?'register-agent':'register');
  googleRegister.textContent=role==='client'?'Continue with Google (Client account)':'Apply with Google (Property Agent; approval required)';
}
form.querySelectorAll('input[name="role"]').forEach(input=>input.addEventListener('change',syncAccountType));
syncAccountType();
const pendingRole=new URLSearchParams(location.search).get('pending');
if(pendingRole){form.hidden=true;message.textContent='Your Google '+pendingRole+' account was created. An administrator must approve it before you can use KIN services.';message.className='form-message success';}
form.addEventListener('submit',async event=>{
  event.preventDefault();
  const data=Object.fromEntries(new FormData(form));
  if(String(data.password||'').length<10){message.textContent='Use a password with at least 10 characters.';message.className='form-message error';return;}
  message.textContent='Creating your account…';message.className='form-message';
  try{
    const response=await fetch('/api/auth/register',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)});
    const result=await response.json().catch(()=>({error:'The server returned an invalid response.'}));
    if(!response.ok)throw new Error(result.error||'Registration failed. Please try again.');
    if(result.status==='pending'){
      form.hidden=true;
      message.textContent='Your Property Agent application has been submitted. An administrator must approve your account before Agent dashboard access is enabled.';
      message.className='form-message success';
      return;
    }
    const destination=result.user?.role==='admin'?'admin.html':result.user?.role==='agent'?'agent-dashboard.html':'client-dashboard.html';
    window.location.replace(destination);
  }catch(error){message.textContent=error.message;message.className='form-message error';}
});
const googleErrors={google_unavailable:'Google sign-in is not available yet.',google_cancelled:'Google sign-in was cancelled.',google_failed:'Google sign-in failed. Please try again.',google_unverified:'Your Google email is not verified.',account_inactive:'This account is not active.'};
const googleError=googleErrors[new URLSearchParams(location.search).get('error')];
if(googleError){message.textContent=googleError;message.className='form-message error';}
