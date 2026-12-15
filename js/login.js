import { api, showMessage } from "./kin-api.js";
const form=document.getElementById("loginForm"), message=document.getElementById("message");
form?.addEventListener("submit",async event=>{
 event.preventDefault(); const data=new FormData(form); showMessage(message,"Signing in…");
 try { const result=await api("login",{method:"POST",body:{email:data.get("email"),password:data.get("password")}}); location.href=result.user?.role==="agent"?"agent-dashboard.html":"client-dashboard.html"; }
 catch(error){showMessage(message,error.message,"error");}
});