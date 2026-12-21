const form=document.getElementById('agentRegisterForm');
const message=document.getElementById('message');

form.addEventListener('submit',async event=>{
  event.preventDefault();
  const data=Object.fromEntries(new FormData(form));
  if(String(data.password||'').length<10){
    message.textContent='Use a password with at least 10 characters.';
    message.className='form-message error';
    return;
  }
  message.textContent='Creating your account and submitting your application…';
  message.className='form-message';
  try{
    const registration=await fetch('/api/auth/register',{
      method:'POST',
      headers:{'content-type':'application/json'},
      body:JSON.stringify(data)
    });
    const registered=await registration.json().catch(()=>({error:'Invalid server response.'}));
    if(!registration.ok)throw new Error(registered.error||'Account registration failed.');
    const application=await fetch('/api/agent-applications',{
      method:'POST',
      headers:{'content-type':'application/json'},
      body:JSON.stringify({agency_name:data.agency_name})
    });
    const applied=await application.json().catch(()=>({error:'Invalid server response.'}));
    if(!application.ok)throw new Error(applied.error||'Your agent application could not be submitted.');
    message.textContent='Your account is ready. Your agent application has been submitted for review. You can sign in while approval is pending.';
    message.className='form-message success';
    form.reset();
    window.setTimeout(()=>{window.location.href='client-dashboard.html';},1600);
  }catch(error){
    message.textContent=error.message;
    message.className='form-message error';
  }
});
