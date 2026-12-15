import {apiPost,showMessage} from './api.js';
const form=document.getElementById('loginForm'),message=document.getElementById('message');
form.addEventListener('submit',async e=>{e.preventDefault();const d=new FormData(form);showMessage(message,'Signing in…');try{const result=await apiPost('login',{email:d.get('email'),password:d.get('password')});location.href=result.role==='agent'?'agent-dashboard.html':'client-dashboard.html';}catch(err){showMessage(message,err.message,'error');}});
