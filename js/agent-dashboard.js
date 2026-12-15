import { api, showMessage, escapeHtml as esc } from "./kin-api.js";
const form=document.getElementById("listingForm"), message=document.getElementById("listingMessage"), list=document.getElementById("agentListings");
let currentUser=null;
async function loadListings(){
 const {listings=[]}=await api("agent-listings");
 document.getElementById("totalCount").textContent=listings.length;
 document.getElementById("reviewCount").textContent=listings.filter(x=>x.status==="pending_review").length;
 document.getElementById("publishedCount").textContent=listings.filter(x=>x.status==="published").length;
 list.innerHTML=listings.length?listings.map(x=>'<article class="record-item"><strong>'+esc(x.title)+'</strong><small>'+esc(x.suburb)+', '+esc(x.city)+' · '+esc(x.listing_type==="rent"?"To rent":"For sale")+' · '+esc(x.currency||"ZAR")+' '+Number(x.price||0).toLocaleString("en-ZA")+'</small><span class="status-tag">'+esc(x.status.replaceAll("_"," "))+'</span></article>').join(""):'<p class="muted">You have not posted any properties yet.</p>';
}
try {
 const {user}=await api("me");
 if(!user) location.replace("client-login.html");
 else { currentUser=user; document.getElementById("accountEmail").textContent=user.email; document.getElementById("welcome").textContent=user.role==="agent"?"Welcome, "+(user.full_name||"Agent"):"Agent access pending";
  if(user.role!=="agent"){document.querySelector(".agent-grid").hidden=true;list.innerHTML='<p class="muted">Your agent application is awaiting approval. You can sign in as a client while Core Webber reviews your application.</p>';} else await loadListings();
 }
} catch(error){list.textContent=error.message;showMessage(message,error.message,"error");}
form?.addEventListener("submit",async event=>{
 event.preventDefault(); if(currentUser?.role!=="agent")return;
 const d=new FormData(form), urls=String(d.get("image_urls")||"").split(/\n|,/).map(x=>x.trim()).filter(Boolean);
 if(urls.some(url=>{try{return !["http:","https:"].includes(new URL(url).protocol)}catch{return true}})){showMessage(message,"Please enter valid http or https image URLs only.","error");return;}
 const payload={title:d.get("title"),description:d.get("description"),listing_type:d.get("listing_type"),property_type:d.get("property_type"),price:Number(d.get("price")),address:d.get("address"),suburb:d.get("suburb"),city:d.get("city"),bedrooms:d.get("bedrooms")===""?null:Number(d.get("bedrooms")),bathrooms:d.get("bathrooms")===""?null:Number(d.get("bathrooms")),image_urls:urls,features:String(d.get("features")||"").split(",").map(x=>x.trim()).filter(Boolean)};
 showMessage(message,"Submitting your property for review…");
 try{await api("agent-listings",{method:"POST",body:payload});showMessage(message,"Listing submitted for review.","success");form.reset();await loadListings();}
 catch(error){showMessage(message,error.message,"error");}
});
document.getElementById("signOutBtn")?.addEventListener("click",async()=>{try{const {csrf}=await api("me");await api("logout",{method:"POST",body:{csrf}});}finally{location.href="client-login.html";}});
