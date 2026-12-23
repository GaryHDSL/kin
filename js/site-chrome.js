/* Shared footer and signed-in account navigation for every KIN page. */
(() => {
  const links = [
    ['Buy a property', 'properties-sale.html'],
    ['Rent a property', 'properties-rent.html'],
    ['Sell your property', 'sell.html'],
    ['Join as an Agent', 'agent-register.html'],
    ['About', 'about.html'],
    ['Contact & support', 'contact.html'],
    ['Sign in', 'client-login.html']
  ];

  const installFooter = () => {
    let footer = document.querySelector('footer');
    if (!footer) {
      footer = document.createElement('footer');
      document.body.append(footer);
    }
    footer.className = 'kin-site-footer';
    footer.replaceChildren();

    const inner = document.createElement('div');
    inner.className = 'kin-footer-inner';
    const brand = document.createElement('a');
    brand.className = 'kin-footer-brand';
    brand.href = 'index.html';
    brand.textContent = 'Place to Find Properties';
    const summary = document.createElement('p');
    summary.className = 'kin-footer-summary';
    summary.textContent = 'Property sales, rentals and services across Gauteng, South Africa.';
    const nav = document.createElement('nav');
    nav.className = 'kin-footer-links';
    nav.setAttribute('aria-label', 'Footer navigation');
    for (const [label, href] of links) {
      const link = document.createElement('a');
      link.href = href;
      link.textContent = label;
      nav.append(link);
    }
    const compliance = document.createElement('p');
    compliance.className = 'kin-footer-compliance';
    compliance.append('Gauteng, South Africa · Confirm property practitioner registration with the ');
    const ppra = document.createElement('a');
    ppra.href = 'https://theppra.org.za/';
    ppra.target = '_blank';
    ppra.rel = 'noopener noreferrer';
    ppra.textContent = 'PPRA';
    compliance.append(ppra, '.');
    const bottom = document.createElement('div');
    bottom.className = 'kin-footer-bottom';
    bottom.textContent = 'Place to Find Properties';
    inner.append(brand, summary, nav, compliance, bottom);
    footer.append(inner);
    refreshFooterAccount(nav);
  };

  async function refreshFooterAccount(footerNav) {
    try {
      const response = await fetch('/api/auth/me', { credentials: 'same-origin', cache: 'no-store', headers: { Accept: 'application/json' } });
      if (!response.ok) return;
      const { user } = await response.json();
      if (!user) return;
      footerNav.querySelectorAll('a[href="agent-register.html"],a[href="client-login.html"]').forEach(link => link.remove());
      const dashboardByRole = { admin: 'admin.html', agent: 'agent-dashboard.html', engineer: 'engineer-dashboard.html', client: 'client-dashboard.html' };
      const account = document.createElement('a');
      account.href = dashboardByRole[user.role] || 'client-dashboard.html';
      account.textContent = 'My account';
      footerNav.append(account);
    } catch {
      // Keep logged-out links visible if session lookup is unavailable.
    }
  }

  const style = document.createElement('style');
  style.textContent = `
    .kin-site-footer{display:block!important;width:100%;margin:0!important;padding:0!important;background:#123d5b!important;color:#fff!important;border:0!important;font:inherit!important}
    .kin-footer-inner{width:min(1180px,100%);margin:0 auto;padding:36px 24px 16px;box-sizing:border-box}
    .kin-footer-brand{display:inline-block;color:#fff!important;font:700 20px/1.3 Manrope,'DM Sans',Arial,sans-serif!important;text-decoration:none!important}
    .kin-footer-summary{margin:8px 0 22px!important;color:#d9e5eb!important;font-size:14px!important;line-height:1.6!important}
    .kin-footer-links{display:flex;flex-wrap:wrap;align-items:center;gap:10px 24px;padding:0!important;margin:0 0 20px!important}
    .kin-footer-links a{color:#fff!important;font-size:14px!important;font-weight:600;text-decoration:none!important}
    .kin-footer-links a:hover,.kin-footer-links a:focus-visible{text-decoration:underline!important}
    .kin-footer-compliance{margin:0!important;color:#d9e5eb!important;font-size:12px!important;line-height:1.6!important}
    .kin-footer-compliance a{color:#fff!important;text-decoration:underline!important}
    .kin-farming-nav{position:relative;display:inline-flex;align-items:center;font-size:13px;font-weight:800;letter-spacing:1px}
    .kin-farming-nav summary{list-style:none;cursor:pointer}.kin-farming-nav summary::-webkit-details-marker{display:none}
    .kin-farming-nav summary:after{content:" ▾";font-size:10px;color:#238fc7}
    .kin-farming-nav>div{position:absolute;top:calc(100% + 12px);left:-12px;z-index:70;display:grid;min-width:230px;padding:8px;background:#fff;border:1px solid #e2e8e4;box-shadow:0 12px 28px rgba(10,40,55,.18)}
    .kin-farming-nav>div a{padding:12px;color:#23414c;text-decoration:none!important;font-size:12px;font-weight:700;letter-spacing:0}
    .kin-farming-nav>div a:hover{background:#edf8fd;color:#17658c}
    .kin-footer-bottom{margin-top:18px;padding-top:14px;border-top:1px solid #ffffff35;color:#d9e5eb;font-size:12px;line-height:1.5}
    @media(max-width:600px){.kin-footer-inner{padding:28px 20px 14px}.kin-footer-links{gap:12px 18px}.kin-footer-links a{font-size:13px!important}}
    @media(max-width:650px){.kin-farming-nav{position:static}.kin-farming-nav>div{position:fixed;top:125px;left:6%;right:6%;min-width:0;max-height:65vh;overflow:auto}}
  `;
  document.head.append(style);

  const install = () => {
    installFooter();
    const nav = document.querySelector('.nav-links, .inner-nav');
    if (nav?.classList.contains('inner-nav') && !nav.querySelector('.kin-farming-nav')) {
      const farming = document.createElement('details');
      farming.className = 'kin-farming-nav';
      farming.innerHTML = '<summary>FARMING</summary><div><a href="chicken-nesting-houses.html">Chicken &amp; poultry farming</a><a href="livestock-farming.html">Livestock farming</a><a href="fishing-dams.html">Fishing dams &amp; fish farming</a><a href="agricultural-machinery.html">Agricultural machinery</a></div>';
      nav.insertBefore(farming, nav.querySelector('.login-link') || null);
    }
    if (nav && ![...document.scripts].some(script => /(?:^|\/)auth-nav\.js(?:\?|$)/.test(script.src))) {
      const script = document.createElement('script');
      script.src = 'js/auth-nav.js';
      script.defer = true;
      script.dataset.authNav = 'true';
      document.body.append(script);
    }
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', install, { once: true });
  else install();
})();
