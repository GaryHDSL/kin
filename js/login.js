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
    window.location.href = result.user.role === 'agent' ? 'agent-dashboard.html' : 'client-dashboard.html';
  } catch (error) {
    message.textContent = error.message;
    message.className = 'form-message error';
  }
});