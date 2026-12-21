/* Shared site-wide footer and signed-in account navigation. */
(() => {
  const install = () => {
    let footer = document.querySelector('footer');
    if (!footer) {
      footer = document.createElement('footer');
      document.body.appendChild(footer);
    }
    footer.innerHTML = footer.innerHTML.replace(/©\s*2026\s*Pace\s*2\s*Find\s*Properties/gi, '');
    let legal = footer.querySelector('[data-core-webber-legal]');
    if (!legal) {
      legal = document.createElement('div');
      legal.setAttribute('data-core-webber-legal', '');
      legal.textContent = 'Private domain for Core Webber Pty Ltd';
      footer.appendChild(legal);
    }
    Object.assign(legal.style, {display:'block',width:'100%',boxSizing:'border-box',padding:'14px 20px',textAlign:'center',fontSize:'12px',color:'#66756b',borderTop:'1px solid #e2e8e4',marginTop:'18px'});
    const nav = document.querySelector('.nav-links');
    if (nav && !nav.dataset.databaseNavigationLoaded) {
      nav.dataset.databaseNavigationLoaded = 'true';
      fetch('/api/public/navigation?menu=main').then(r => r.ok ? r.json() : null).then(data => {
        if (!data || !Array.isArray(data.items) || !data.items.length) return;
        const existing = Array.from(nav.querySelectorAll('a')).filter(a => ['LOGIN','CREATE ACCOUNT'].includes(a.textContent.trim().toUpperCase()));
        nav.replaceChildren();
        for (const item of data.items) {
          if (!item.label || !item.url) continue;
          const link = document.createElement('a');
          link.textContent = item.label;
          link.href = item.url;
          if (item.target === '_blank') { link.target = '_blank'; link.rel = 'noopener noreferrer'; }
          nav.appendChild(link);
        }
        for (const link of existing) {
          if (!Array.from(nav.querySelectorAll('a')).some(a => a.href === link.href)) nav.appendChild(link);
        }
      }).catch(() => {});
    }
    if (document.querySelector('.nav-links') && !document.querySelector('script[data-auth-nav]')) {
      const s=document.createElement('script');s.src='js/auth-nav.js';s.defer=true;s.dataset.authNav='true';document.body.appendChild(s);
    }
  };
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',install,{once:true});else install();
})();