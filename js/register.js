import { api, showMessage } from "./kin-api.js";
const form=document.getElementById("registerForm"), message=document.getElementById("message");
form?.addEventListener("submit",async event=>{
 event.preventDefault(); const data=new FormData(form), password=String(data.get("password")||"");
 if(password.length<10){showMessage(message,"Use a password with at least 10 characters.","error");return;}
 showMessage(message,"Creating your account…");
 try { await api("register",{method:"POST",body:{full_name:data.get("full_name"),phone:data.get("phone"),email:data.get("email"),password}}); showMessage(message,"Your account is ready. You can now sign in.","success"); form.reset(); }
 catch(error){showMessage(message,error.message,"error");}
});