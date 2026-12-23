/* KIN shared signed-in navigation. The server session is the source of truth. */
(() => {
  const nav = document.querySelector('.kin-main-nav, .nav-links, .inner-nav, .main-nav');
  const authPages = new Set(['client-login.html', 'client-register.html', 'agent-register.html']);
  const pageFor = link => {
    try {
      return new URL(link.getAttribute('href'), location.href).pathname.split('/').pop().toLowerCase();
    } catch {
      return '';
    }
  };
  const removePublicAccountLinks = root => {
    root?.querySelectorAll('a[href]').forEach(link => {
      if (authPages.has(pageFor(link))) link.remove();
    });
  };

  const dashboardByRole = {
    admin: 'admin.html',
    agent: 'agent-dashboard.html',
    engineer: 'engineer-dashboard.html',
    client: 'client-dashboard.html'
  };

  const style = document.createElement('style');
  style.textContent = `
    .nav-account{display:inline-flex;align-items:center;gap:9px;flex-wrap:wrap}
    .nav-account-link{font-size:11px;font-weight:800;letter-spacing:.7px;color:#17658c;text-decoration:none}
    .nav-logout{border:1px solid #cbd8df;background:#fff;color:#315267;padding:7px 10px;font:700 10px Arial,sans-serif;letter-spacing:.6px;cursor:pointer}
    .nav-logout:hover{background:#eef6fa}
    @media(max-width:800px){.nav-account{align-items:flex-start;flex-direction:column}}
  `;
  document.head.appendChild(style);

  async function refreshAccount() {
    try {
      const response = await fetch('/api/auth/me', {
        method: 'GET',
        credentials: 'same-origin',
        cache: 'no-store',
        headers: { Accept: 'application/json' }
      });
      if (!response.ok) throw new Error('Session check returned HTTP ' + response.status);
      const data = await response.json();

      if (data.user) {
        // Remove every sign-in / registration link, including links generated
        // by page-specific markup and the shared header/footer.
        removePublicAccountLinks(nav);
        document.querySelectorAll('footer').forEach(removePublicAccountLinks);

        // The rental requirements form is also an account-aware action.
        // Use this shared, already-successful session check so the CTA cannot
        // remain on CREATE CLIENT ACCOUNT for an authenticated visitor.
        document.querySelectorAll('[data-rental-register]').forEach(link => link.remove());
        document.querySelectorAll('[data-rental-send]').forEach(button => {
          button.hidden = false;
          button.style.display = 'inline-block';
        });
        document.querySelectorAll('form.inner-form[data-enquiry-authenticated]').forEach(form => {
          form.dataset.enquiryAuthenticated = 'true';
        });

        nav?.querySelector('.nav-account')?.remove();

        if (nav) {
          const user = data.user;
          const dashboard = dashboardByRole[String(user.role || '').toLowerCase()] || 'client-dashboard.html';
          const account = document.createElement('span');
          account.className = 'nav-account';

          const link = document.createElement('a');
          link.className = 'nav-account-link';
          link.href = dashboard;
          link.textContent = (user.full_name || user.email || 'MY ACCOUNT').trim();
          link.setAttribute('aria-label', 'Signed in. Open your account dashboard');

          const logout = document.createElement('button');
          logout.className = 'nav-logout';
          logout.type = 'button';
          logout.textContent = 'LOG OUT';
          logout.addEventListener('click', async () => {
            logout.disabled = true;
            try {
              const result = await fetch('/api/auth/logout', {
                method: 'POST',
                credentials: 'same-origin',
                headers: { Accept: 'application/json' }
              });
              if (!result.ok) throw new Error('Logout failed');
              window.location.reload();
            } catch {
              logout.disabled = false;
              logout.textContent = 'TRY LOGOUT AGAIN';
            }
          });

          account.append(link, logout);
          nav.appendChild(account);
        }
      }
      // If the visitor is logged out, leave the normal public links visible.
    } catch (error) {
      console.warn('KIN session check failed; showing public account links.', error);
    } finally {
      // Never leave guest links permanently hidden if the API is unavailable.
      document.documentElement.classList.remove('kin-auth-checking');
    }
  }

  refreshAccount();
})();
