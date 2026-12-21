const form=document.getElementById('loginForm');
const message=document.getElementById('message');

async function api(path, data) {
  const response = await fetch(path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data)
  });
  const result = await response.json().catch(() => ({ error: 'The server returned an invalid response.' }));
  if (!response.ok) throw new Error(result.error || 'Sign-in failed. Please try again.');
  return result;
}

form.addEventListener('submit', async event => {
  event.preventDefault();
  const data = Object.fromEntries(new FormData(form));
  message.textContent = 'Signing in…';
  message.className = 'form-message';
  try {
    await api('/api/auth/login', data);
    const response = await fetch('/api/auth/me');
    const result = await response.json();
    if (!response.ok || !result.user) throw new Error('Your session could not be verified. Please sign in again.');
    window.location.href = result.user.role === 'admin' ? 'admin.html' : result.user.role === 'agent' ? 'agent-dashboard.html' : result.user.role === 'engineer' ? 'engineer-dashboard.html' : 'client-dashboard.html';
  } catch (error) {
    message.textContent = error.message;
    message.className = 'form-message error';
  }
});

const googleErrors={google_unavailable:'Google sign-in is not available yet.',google_cancelled:'Google sign-in was cancelled.',google_failed:'Google sign-in failed. Please try again.',google_unverified:'Your Google email is not verified.',account_inactive:'This account is not active.'};
const googleError=googleErrors[new URLSearchParams(location.search).get('error')];
if(googleError){const m=document.getElementById('message');m.textContent=googleError;m.className='form-message error';}
