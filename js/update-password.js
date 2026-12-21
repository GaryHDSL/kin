const form=document.getElementById('updatePasswordForm');
const message=document.getElementById('message');
const token=new URLSearchParams(window.location.search).get('token')||'';
if(!token) {
  message.textContent='This reset link is missing. Please request a new password reset link.';
  message.className='form-message error';
  form.querySelector('button[type="submit"]').disabled=true;
}
form.addEventListener('submit',async event=>{
  event.preventDefault();
  if(!token) return;
  const password=form.elements.password.value;
  const confirmation=form.elements.confirm_password.value;
  if(password!==confirmation) {
    message.textContent='The passwords do not match.';
    message.className='form-message error';
    return;
  }
  const button=form.querySelector('button[type="submit"]');
  button.disabled=true;
  message.textContent='Updating your password…';
  message.className='form-message';
  try {
    const response=await fetch('/api/auth/password-reset/confirm',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({token,password})});
    const data=await response.json().catch(()=>({}));
    if(!response.ok) throw new Error(data.error||'Unable to update your password.');
    message.textContent=data.message||'Your password has been updated. You can now sign in.';
    message.className='form-message success';
    form.reset();
    const link=document.createElement('a');
    link.href='/client-login.html';
    link.textContent='Sign in';
    message.append(' ',link);
    button.disabled=true;
  } catch(error) {
    message.textContent=error.message||'Unable to update your password.';
    message.className='form-message error';
    button.disabled=false;
  }
});
