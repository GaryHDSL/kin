async function readApiResponse(response){
 const text=await response.text();
 let data;
 try{data=JSON.parse(text);}catch{
  const detail=text.replace(/<script[\\s\\S]*?<\\/script>/gi," ").replace(/<style[\\s\\S]*?<\\/style>/gi," ").replace(/<[^>]+>/g," ").replace(/\\s+/g," ").trim().slice(0,180);
  throw new Error("KIN received a webpage instead of an API response (HTTP "+response.status+"). Please refresh the page and try again."+(detail?" Server response: "+detail:""));
 }
 if(!response.ok)throw new Error(data.error||data.message||("Request failed (HTTP "+response.status+")."));
 return data;
}
const form=document.getElementById("resetForm"),message=document.getElementById("message");
form?.addEventListener("submit",async e=>{
 e.preventDefault();message.textContent="Requesting reset link…";message.className="form-message";
 try{
  const r=await fetch("/api/auth/password-reset-request",{method:"POST",headers:{"content-type":"application/json","accept":"application/json"},credentials:"same-origin",cache:"no-store",body:JSON.stringify({email:new FormData(form).get("email")})});
  const data=await readApiResponse(r);
  message.textContent=data.message||"If an account exists for that email, a reset link will be sent.";message.className="form-message success";form.reset();
 }catch(err){message.textContent=err.message;message.className="form-message error";}
});
