import { api, showMessage } from "./kin-api.js";
const form=document.getElementById("agentRegisterForm"), message=document.getElementById("message");
form?.addEventListener("submit",async event=>{
 event.preventDefault(); const data=new FormData(form), password=String(data.get("password")||"");
 if(password.length<10){showMessage(message,"Use a password with at least 10 characters.","error");return;}
 showMessage(message,"Submitting your agent application…");
 try { await api("agent-register",{method:"POST",body:{full_name:data.get("full_name"),agency_name:data.get("agency_name"),phone:data.get("phone"),email:data.get("email"),password}}); showMessage(message,"Your application has been received. Core Webber must approve your agent access before you can publish listings.","success"); form.reset(); }
 catch(error){showMessage(message,error.message,"error");}
});