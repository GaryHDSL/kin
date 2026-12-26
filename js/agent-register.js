const form=document.getElementById('agentRegisterForm');
const message=document.getElementById('message');
if(new URLSearchParams(location.search).get('pending')==='agent'){
  form.hidden=true;
  message.textContent='Your Google agent account was created. An administrator must approve it before you can use KIN services.';
  message.className='form-message success';
}

form.addEventListener('submit',async event=>{
  event.preventDefault();
  const data=Object.fromEntries(new FormData(form));
  data.role='agent';
  if(String(data.password||'').length<10){
    message.textContent='Use a password with at least 10 characters.';
    message.className='form-message error';
    return;
  }
  message.textContent='Submitting your agent registration…';
  message.className='form-message';
  try{
    const response=await fetch('/api/auth/register',{
      method:'POST',
      headers:{'content-type':'application/json'},
      body:JSON.stringify(data)
    });
    const result=await response.json().catch(()=>({error:'Invalid server response.'}));
    if(!response.ok||!result.ok)throw new Error(result.error||'Agent registration failed.');
    form.hidden=true;
    message.textContent='Your agent application has been submitted successfully. Your account is pending administrator approval. You can sign in after your application is approved.';
    message.className='form-message success';
  }catch(error){
    message.textContent=error.message;
    message.className='form-message error';
  }
});
