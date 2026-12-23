(() => {
  const id = new URLSearchParams(location.search).get('id');
  if (!id) return;
  const main = document.querySelector('main.inner-wrap');
  const layout = main?.querySelector('.inner-two');
  const notice = main?.querySelector('.notice');
  const form = main?.querySelector('form.inner-form');
  if (!main || !layout) return;
  const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const money = (value,currency) => { try { return new Intl.NumberFormat('en-ZA',{style:'currency',currency:currency||'ZAR',maximumFractionDigits:0}).format(Number(value)); } catch { return `${esc(currency||'ZAR')} ${esc(value)}`; } };
  if (notice) notice.hidden = true;
  layout.innerHTML = '<p class="notice">Loading approved property details…</p>';
  fetch(`/api/properties?id=${encodeURIComponent(id)}`,{headers:{Accept:'application/json'},cache:'no-store'})
    .then(async response => { const data = await response.json(); if (!response.ok) throw new Error(data.error || 'Property details are unavailable.'); return data.properties?.[0]; })
    .then(property => {
      if (!property) throw new Error('This property is no longer available.');
      const photos = String(property.image_urls || property.image_url || '').split(/\r?\n/).map(x=>x.trim()).filter(x=>/^https:\/\//i.test(x));
      const locationText = [property.address,property.suburb,property.city].filter(Boolean).join(', ');
      const beds = Number(property.bedrooms)>0 ? `${esc(property.bedrooms)} bedrooms` : '';
      const baths = Number(property.bathrooms)>0 ? `${esc(property.bathrooms)} bathrooms` : '';
      layout.innerHTML = `<div>${photos.length?photos.map((url,index)=>`<img class="inner-video" src="${esc(url)}" alt="${esc(property.title)}${index?' photo '+(index+1):''}" loading="${index?'lazy':'eager'}" decoding="async">`).join(''):'<p class="notice">No property photos have been provided.</p>'}</div><div><span class="inner-tag">${esc(property.listing_type)} · ${esc(property.property_type||'Property')}</span><h2 style="font:800 30px Manrope">${esc(property.title)}</h2><p>${esc(locationText)}</p><h2 style="font:800 26px Manrope;color:#153b32">${money(property.price,property.currency)}${property.listing_type==='rent'?' per month':''}</h2><p>${[beds,baths].filter(Boolean).join(' · ')}</p><p>${esc(property.description)}</p>${property.features?`<p>${esc(property.features)}</p>`:''}</div>`;
      if (form) { form.dataset.propertyId = property.id; form.dataset.enquiryAuthenticated = 'false'; const message = form.querySelector('textarea'); if (message) message.value = `I would like more information about ${property.title}.`; }
      document.title = `${property.title} | Place to Find Properties`;
    })
    .catch(error => { layout.innerHTML = `<p class="notice" role="alert">${esc(error.message)} Return to <a href="properties-sale.html">approved listings</a>.</p>`; if (form) form.hidden = true; });
})();
