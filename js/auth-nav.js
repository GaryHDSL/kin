/* PLACE 2 FIND PROPERTIES shared signed-in navigation. The server session is the source of truth. */
(() => {
  const nav = document.querySelector('.kin-main-nav, .nav-links, .inner-nav, .main-nav');
  if (!nav) return;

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
      if (!response.ok) return;
      const data = await response.json();
      if (!data.user) return;

      nav.querySelector('.nav-button[href="client-register.html"]')?.remove();
      nav.querySelector('.nav-account')?.remove();

      // Keep public browsing and agent registration available, but do not
      // show a Sign in link to a user who already has an active session.
      nav.querySelectorAll('a').forEach(item => {
        try {
          if (new URL(item.getAttribute('href'), location.href).pathname.split('/').pop() === 'client-login.html') item.remove();
        } catch {}
      });
      const publicActions = [
        ['Join as an Agent', 'agent-register.html']
      ];
      for (const [label, href] of publicActions) {
        let action = [...nav.querySelectorAll('a')].find(item => {
          try { return new URL(item.getAttribute('href'), location.href).pathname.split('/').pop() === href; }
          catch { return false; }
        });
        if (!action) {
          action = document.createElement('a');
          action.href = href;
          nav.append(action);
        }
        action.textContent = label;
        action.classList.toggle('login-link', href === 'client-login.html');
        action.hidden = false;
        action.style.removeProperty('display');
      }

      const user = data.user;
      const dashboard = dashboardByRole[user.role] || 'client-dashboard.html';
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
    } catch {
      // Keep the normal logged-out navigation if session lookup is unavailable.
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', refreshAccount, { once: true });
  } else {
    refreshAccount();
  }
})();