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
    message.textContent = 'Your account has been created. Opening your dashboard…';
    message.className = 'form-message success';
    form.reset();
    window.setTimeout(() => { window.location.href = 'client-dashboard.html'; }, 700);
  } catch (error) {
    message.textContent = error.message;
    message.className = 'form-message error';
  }
});
