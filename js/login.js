const form=document.getElementById("loginForm"),message=document.getElementById("message");
form?.addEventListener("submit",async e=>{
 e.preventDefault();message.textContent="Signing in…";message.className="form-message";
 const data=Object.fromEntries(new FormData(form));
 try{
  const r=await fetch("/api/auth/login",{method:"POST",headers:{"content-type":"application/json","accept":"application/json"},credentials:"same-origin",cache:"no-store",body:JSON.stringify(data)});
  const type=r.headers.get("content-type")||"";
  if(!type.includes("application/json")){const body=(await r.text()).slice(0,160);throw new Error("KIN login service returned a web page instead of data (HTTP "+r.status+"). Please refresh and try again. "+body.replace(/<[^>]*>/g," ").trim());}
  const result=await r.json();
  if(!r.ok)throw new Error(result.error||"Sign-in failed.");
  message.textContent="Signed in. Opening your account…";message.className="form-message success";location.href=result.redirect;
 }catch(err){message.textContent=err.message;message.className="form-message error";}
});
