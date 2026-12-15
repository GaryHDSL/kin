const form=document.getElementById("updatePasswordForm"),message=document.getElementById("message");
const token=new URLSearchParams(location.search).get("token");
if(!token){message.textContent="This reset link is missing or invalid. Request a new one.";message.className="form-message error";form?.querySelector("button")?.setAttribute("disabled","disabled");}
form?.addEventListener("submit",async e=>{
 e.preventDefault();if(!token)return;const password=new FormData(form).get("password");
 message.textContent="Updating your password…";message.className="form-message";
 try{
  const r=await fetch("/api/auth/password-reset-confirm",{method:"POST",headers:{"content-type":"application/json","accept":"application/json"},credentials:"same-origin",body:JSON.stringify({token,password})});
  const data=await r.json();if(!r.ok)throw new Error(data.error||"Could not update password.");
  message.textContent=data.message+" Redirecting to login…";message.className="form-message success";form.reset();setTimeout(()=>location.href="client-login.html",1800);
 }catch(err){message.textContent=err.message;message.className="form-message error";}
});
