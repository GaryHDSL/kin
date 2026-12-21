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
    if (document.querySelector('.nav-links') && !document.querySelector('script[data-auth-nav]')) {
      const s=document.createElement('script');s.src='js/auth-nav.js';s.defer=true;s.dataset.authNav='true';document.body.appendChild(s);
    }
  };
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',install,{once:true});else install();
})();