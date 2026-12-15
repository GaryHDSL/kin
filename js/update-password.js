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
const form=document.getElementById("updatePasswordForm"),message=document.getElementById("message");
const token=new URLSearchParams(location.search).get("token");
if(!token){message.textContent="This reset link is missing or invalid. Request a new one.";message.className="form-message error";form?.querySelector("button")?.setAttribute("disabled","disabled");}
form?.addEventListener("submit",async e=>{
 e.preventDefault();if(!token)return;const password=new FormData(form).get("password");
 message.textContent="Updating your password…";message.className="form-message";
 try{
  const r=await fetch("/api/auth/password-reset-confirm",{method:"POST",headers:{"content-type":"application/json","accept":"application/json"},credentials:"same-origin",cache:"no-store",body:JSON.stringify({token,password})});
  const data=await readApiResponse(r);
  message.textContent=(data.message||"Your password has been updated.")+" Redirecting to login…";message.className="form-message success";form.reset();setTimeout(()=>location.href="client-login.html",1800);
 }catch(err){message.textContent=err.message;message.className="form-message error";}
});
