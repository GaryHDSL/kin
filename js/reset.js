const form=document.getElementById('resetForm');
const message=document.getElementById('message');
form.addEventListener('submit',async event=>{
  event.preventDefault();
  const button=form.querySelector('button[type="submit"]');
  button.disabled=true;
  message.textContent='Sending reset link…';
  message.className='form-message';
  try {
    const response=await fetch('/api/auth/password-reset/request',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({email:form.elements.email.value.trim()})});
    const data=await response.json().catch(()=>({}));
    if(!response.ok) throw new Error(data.error||'Unable to request a reset link. Please try again.');
    message.textContent=data.message||'If an active account exists for that email, a reset link will be sent.';
    message.className='form-message success';
    form.reset();
  } catch(error) {
    message.textContent=error.message||'Unable to request a reset link. Please try again.';
    message.className='form-message error';
  } finally { button.disabled=false; }
});
