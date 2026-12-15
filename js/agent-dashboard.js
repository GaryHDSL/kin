// Account services are disabled while KIN has no connected backend.
document.querySelectorAll('form').forEach(form => { form.hidden = true; });
const message = document.getElementById('message') || document.getElementById('requestMessage') || document.getElementById('listingMessage');
if (message) {
  message.textContent = 'Online accounts are temporarily unavailable. Please use the Contact page to reach Core Webber.';
  message.className = 'form-message';
}
const main = document.querySelector('main');
if (main && !main.querySelector('.backend-notice')) {
  const notice = document.createElement('section');
  notice.className = 'backend-notice';
  notice.setAttribute('role', 'status');
  notice.innerHTML = '<h2>Account services temporarily unavailable</h2><p>KIN is currently operating without an online account system. Please contact Core Webber for assistance.</p><p><a href="contact.html">Contact Core Webber</a></p>';
  main.prepend(notice);
}
document.getElementById('signOutBtn')?.remove();
