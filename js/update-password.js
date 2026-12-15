import {apiPost,showMessage} from './api.js';
const form=document.getElementById('updatePasswordForm'),message=document.getElementById('message');
const token=new URLSearchParams(location.search).get('token')||'';
if(!token)showMessage(message,'Open the secure password reset link sent to your email.','error');
form.addEventListener('submit',async e=>{e.preventDefault();const password=new FormData(form).get('password');if(String(password).length<10){showMessage(message,'Use at least 10 characters.','error');return;}try{const result=await apiPost('reset-complete',{token,password});showMessage(message,result.message,'success');setTimeout(()=>location.href='client-login.html',1200);}catch(err){showMessage(message,err.message,'error');}});
