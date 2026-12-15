const form=document.getElementById("resetForm"),message=document.getElementById("message");
form?.addEventListener("submit",async e=>{
 e.preventDefault();message.textContent="Requesting reset link…";message.className="form-message";
 try{
  const r=await fetch("/api/auth/password-reset-request",{method:"POST",headers:{"content-type":"application/json","accept":"application/json"},credentials:"same-origin",body:JSON.stringify({email:new FormData(form).get("email")})});
  const data=await r.json();if(!r.ok)throw new Error(data.error||"Could not request a reset link.");
  message.textContent=data.message;message.className="form-message success";form.reset();
 }catch(err){message.textContent=err.message;message.className="form-message error";}
});
