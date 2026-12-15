import { apiRequest, currentUser, showMessage } from "./kin-api.js";
const form=document.getElementById("listingForm"),message=document.getElementById("listingMessage"),list=document.getElementById("agentListings");
const esc=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
let currentUserData=null;
async function loadListings(){
 const result=await apiRequest("/api/agent/properties"),rows=result.properties||[];
 document.getElementById("totalCount").textContent=rows.length;
 document.getElementById("reviewCount").textContent=rows.filter(x=>x.status==="pending_review").length;
 document.getElementById("publishedCount").textContent=rows.filter(x=>x.status==="published").length;
 list.innerHTML=rows.length?rows.map(x=>'<article class="record-item"><strong>'+esc(x.title)+'</strong><small>'+esc(x.suburb)+', '+esc(x.city)+' · '+esc(x.listing_type==="rent"?"To rent":"For sale")+' · '+esc(x.currency||"ZAR")+' '+Number(x.price||0).toLocaleString("en-ZA")+'</small><span class="status-tag">'+esc(String(x.status).replaceAll("_"," "))+'</span></article>').join(""):'<p class="muted">You have not posted any properties yet. Use the form to submit your first listing.</p>';
}
async function init(){
 try{currentUserData=await currentUser();if(!currentUserData){location.replace("client-login.html");return;}
  document.getElementById("accountEmail").textContent=currentUserData.email||"";
  if(currentUserData.role!=="agent"){document.querySelector(".agent-grid").hidden=true;list.innerHTML='<p class="muted">Your agent application is awaiting approval. Agent listing access will become available once Core Webber approves your application.</p>';document.getElementById("welcome").textContent="Agent access pending";return;}
  document.getElementById("welcome").textContent="Welcome, "+(currentUserData.full_name||"Agent");await loadListings();
 }catch(error){showMessage(message,error.message,"error");}
}
form?.addEventListener("submit",async event=>{
 event.preventDefault();if(!currentUserData||currentUserData.role!=="agent")return;
 const d=new FormData(form),urls=String(d.get("image_urls")||"").split(/\n|,/).map(x=>x.trim()).filter(Boolean);
 if(urls.some(url=>{try{return !["http:","https:"].includes(new URL(url).protocol)}catch{return true}})){showMessage(message,"Please enter valid http or https image URLs only.","error");return;}
 const payload={title:d.get("title"),description:d.get("description"),listing_type:d.get("listing_type"),property_type:d.get("property_type"),price:Number(d.get("price")),address:d.get("address"),suburb:d.get("suburb"),city:d.get("city"),bedrooms:d.get("bedrooms")===""?null:Number(d.get("bedrooms")),bathrooms:d.get("bathrooms")===""?null:Number(d.get("bathrooms")),image_urls:urls,features:String(d.get("features")||"").split(",").map(x=>x.trim()).filter(Boolean)};
 showMessage(message,"Submitting your property for review…");
 try{await apiRequest("/api/agent/properties",{method:"POST",body:JSON.stringify(payload)});showMessage(message,"Listing submitted. It will appear publicly after Core Webber approves it.","success");form.reset();await loadListings();}
 catch(error){showMessage(message,error.message,"error");}
});
document.getElementById("signOutBtn")?.addEventListener("click",async()=>{try{await apiRequest("/api/auth/logout",{method:"POST"});}finally{location.href="client-login.html";}});
init();
