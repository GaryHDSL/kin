const menu=document.querySelector('.mobile-menu'),nav=document.querySelector('.nav-links');
menu?.addEventListener('click',()=>{const open=nav.classList.toggle('open');menu.setAttribute('aria-expanded',String(open));menu.setAttribute('aria-label',open?'Close menu':'Open menu');});
nav?.querySelectorAll('a').forEach(link=>link.addEventListener('click',()=>nav.classList.remove('open')));
let listingType='sale',cards=[...document.querySelectorAll('.property-card')],listingsLoaded=false,loadError=false;
const form=document.getElementById('propertySearch'),grid=document.getElementById('propertyGrid'),empty=document.getElementById('emptyState'),count=document.getElementById('resultCount');
const safe=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function createCard(p){
  const location=[p.suburb,p.city].filter(Boolean).join(', ')||'Location on request';
  const type=String(p.property_type||'Property'),card=document.createElement('article');
  card.className='property-card';
  Object.assign(card.dataset,{listing:p.listing_type,type,price:p.price||0,location,bedrooms:p.bedrooms||0,garden:'no'});
  card.innerHTML='<div class="property-photo"><span class="listing-label">APPROVED LISTING</span></div><div class="property-info"><div class="price">R'+Number(p.price||0).toLocaleString('en-ZA')+(p.listing_type==='rent'?' <small>/ month</small>':'')+'</div><h3>'+safe(p.title)+'</h3><p class="address">'+safe(location)+'</p><div class="features"><span>🛏 '+safe(p.bedrooms??'—')+' beds</span><span>🛁 '+safe(p.bathrooms??'—')+' baths</span><span>⌂ '+safe(type)+'</span></div><a href="client-login.html" class="card-link">ENQUIRE ABOUT THIS PROPERTY ↗</a></div>';
  const photo=card.querySelector('.property-photo');
  if(p.image_url&&/^https:\/\//i.test(p.image_url))photo.style.backgroundImage='url("'+safe(p.image_url)+'")';
  return card;
}
async function loadPublishedProperties(){
  listingsLoaded=false;loadError=false;
  if(count)count.textContent='Loading approved listings…';
  try{
    const q=new URLSearchParams({type:listingType});
    const location=document.getElementById('locationFilter')?.value.trim();
    if(location)q.set('location',location);
    const response=await fetch('/api/properties?'+q,{cache:'no-store'});
    if(!response.ok)throw new Error('Listings unavailable');
    const data=await response.json();
    if(!Array.isArray(data.properties))throw new Error('The listings response was invalid.');
    // Never leave illustrative demo cards visible once the live API responds.
    cards.forEach(card=>card.remove());
    cards=data.properties.map(createCard);
    cards.forEach(card=>grid?.appendChild(card));
    const note=document.querySelector('.demo-note');
    if(note)note.hidden=true;
    listingsLoaded=true;
    filterProperties();
  }catch(error){
    console.warn('Could not load KIN listings:',error);
    cards.forEach(card=>card.remove());cards=[];
    listingsLoaded=true;loadError=true;
    const note=document.querySelector('.demo-note');
    if(note)note.hidden=true;
    filterProperties();
  }
}
function filterProperties(){
  if(!form||!grid||!empty||!count)return;
  if(!listingsLoaded){cards.forEach(card=>card.hidden=true);empty.hidden=true;count.textContent='Loading approved listings…';return;}
  const loc=document.getElementById('locationFilter').value.trim().toLowerCase();
  const type=document.getElementById('typeFilter').value;
  const min=Number(document.getElementById('minPrice').value||0);
  const max=Number(document.getElementById('maxPrice').value||Infinity);
  const beds=document.getElementById('bedroomFilter').checked,garden=document.getElementById('gardenFilter').checked;
  let visible=cards.filter(card=>card.dataset.listing===listingType&&(!loc||card.dataset.location.toLowerCase().includes(loc))&&(!type||card.dataset.type.toLowerCase()===type.toLowerCase())&&Number(card.dataset.price)>=min&&Number(card.dataset.price)<=max&&(!beds||Number(card.dataset.bedrooms)>=3)&&(!garden||card.dataset.garden==='yes'));
  const sort=document.getElementById('sortListings').value;
  if(sort==='price-low')visible.sort((a,b)=>Number(a.dataset.price)-Number(b.dataset.price));
  if(sort==='price-high')visible.sort((a,b)=>Number(b.dataset.price)-Number(a.dataset.price));
  cards.forEach(card=>card.hidden=!visible.includes(card));
  visible.forEach(card=>grid.appendChild(card));
  empty.hidden=visible.length>0;
  empty.textContent=loadError
    ?'Approved property listings are temporarily unavailable. Please try again later or contact our team.'
    :'No approved properties are currently available for this search. Please check again soon or send us an enquiry.';
  count.textContent=loadError?'Listings unavailable':visible.length+' approved properties found';
}
document.querySelectorAll('.search-tab').forEach(tab=>tab.addEventListener('click',()=>{
  listingType=tab.dataset.listing;
  document.querySelectorAll('.search-tab').forEach(item=>{const active=item===tab;item.classList.toggle('active',active);item.setAttribute('aria-selected',String(active));});
  loadPublishedProperties();
}));
form?.addEventListener('submit',event=>{event.preventDefault();loadPublishedProperties();document.getElementById('listings')?.scrollIntoView({behavior:'smooth'});});
['locationFilter','typeFilter','minPrice','maxPrice','bedroomFilter','gardenFilter','sortListings'].forEach(id=>document.getElementById(id)?.addEventListener(id==='locationFilter'?'input':'change',filterProperties));
document.getElementById('clearFilters')?.addEventListener('click',event=>{
  event.preventDefault();form?.reset();listingType='sale';
  document.querySelectorAll('.search-tab').forEach(tab=>{const active=tab.dataset.listing==='sale';tab.classList.toggle('active',active);tab.setAttribute('aria-selected',String(active));});
  loadPublishedProperties();
});
grid?.addEventListener('click',event=>{if(event.target.closest('.save-property'))location.href='client-login.html';});
cards.forEach(card=>card.hidden=true);
filterProperties();
loadPublishedProperties();
