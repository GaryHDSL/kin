/* Sends public website enquiry forms to the KIN enquiry API. */
(() => {
  const clean = value => String(value || '').trim();
  const readImage = file => new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve({file_name:file.name,mime_type:file.type,file_base64:String(reader.result).split(',')[1]||''});
    reader.onerror = () => reject(new Error('Could not read '+file.name+'.'));
    reader.readAsDataURL(file);
  });
  const labelFor = control => {
    const label = control.closest('label');
    if (!label) return clean(control.getAttribute('aria-label') || control.name || control.placeholder || 'Details');
    const copy = label.cloneNode(true);
    copy.querySelectorAll('input,select,textarea,button').forEach(node => node.remove());
    return clean(copy.textContent) || clean(control.name) || 'Details';
  };
  const valueFor = control => {
    if (control.type === 'checkbox' || control.type === 'radio') return control.checked ? clean(control.value || 'Yes') : '';
    if (control.tagName === 'SELECT') return clean(control.selectedOptions[0]?.textContent || control.value);
    return clean(control.value);
  };
  const feedbackFor = form => {
    let node = form.querySelector('[data-enquiry-feedback]');
    if (!node) {
      node = document.createElement('p');
      node.dataset.enquiryFeedback = 'true';
      node.className = 'form-message';
      node.setAttribute('role', 'status');
      form.appendChild(node);
    }
    return node;
  };
  const submit = async form => {
    // Public enquiries are allowed for guests as well as signed-in clients.
    // The API associates an enquiry with a session when one exists.
    if (form.dataset.enquirySending === 'true') return;
    const hasName = form.querySelector('input[name="full_name"]') ||
      [...form.querySelectorAll('label')].some(label => /^(your name|full name|name)\b/i.test(clean(label.textContent)));
    if (!hasName) {
      const label = document.createElement('label');
      label.append('Your name');
      const input = document.createElement('input');
      input.type = 'text'; input.name = 'full_name'; input.required = true;
      input.autocomplete = 'name'; input.placeholder = 'Full name';
      label.appendChild(input); form.prepend(label);
    }
    if (!form.querySelector('input[type="email"]')) {
      const label = document.createElement('label');
      label.append('Email address');
      const input = document.createElement('input');
      input.type = 'email'; input.name = 'email'; input.required = true;
      input.autocomplete = 'email'; input.placeholder = 'you@example.com';
      label.appendChild(input); form.prepend(label);
    }
    const controls = [...form.querySelectorAll('input,select,textarea')]
      .filter(c => !['submit','button','hidden','file'].includes(c.type));
    const fields = controls.map(c => ({label:labelFor(c),value:valueFor(c),control:c})).filter(x => x.value);
    const nameField = fields.find(x => /^(your name|full name|name)$/i.test(x.label) || x.control.name === 'full_name');
    const emailField = fields.find(x => x.control.type === 'email');
    const phoneField = fields.find(x => x.control.type === 'tel');
    const locationField = fields.find(x => /project location|location|country|area|suburb|town/i.test(x.label) || ['project_location','location','country'].includes(x.control.name));
    const serviceField = fields.find(x => /service|project type|enquiry type/i.test(x.label));
    const pageTitle = document.title.replace(/\s*[|–-].*$/, '');
    const subject = [pageTitle, serviceField?.value].filter(Boolean).join(' — ').slice(0,180);
    const message = fields.filter(x => x !== nameField && x !== emailField && x !== phoneField)
      .map(x => x.label + ': ' + x.value).join('\n');
    const feedback = feedbackFor(form);
    const imageInput = form.querySelector('input[name="rental_images"]');
    const imageFiles = imageInput ? [...imageInput.files] : [];
    if (imageFiles.length > 5 || imageFiles.some(file => !['image/jpeg','image/png','image/webp'].includes(file.type) || file.size > 5*1024*1024)) {
      feedback.textContent = 'Choose up to 5 JPG, PNG or WebP images, 5 MB maximum each.';
      feedback.className = 'form-message error';
      return;
    }
    if (!nameField?.value || !emailField?.value || message.length < 5) {
      feedback.textContent = 'Please enter your name, email address and enquiry details.';
      feedback.className = 'form-message error';
      return;
    }
    form.dataset.enquirySending = 'true';
    feedback.textContent = 'Sending your enquiry…';
    feedback.className = 'form-message';
    const buttons = [...form.querySelectorAll('button,a.inner-btn')];
    buttons.forEach(button => { button.style.pointerEvents = 'none'; });
    try {
      const images = await Promise.all(imageFiles.map(readImage));
      const response = await fetch('/api/enquiries', {
        method: 'POST',
        headers: {'content-type':'application/json'},
        body: JSON.stringify({
          full_name: nameField.value,
          email: emailField.value,
          phone: phoneField?.value || '',
          subject,
          message,
          location: fields.filter(x => /project location|location|country|area|suburb|town/i.test(x.label) || ['project_location','location','country'].includes(x.control.name)).map(x => x.value).join(', '),
          property_id: new URLSearchParams(location.search).get('id') || null,
          images
        })
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error || 'Your enquiry could not be sent.');
      feedback.textContent = result.warning
        ? 'Your enquiry has been saved. ' + result.warning
        : result.email_sent
          ? 'Thank you. Your enquiry has been sent successfully.'
          : 'Your message has been sent.';
      feedback.className = 'form-message success';
      buttons.forEach(button => {
        if (button.tagName === 'A') { button.textContent = 'ENQUIRY SENT'; button.removeAttribute('href'); }
      });
      form.reset();
    } catch (error) {
      feedback.textContent = error.message;
      feedback.className = 'form-message error';
      buttons.forEach(button => { button.style.pointerEvents = ''; });
    } finally {
      form.dataset.enquirySending = 'false';
    }
  };
  const configureRentalForm = async () => {
    const form = document.querySelector('form.inner-form');
    if (!form || !form.querySelector('[name="rental_images"]')) return;
    const send = form.querySelector('[data-rental-send]');
    const register = form.querySelector('[data-rental-register]');
    const setState = () => {
      // Do not block rental enquiries behind account creation. Guests may
      // submit; signed-in users are linked automatically by the session API.
      form.dataset.enquiryAuthenticated = 'true';
      if (send) {
        send.hidden = false;
        send.style.display = 'inline-block';
      }
      if (register) register.remove();
    };
    try {
      const response = await fetch('/api/auth/me', {
        method: 'GET',
        credentials: 'include',
        cache: 'no-store',
        headers: { Accept: 'application/json' }
      });
      // Session lookup is optional; the enquiry endpoint supports guests.
      if (response.ok) await response.json().catch(() => ({}));
      setState();
    } catch (error) {
      console.warn('KIN rental session check unavailable; keeping public form enabled.', error);
      setState();
    }
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', configureRentalForm, { once: true });
  else configureRentalForm();

  document.addEventListener('submit', event => {
    const form = event.target;
    if (form instanceof HTMLFormElement && form.classList.contains('inner-form')) {
      event.preventDefault();
      submit(form);
    }
  });
})();
