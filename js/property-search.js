const menu=document.querySelector('.mobile-menu'),nav=document.querySelector('.nav-links');
menu?.addEventListener('click',()=>{const open=nav.classList.toggle('open');menu.setAttribute('aria-expanded',String(open));menu.setAttribute('aria-label',open?'Close menu':'Open menu');});
nav?.querySelectorAll('a').forEach(a=>a.addEventListener('click',()=>nav.classList.remove('open')));
let listingType='sale',cards=[...document.querySelectorAll('.property-card')];
const form=document.getElementById('propertySearch'),grid=document.getElementById('propertyGrid'),empty=document.getElementById('emptyState'),count=document.getElementById('resultCount');
const money=v=>new Intl.NumberFormat('en-ZA',{style:'currency',currency:'ZAR',maximumFractionDigits:0}).format(Number(v||0));
const safe=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function createPropertyCard(p){
 const location=[p.suburb,p.city].filter(Boolean).join(', ')||p.address||'Location on request',type=String(p.property_type||'Property').replace(/\b\w/g,c=>c.toUpperCase()),photo=p.image_urls?.[0],card=document.createElement('article');
 card.className='property-card';card.dataset.listing=p.listing_type;card.dataset.type=type;card.dataset.price=p.price||0;card.dataset.location=location;card.dataset.bedrooms=p.bedrooms||0;card.dataset.garden=(p.features||[]).some(x=>String(x).toLowerCase().includes('garden'))?'yes':'no';
 card.innerHTML='<div class="property-photo">'+(photo?'<img src="'+safe(photo)+'" alt="'+safe(p.title)+'" loading="lazy">':'')+'<span class="listing-label">CORE WEBBER LISTING</span><button class="save-property" type="button" aria-label="Sign in to save property">♡</button></div><div class="property-info"><div class="price">'+safe(money(p.price))+(p.listing_type==='rent'?' <small>/ month</small>':'')+'</div><h3>'+safe(p.title)+'</h3><p class="address">'+safe(location)+'</p><div class="features"><span>🛏 '+safe(p.bedrooms??'—')+' beds</span><span>🛁 '+safe(p.bathrooms??'—')+' baths</span><span>⌂ '+safe(type)+'</span></div><a href="client-login.html" class="card-link">ENQUIRE ABOUT THIS PROPERTY ↗</a></div>';
 return card;
}
async function loadPublishedProperties(){
 try{const r=await fetch('api/?action=properties',{headers:{Accept:'application/json'}});if(!r.ok)throw new Error('Listings unavailable');const d=await r.json();if(Array.isArray(d.properties)){cards.forEach(c=>c.remove());cards=d.properties.map(createPropertyCard);cards.forEach(c=>grid.appendChild(c));const note=document.querySelector('.demo-note');if(note)note.hidden=true;filterProperties();}}
 catch(e){if(count)count.textContent='Property listings are temporarily unavailable';}
}
document.querySelectorAll('.search-tab').forEach(tab=>tab.addEventListener('click',()=>{listingType=tab.dataset.listing;document.querySelectorAll('.search-tab').forEach(t=>{const a=t===tab;t.classList.toggle('active',a);t.setAttribute('aria-selected',String(a));});filterProperties();}));
function filterProperties(){
 if(!form||!grid||!empty||!count)return;
 const location=document.getElementById('locationFilter').value.trim().toLowerCase(),type=document.getElementById('typeFilter').value,min=Number(document.getElementById('minPrice').value||0),max=Number(document.getElementById('maxPrice').value||Infinity),beds=document.getElementById('bedroomFilter').checked,garden=document.getElementById('gardenFilter').checked;
 let visible=cards.filter(c=>{const price=Number(c.dataset.price);return c.dataset.listing===listingType&&(!location||c.dataset.location.toLowerCase().includes(location))&&(!type||c.dataset.type.toLowerCase()===type.toLowerCase())&&price>=min&&price<=max&&(!beds||Number(c.dataset.bedrooms)>=3)&&(!garden||c.dataset.garden==='yes');});
 const sort=document.getElementById('sortListings').value;if(sort==='price-low')visible.sort((a,b)=>Number(a.dataset.price)-Number(b.dataset.price));if(sort==='price-high')visible.sort((a,b)=>Number(b.dataset.price)-Number(a.dataset.price));
 cards.forEach(c=>c.hidden=!visible.includes(c));visible.forEach(c=>grid.appendChild(c));empty.hidden=visible.length!==0;count.textContent=visible.length?visible.length+' properties found':'No matching properties';
}
form?.addEventListener('submit',e=>{e.preventDefault();filterProperties();document.getElementById('listings')?.scrollIntoView({behavior:'smooth'});});
['locationFilter','typeFilter','minPrice','maxPrice','bedroomFilter','gardenFilter','sortListings'].forEach(id=>document.getElementById(id)?.addEventListener(id==='locationFilter'?'input':'change',filterProperties));
document.getElementById('clearFilters')?.addEventListener('click',e=>{e.preventDefault();form?.reset();document.getElementById('sortListings').value='featured';listingType='sale';document.querySelectorAll('.search-tab').forEach(t=>{const a=t.dataset.listing==='sale';t.classList.toggle('active',a);t.setAttribute('aria-selected',String(a));});filterProperties();});
grid?.addEventListener('click',e=>{if(e.target.closest('.save-property'))location.href='client-login.html';});
filterProperties();loadPublishedProperties();
