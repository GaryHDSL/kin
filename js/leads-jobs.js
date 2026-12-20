const notice=document.getElementById('setupNotice');
if(notice) notice.textContent='The Jobs & Leads workspace is temporarily unavailable while KIN moves to its own application API.';
document.querySelectorAll('form').forEach(form=>{form.addEventListener('submit',event=>{event.preventDefault();if(notice)notice.textContent='Job and lead submissions are not available yet. Please contact Core Webber.';});});
document.getElementById('signOutBtn')?.addEventListener('click',async()=>{try{await fetch('/api/auth/logout',{method:'POST'});}finally{location.href='client-login.html';}});
