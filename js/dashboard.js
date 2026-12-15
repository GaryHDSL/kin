import { api, showMessage, escapeHtml as esc } from "./kin-api.js";
const requestForm=document.getElementById("requestForm"), requestMessage=document.getElementById("requestMessage");
let currentUser=null;
async function loadRecords(){
 const {enquiries=[]}=await api("enquiries");
 document.getElementById("statEnquiries").textContent=enquiries.length;
 const list=document.getElementById("enquiryList");
 list.innerHTML=enquiries.length?enquiries.map(item=>'<div class="record-item"><strong>'+esc(item.service_type)+'</strong><small>'+esc(item.property_location||"Location not supplied")+' · '+new Date(item.created_at).toLocaleDateString()+'</small><span class="status-tag">'+esc(item.status)+'</span></div>').join(""):'<p class="muted">No enquiries yet. Submit your first project request.</p>';
 document.getElementById("statQuotes").textContent="—"; document.getElementById("statProjects").textContent="—"; document.getElementById("statTestimonials").textContent="—";
 document.getElementById("projectList").textContent="Quotations and project records will appear here when those D1 workflows are enabled.";
}
try{
 const {user}=await api("me");
 if(!user) location.replace("client-login.html");
 else{currentUser=user;document.getElementById("accountEmail").textContent=user.email;document.getElementById("welcome").textContent="Welcome, "+(user.full_name||"Client");await loadRecords();}
}catch(error){showMessage(requestMessage,error.message,"error");}
requestForm?.addEventListener("submit",async event=>{
 event.preventDefault();if(!currentUser)return;
 const d=new FormData(requestForm), intents=d.getAll("request_type"), services=d.getAll("extra_services");
 if(!intents.length){showMessage(requestMessage,"Please select what you would like to do.","error");return;}
 const serviceType=[...intents,...services].join(" • ");
 const details=[d.get("description")||"",d.get("property_type")?"Property type: "+d.get("property_type"):"",d.get("budget")?"Estimated budget: "+d.get("budget"):"",services.length?"Additional services: "+services.join(", "):""].filter(Boolean).join("\n");
 showMessage(requestMessage,"Submitting your request…");
 try{await api("enquiries",{method:"POST",body:{service_type:serviceType,property_location:d.get("property_location"),description:details||"Client submitted a property or service request."}});showMessage(requestMessage,"Your request has been submitted.","success");requestForm.reset();await loadRecords();}
 catch(error){showMessage(requestMessage,error.message,"error");}
});
document.getElementById("signOutBtn")?.addEventListener("click",async()=>{try{const {csrf}=await api("me");await api("logout",{method:"POST",body:{csrf}});}finally{location.href="client-login.html";}});
const testimonialForm=document.getElementById("testimonialForm"),testimonialMessage=document.getElementById("testimonialMessage");
testimonialForm?.addEventListener("submit",event=>{event.preventDefault();showMessage(testimonialMessage,"Testimonial submission is not connected to D1 yet. Please contact Core Webber for now.","error");});
