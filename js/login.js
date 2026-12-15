import {apiRequest,showMessage} from "./kin-api.js";
const form=document.getElementById("loginForm"), message=document.getElementById("message");
form?.addEventListener("submit",async e=>{
 e.preventDefault();const d=new FormData(form);showMessage(message,"Signing in…");
 try{const result=await apiRequest("/api/auth/login",{method:"POST",body:JSON.stringify({email:d.get("email"),password:d.get("password")})});
 location.href=result.user.role==="agent"?"agent-dashboard.html":"client-dashboard.html";
 }catch(error){showMessage(message,error.message,"error");}
});