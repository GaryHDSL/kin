const form=document.getElementById('registerForm');
const message=document.getElementById('message');

form.addEventListener('submit', async event => {
  event.preventDefault();
  const data = Object.fromEntries(new FormData(form));
  if (String(data.password || '').length < 10) {
    message.textContent = 'Use a password with at least 10 characters.';
    message.className = 'form-message error';
    return;
  }

  message.textContent = 'Creating your account…';
  message.className = 'form-message';
  try {
    const response = await fetch('/api/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data)
    });
    const result = await response.json().catch(() => ({ error: 'The server returned an invalid response.' }));
    if (!response.ok) throw new Error(result.error || 'Registration failed. Please try again.');
    const user = result.user || {};
    const dashboardPath = user.role === 'agent' ? 'agent-dashboard.html'
      : user.role === 'engineer' ? 'engineer-dashboard.html'
      : user.role === 'admin' ? 'admin.html' : 'client-dashboard.html';
    const dashboardUrl = new URL(dashboardPath, window.location.origin).href;
    const intro = document.createElement('p');
    intro.textContent = 'Your account has been created and you are signed in. Your dashboard URL is:';
    const link = document.createElement('a');
    link.href = dashboardUrl;
    link.textContent = dashboardUrl;
    link.className = 'btn btn-accent';
    link.style.display = 'inline-block';
    link.style.marginTop = '8px';
    const hint = document.createElement('p');
    hint.textContent = 'Save this link. You can also return to the website and use the account link in the navigation.';
    message.replaceChildren(intro, link, hint);
    message.className = 'form-message success';
    form.hidden = true;
  } catch (error) {
    message.textContent = error.message;
    message.className = 'form-message error';
  }
});

const googleErrors={google_unavailable:'Google sign-in is not available yet.',google_cancelled:'Google sign-in was cancelled.',google_failed:'Google sign-in failed. Please try again.',google_unverified:'Your Google email is not verified.',account_inactive:'This account is not active.'};
const googleError=googleErrors[new URLSearchParams(location.search).get('error')];
if(googleError){const m=document.getElementById('message');m.textContent=googleError;m.className='form-message error';}
