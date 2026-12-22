const form=document.getElementById('adminLoginForm');
const message=document.getElementById('adminLoginMessage');
const errors={
  google_unavailable:'Google sign-in is not configured yet.',
  google_cancelled:'Google sign-in was cancelled.',
  google_failed:'Google sign-in failed. Please try again.',
  google_unverified:'Your Google email is not verified.',
  account_inactive:'This administrator account is inactive.',
  admin_required:'This Google account is not assigned to an active administrator account.'
};
const error=errors[new URLSearchParams(location.search).get('error')];
if(error){message.textContent=error;message.className='form-message error';}

form.addEventListener('submit',async event=>{
  event.preventDefault();
  message.textContent='Signing in…';
  message.className='form-message';
  try{
    const response=await fetch('/api/auth/login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(Object.fromEntries(new FormData(form)))});
    const result=await response.json().catch(()=>({error:'The server returned an invalid response.'}));
    if(!response.ok)throw new Error(result.error||'Sign-in failed. Please try again.');
    if(result.user?.role!=='admin'){
      await fetch('/api/auth/logout',{method:'POST'});
      throw new Error('This account is not assigned administrator access.');
    }
    location.replace('/admin.html');
  }catch(error){message.textContent=error.message;message.className='form-message error';}
});
