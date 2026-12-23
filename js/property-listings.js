(() => {
  const esc = value => String(value ?? '').replace(/[&<>"']/g, char => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
  const money = (value, currency) => {
    try { return new Intl.NumberFormat('en-ZA',{style:'currency',currency:currency||'ZAR',maximumFractionDigits:0}).format(Number(value)); }
    catch { return `${esc(currency||'ZAR')} ${esc(value)}`; }
  };
  const load = async grid => {
    const type = grid.dataset.propertyListing;
    const params = new URLSearchParams({type});
    grid.setAttribute('aria-live','polite');
    grid.innerHTML = '<p class="notice">Loading approved properties…</p>';
    try {
      const response = await fetch(`/api/properties?${params}`, {headers:{Accept:'application/json'},cache:'no-store'});
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Listings are temporarily unavailable.');
      const rows = Array.isArray(data.properties) ? data.properties : [];
      if (!rows.length) { grid.innerHTML = '<p class="notice">There are no approved properties available right now. Please check back soon or register your requirements below.</p>'; return; }
      grid.innerHTML = rows.map(property => {
        const photos = String(property.image_urls || property.image_url || '').split(/\r?\n/).map(x=>x.trim()).filter(x=>/^https:\/\//i.test(x));
        const image = photos[0];
        const beds = Number(property.bedrooms) > 0 ? ` · ${esc(property.bedrooms)} bedrooms` : '';
        const baths = Number(property.bathrooms) > 0 ? ` · ${esc(property.bathrooms)} bathrooms` : '';
        const location = [property.suburb,property.city].filter(Boolean).map(esc).join(' · ');
        return `<article class="inner-card">${image?`<img class="inner-video" src="${esc(image)}" alt="${esc(property.title)}" loading="lazy" decoding="async">`:''}<div class="inner-card-content"><span class="inner-tag">${esc(property.property_type||'Property')} · ${esc(property.listing_type)}</span><h3>${esc(property.title)}</h3><p>${location}${beds}${baths}</p><p>${money(property.price,property.currency)}</p><a class="inner-btn" href="property-detail.html?id=${encodeURIComponent(property.id)}">VIEW ${type==='rent'?'DETAILS':'PROPERTY'}</a></div></article>`;
      }).join('');
    } catch (error) {
      grid.innerHTML = `<p class="notice" role="alert">${esc(error.message)} Please try again later.</p>`;
    }
  };
  document.querySelectorAll('[data-property-listing]').forEach(load);
})();
