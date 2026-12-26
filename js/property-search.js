const menu=document.querySelector('.mobile-menu'),nav=document.querySelector('.nav-links');
menu?.addEventListener('click',()=>{const open=nav.classList.toggle('open');menu.setAttribute('aria-expanded',String(open));menu.setAttribute('aria-label',open?'Close menu':'Open menu');});
nav?.querySelectorAll('a').forEach(link=>link.addEventListener('click',()=>{nav.classList.remove('open');menu?.setAttribute('aria-expanded','false');}));
let listingType='sale',cards=[],listingsLoaded=false,loadError=false,requestNumber=0,locationTimer;
const form=document.getElementById('propertySearch'),grid=document.getElementById('propertyGrid'),empty=document.getElementById('emptyState'),count=document.getElementById('resultCount');
const safe=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const normalise=v=>String(v??'').toLowerCase().replace(/[_-]+/g,' ').replace(/\s+/g,' ').trim();
const validPhoto=value=>{try{const u=new URL(value,location.origin);return u.protocol==='https:'||u.origin===location.origin?u.href:'';}catch{return '';}};
function createCard(p){
  const place=[p.suburb,p.city].filter(Boolean).join(', ')||'Location on request';
  const type=String(p.property_type||'Property').replace(/[_-]+/g,' ').replace(/\b\w/g,c=>c.toUpperCase());
  const price=Number(p.price||0),features=String(p.features||'');
  const imageList=String(p.image_urls||'').split(/\r?\n/).map(validPhoto).filter(Boolean);
  const photo=validPhoto(p.image_url)||imageList[0]||'';
  const card=document.createElement('article');card.className='property-card';
  Object.assign(card.dataset,{listing:p.listing_type||'',type:p.property_type||'',price:String(price),location:place,bedrooms:String(p.bedrooms??0),garden:/\bgarden\b|\blawn\b|\byard\b/i.test(features)?'yes':'no'});
  card.innerHTML='<div class="property-photo">'+(photo?'<img class="card-video" src="'+safe(photo)+'" alt="'+safe(p.title||'Property photo')+'" loading="lazy" decoding="async">':'')+'<span class="listing-label">APPROVED LISTING</span></div><div class="property-info"><div class="price">R'+price.toLocaleString('en-ZA')+(p.listing_type==='rent'?' <small>/ month</small>':'')+'</div><h3>'+safe(p.title||'Property')+'</h3><p class="address">'+safe(place)+'</p><div class="features"><span>🛏 '+safe(p.bedrooms??'—')+' beds</span><span>🛁 '+safe(p.bathrooms??'—')+' baths</span><span>⌂ '+safe(type)+'</span></div><a href="client-login.html" class="card-link">ENQUIRE ABOUT THIS PROPERTY ↗</a></div>';
  return card;
}
async function loadPublishedProperties(){
  const thisRequest=++requestNumber;listingsLoaded=false;loadError=false;
  if(count)count.textContent='Loading approved listings…';
  if(empty)empty.hidden=true;
  cards.forEach(card=>card.hidden=true);
  try{
    const q=new URLSearchParams({type:listingType});
    const locationQuery=document.getElementById('locationFilter')?.value.trim();
    if(locationQuery)q.set('location',locationQuery);
    const response=await fetch('/api/properties?'+q.toString(),{cache:'no-store',headers:{'Accept':'application/json'}});
    if(!response.ok)throw new Error('HTTP '+response.status);
    const data=await response.json();
    if(!Array.isArray(data.properties))throw new Error('Invalid listings response');
    if(thisRequest!==requestNumber)return;
    cards.forEach(card=>card.remove());
    cards=data.properties.map(createCard);
    cards.forEach(card=>grid?.appendChild(card));
    const note=document.querySelector('.demo-note');if(note)note.hidden=true;
    listingsLoaded=true;filterProperties();
  }catch(error){
    if(thisRequest!==requestNumber)return;
    console.warn('Could not load KIN listings:',error);
    cards.forEach(card=>card.remove());cards=[];listingsLoaded=true;loadError=true;
    const note=document.querySelector('.demo-note');if(note)note.hidden=true;
    filterProperties();
  }
}
function filterProperties(){
  if(!form||!grid||!empty||!count)return;
  if(!listingsLoaded){count.textContent='Loading approved listings…';empty.hidden=true;return;}
  const loc=normalise(document.getElementById('locationFilter')?.value);
  const type=normalise(document.getElementById('typeFilter')?.value);
  const min=Number(document.getElementById('minPrice')?.value||0);
  const max=Number(document.getElementById('maxPrice')?.value||Infinity);
  const beds=Boolean(document.getElementById('bedroomFilter')?.checked),garden=Boolean(document.getElementById('gardenFilter')?.checked);
  const visible=cards.filter(card=>{
    const cardLocation=normalise(card.dataset.location),cardType=normalise(card.dataset.type);
    return card.dataset.listing===listingType&&(!loc||cardLocation.includes(loc))&&(!type||cardType===type)&&Number(card.dataset.price)>=min&&Number(card.dataset.price)<=max&&(!beds||Number(card.dataset.bedrooms)>=3)&&(!garden||card.dataset.garden==='yes');
  });
  const sort=document.getElementById('sortListings')?.value;
  if(sort==='price-low')visible.sort((a,b)=>Number(a.dataset.price)-Number(b.dataset.price));
  if(sort==='price-high')visible.sort((a,b)=>Number(b.dataset.price)-Number(a.dataset.price));
  cards.forEach(card=>card.hidden=!visible.includes(card));
  visible.forEach(card=>grid.appendChild(card));
  empty.hidden=visible.length>0;
  empty.textContent=loadError
    ?'We could not load approved listings. Check your connection and try again.'
    :'No approved properties match these filters. Try a wider location, price range or property type.';
  count.textContent=loadError?'Listings temporarily unavailable':visible.length+' approved '+(visible.length===1?'property':'properties')+' found';
}
document.querySelectorAll('.search-tab').forEach(tab=>tab.addEventListener('click',()=>{
  listingType=tab.dataset.listing;
  document.querySelectorAll('.search-tab').forEach(item=>{const active=item===tab;item.classList.toggle('active',active);item.setAttribute('aria-selected',String(active));});
  loadPublishedProperties();
}));
form?.addEventListener('submit',event=>{event.preventDefault();loadPublishedProperties();document.getElementById('listings')?.scrollIntoView({behavior:'smooth'});});
['typeFilter','minPrice','maxPrice','bedroomFilter','gardenFilter','sortListings'].forEach(id=>document.getElementById(id)?.addEventListener('change',filterProperties));
document.getElementById('locationFilter')?.addEventListener('input',()=>{
  filterProperties();window.clearTimeout(locationTimer);
  locationTimer=window.setTimeout(()=>loadPublishedProperties(),450);
});
document.getElementById('clearFilters')?.addEventListener('click',event=>{
  event.preventDefault();form?.reset();listingType='sale';
  document.querySelectorAll('.search-tab').forEach(tab=>{const active=tab.dataset.listing==='sale';tab.classList.toggle('active',active);tab.setAttribute('aria-selected',String(active));});
  loadPublishedProperties();
});
grid?.addEventListener('click',event=>{if(event.target.closest('.save-property'))location.href='client-login.html';});
loadPublishedProperties();
