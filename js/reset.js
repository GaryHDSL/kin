import {apiPost,showMessage} from './api.js';
const form=document.getElementById('resetForm'),message=document.getElementById('message');
form.addEventListener('submit',async e=>{e.preventDefault();showMessage(message,'Requesting a password reset…');try{const result=await apiPost('reset-request',{email:new FormData(form).get('email')});showMessage(message,result.message,'success');form.reset();}catch(err){showMessage(message,err.message,'error');}});
