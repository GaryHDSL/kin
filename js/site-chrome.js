/* Shared footer and signed-in account navigation for every KIN page. */
(() => {
  // Prevent guest account links flashing before the session check completes.
  document.documentElement.classList.add('kin-auth-checking');
  const authVisibility = document.createElement('style');
  authVisibility.textContent = `
    html.kin-auth-checking a[href*="client-login.html"],
    html.kin-auth-checking a[href*="client-register.html"],
    html.kin-auth-checking a[href*="agent-register.html"]{visibility:hidden!important;pointer-events:none!important}
  `;
  (document.head || document.documentElement).append(authVisibility);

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
  };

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
    .kin-footer-bottom{margin-top:18px;padding-top:14px;border-top:1px solid #ffffff35;color:#d9e5eb;font-size:12px;line-height:1.5}
    @media(max-width:600px){.kin-footer-inner{padding:28px 20px 14px}.kin-footer-links{gap:12px 18px}.kin-footer-links a{font-size:13px!important}}
  `;
  document.head.append(style);

  const installHeaderNavigation = () => {
    const header = document.querySelector('header');
    if (!header) return null;
    const existingMenus = [...header.querySelectorAll('.nav-links, .inner-nav, .main-nav, .kin-main-nav')];
    let nav = existingMenus[0] || null;
    existingMenus.slice(1).forEach(menu => menu.remove());
    if (!nav) {
      nav = document.createElement('nav');
      nav.className = 'kin-main-nav';
      nav.setAttribute('aria-label', 'Main navigation');
      header.append(nav);
    }
    nav.classList.add('kin-main-nav');
    // Keep client-dashboard actions inside the same responsive menu.
    if (document.body.classList.contains('dashboard-page')) {
      const actions = header.querySelector('.dash-header-actions');
      if (actions) {
        for (const [label, href] of [['LEADS & JOBS', 'leads-jobs.html'], ['WEBSITE', 'index.html']]) {
          const link = document.createElement('a');
          link.href = href;
          link.textContent = label;
          link.dataset.dashboardAction = 'true';
          nav.append(link);
        }
        actions.remove();
      }
    }
    // Rebuild the menu from one canonical list so legacy page links cannot duplicate it.
    nav.replaceChildren();

    const required = [
      ['BUY', 'properties-sale.html'],
      ['RENT', 'properties-rent.html'],
      ['SELL', 'sell.html'],
      ['RENOVATE', 'renovations.html'],
      ['BUILD', 'construction.html'],
      ['MODERN HOMES', 'modern-homes.html'],
      ['ABOUT', 'about.html'],
      ['CONTACT', 'contact.html'],
      ['SIGN IN', 'client-login.html'],
      ['CREATE ACCOUNT', 'client-register.html']
    ];
    const firstBreak = document.createElement('span');
    firstBreak.className = 'kin-nav-break';
    firstBreak.setAttribute('aria-hidden', 'true');
    const secondBreak = document.createElement('span');
    secondBreak.className = 'kin-nav-break';
    secondBreak.setAttribute('aria-hidden', 'true');

    for (const [label, href] of required) {
      let link = [...nav.querySelectorAll('a')].find(item => {
        try { return new URL(item.getAttribute('href'), location.href).pathname.split('/').pop() === href; }
        catch { return false; }
      });
      if (!link) {
        link = document.createElement('a');
        link.href = href;
        nav.append(link);
      }
      [...nav.querySelectorAll('a')].filter(item => item !== link).forEach(item => {
        try { if (new URL(item.getAttribute('href'), location.href).pathname.split('/').pop() === href) item.remove(); }
        catch {}
      });
      link.textContent = label;
      link.classList.toggle('login-link', href === 'client-login.html');
      if (href === 'sell.html') link.after(firstBreak);
    }

    nav.querySelectorAll('a[href="client-register.html"]').forEach(link => link.remove());

    let farming=nav.querySelector('details.farm-nav,details.kin-farming-menu,details.kin-farming-nav');
    nav.querySelectorAll('details.farm-nav,details.kin-farming-menu,details.kin-farming-nav').forEach(item=>{if(item!==farming)item.remove();});
    if(!farming){
      farming=document.createElement('details');
      farming.className='kin-farming-menu';
      nav.insertBefore(farming,nav.querySelector('.login-link')||null);
    }
    farming.classList.add('kin-farming-menu');
    let farmingSummary=farming.querySelector('summary');
    if(!farmingSummary){farmingSummary=document.createElement('summary');farming.prepend(farmingSummary);}
    farmingSummary.textContent='FARMING';
    let farmingLinks=farming.querySelector('.farm-dropdown,.kin-farming-dropdown');
    if(!farmingLinks){farmingLinks=document.createElement('div');farming.append(farmingLinks);}
    farmingLinks.className='kin-farming-dropdown';
    farmingLinks.replaceChildren(...[
      ['Chicken & poultry farming','chicken-nesting-houses.html'],
      ['Livestock farming','livestock-farming.html'],
      ['Fishing dams & fish farming','fishing-dams.html'],
      ['Agricultural machinery','agricultural-machinery.html']
    ].map(([label,href])=>{const link=document.createElement('a');link.href=href;link.textContent=label;return link;}));
    const aboutLink = nav.querySelector('a[href="about.html"]');
    if (aboutLink) {
      farming.after(secondBreak);
      secondBreak.after(aboutLink);
      const contactLink = nav.querySelector('a[href="contact.html"]');
      if (contactLink) aboutLink.after(contactLink);
    }

    let toggle = header.querySelector('.kin-menu-toggle, .mobile-menu, .menu-toggle');
    header.querySelectorAll('.kin-menu-toggle, .mobile-menu, .menu-toggle').forEach(item => { if (item !== toggle) item.remove(); });
    if (!toggle) {
      toggle = document.createElement('button');
      toggle.className = 'kin-menu-toggle';
      toggle.type = 'button';
      toggle.textContent = '☰';
      toggle.setAttribute('aria-label', 'Open menu');
      toggle.setAttribute('aria-expanded', 'false');
      header.insertBefore(toggle, nav);
    }
    if (!toggle.dataset.kinMenuReady) {
      toggle.dataset.kinMenuReady = 'true';
      toggle.addEventListener('click', () => {
        const open = nav.classList.toggle('kin-menu-open');
        toggle.setAttribute('aria-expanded', String(open));
        toggle.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
      });
    }

    if (!document.querySelector('style[data-kin-header]')) {
      const headerStyle = document.createElement('style');
      headerStyle.dataset.kinHeader = 'true';
      headerStyle.textContent = `
        header .kin-main-nav{display:flex;align-items:center;justify-content:flex-end;gap:clamp(10px,1.5vw,22px);flex-wrap:wrap;font:700 14px/1.5 Manrope,'DM Sans',Arial,Helvetica,sans-serif;letter-spacing:.25px}
        header .kin-main-nav .kin-nav-break{display:block;flex:0 0 100%;height:0;min-height:0;margin:0;padding:0}
        @media(max-width:900px){header .kin-main-nav .kin-nav-break{display:none}}
        header .kin-main-nav a,header .kin-farming-menu>summary{color:#173f4d;text-decoration:none;font-weight:700;white-space:nowrap}
        header .kin-main-nav a:hover,header .kin-main-nav a:focus-visible{color:#17658c;text-decoration:underline}
        header .kin-main-nav a.login-link{color:#17658c;border:1px solid #9bcfe5;padding:7px 10px;border-radius:4px}\n        header .kin-main-nav a[href="client-register.html"]{color:#fff;background:#17658c;padding:8px 12px;border-radius:4px}
        header .kin-farming-menu{position:relative}
        header .kin-farming-menu>summary{cursor:pointer;list-style:none;white-space:nowrap}
        header .kin-farming-menu>summary::-webkit-details-marker{display:none}
        header .kin-farming-menu>summary:after{content:" ▾";font-size:10px;color:#238fc7}
        header .kin-farming-dropdown{position:absolute;top:calc(100% + 12px);left:-12px;z-index:80;display:grid;min-width:230px;padding:8px;background:#fff;border:1px solid #e2e8e4;box-shadow:0 12px 28px rgba(10,40,55,.18)}
        header .kin-farming-dropdown a{padding:12px;white-space:normal}
        header .kin-menu-toggle{display:none;border:0;background:transparent;color:#17658c;font-size:24px;cursor:pointer}
        @media(max-width:900px){
          header .kin-menu-toggle{display:block;margin-left:auto}
          header .kin-main-nav{display:none;position:absolute;top:100%;left:0;right:0;z-index:60;padding:18px 6%;background:#fff;box-shadow:0 12px 22px #10251b18;align-items:flex-start;flex-direction:column;gap:14px;max-height:75vh;overflow:auto}
          header .kin-main-nav.kin-menu-open{display:flex}
          header.topbar,header.inner-top,header.site-header{position:sticky;top:0;flex-wrap:wrap}
          header .kin-main-nav .nav-account{align-items:flex-start;flex-direction:column}
          header .kin-farming-menu{width:100%}
          header .kin-farming-dropdown{position:static;min-width:0;margin-top:8px;border:0;border-left:2px solid #55b9e9;box-shadow:none}
        }
      `;
      document.head.append(headerStyle);
    }
    return nav;
  };

  const install = () => {
    installFooter();
    const nav = installHeaderNavigation();
    if (nav) {
      // Re-run account navigation only after the canonical menu exists.
      document.querySelectorAll('script[src*="js/auth-nav.js"]').forEach(script => script.remove());
      const script = document.createElement('script');
      script.src = 'js/auth-nav.js?v=20261226-1';
      script.defer = true;
      script.dataset.authNav = 'true';
      script.addEventListener('error', () => document.documentElement.classList.remove('kin-auth-checking'), { once: true });
      document.body.append(script);
    } else {
      document.documentElement.classList.remove('kin-auth-checking');
    }
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', install, { once: true });
  else install();
})();
