import { apiRequest, currentUser, showMessage } from "./kin-api.js";
const requestForm=document.getElementById("requestForm"),requestMessage=document.getElementById("requestMessage");
const testimonialForm=document.getElementById("testimonialForm"),testimonialMessage=document.getElementById("testimonialMessage");
const esc=value=>String(value??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
let user=null;
async function init(){
 try{user=await currentUser();if(!user){location.replace("client-login.html");return;}
  document.getElementById("accountEmail").textContent=user.email||"";
  document.getElementById("welcome").textContent="Welcome, "+(user.full_name||"Client");
  await loadRecords();
 }catch(error){showMessage(requestMessage,error.message,"error");}
}
async function loadRecords(){
 const data=await apiRequest("/api/client/records");
 const enquiries=data.enquiries||[],quotes=data.quotations||[],projects=data.projects||[];
 document.getElementById("statEnquiries").textContent=enquiries.length;
 document.getElementById("statQuotes").textContent=quotes.length;
 document.getElementById("statProjects").textContent=projects.length;
 document.getElementById("statTestimonials").textContent=data.testimonial_count??0;
 const enquiryList=document.getElementById("enquiryList");
 enquiryList.innerHTML=enquiries.length?enquiries.map(item=>'<div class="record-item"><strong>'+esc(item.service_type)+'</strong><small>'+esc(item.property_location||"Location not supplied")+' · '+new Date(item.created_at).toLocaleDateString()+'</small><span class="status-tag">'+esc(item.status)+'</span></div>').join(""):'<p class="muted">No enquiries yet. Submit your first project request using the form.</p>';
 const rows=[...quotes.map(q=>'<div class="record-item"><strong>Quotation '+esc(q.reference||"")+'</strong><small>'+esc(q.currency||"ZAR")+' '+esc(q.total_amount??"To be confirmed")+'</small><span class="status-tag">'+esc(q.status)+'</span></div>'),...projects.map(p=>'<div class="record-item"><strong>'+esc(p.title)+'</strong><small>'+new Date(p.created_at).toLocaleDateString()+'</small><span class="status-tag">'+esc(p.status)+'</span></div>')];
 document.getElementById("projectList").innerHTML=rows.length?rows.join(""):'<p class="muted">No quotations or active projects have been added yet.</p>';
}
requestForm?.addEventListener("submit",async event=>{
 event.preventDefault();const d=new FormData(requestForm),intents=d.getAll("request_type"),services=d.getAll("extra_services");
 if(!intents.length){showMessage(requestMessage,"Please select what you would like to do.","error");return;}
 const serviceType=[...intents,...services].join(" • "),details=[d.get("description")||"",d.get("property_type")?"Property type: "+d.get("property_type"):"",d.get("budget")?"Estimated budget: "+d.get("budget"):"",services.length?"Additional services: "+services.join(", "):""].filter(Boolean).join("\n");
 showMessage(requestMessage,"Submitting your request…");
 try{await apiRequest("/api/client/enquiries",{method:"POST",body:JSON.stringify({service_type:serviceType,property_location:d.get("property_location"),description:details||"Client submitted a property or service request."})});showMessage(requestMessage,"Your request has been submitted. Core Webber can now review it.","success");requestForm.reset();await loadRecords();}
 catch(error){showMessage(requestMessage,error.message,"error");}
});
testimonialForm?.addEventListener("submit",async event=>{
 event.preventDefault();const d=new FormData(testimonialForm),url=String(d.get("project_url")||"").trim();
 if(url){try{const parsed=new URL(url);if(!["http:","https:"].includes(parsed.protocol))throw new Error();}catch{showMessage(testimonialMessage,"Please enter a valid http or https URL.","error");return;}}
 showMessage(testimonialMessage,"Submitting your testimonial…");
 try{await apiRequest("/api/client/testimonials",{method:"POST",body:JSON.stringify({display_name:d.get("display_name"),project_title:d.get("project_title"),testimonial:d.get("testimonial"),project_url:url||null})});showMessage(testimonialMessage,"Thank you. Your testimonial has been submitted for review.","success");testimonialForm.reset();await loadRecords();}
 catch(error){showMessage(testimonialMessage,error.message,"error");}
});
document.getElementById("signOutBtn")?.addEventListener("click",async()=>{try{await apiRequest("/api/auth/logout",{method:"POST"});}finally{location.href="client-login.html";}});
init();
