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
    message.textContent = 'Your account has been created. Please sign in.';
    message.className = 'form-message success';
    form.reset();
    window.setTimeout(() => { window.location.href = 'client-login.html'; }, 1200);
  } catch (error) {
    message.textContent = error.message;
    message.className = 'form-message error';
  }
});

const googleErrors={google_unavailable:'Google sign-in is not available yet.',google_cancelled:'Google sign-in was cancelled.',google_failed:'Google sign-in failed. Please try again.',google_unverified:'Your Google email is not verified.',account_inactive:'This account is not active.'};
const googleError=googleErrors[new URLSearchParams(location.search).get('error')];
if(googleError){const m=document.getElementById('message');m.textContent=googleError;m.className='form-message error';}
