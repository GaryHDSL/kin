const message=document.getElementById('message');
const googleRegister=document.getElementById('googleRegister');
const requestedRole=new URLSearchParams(location.search).get('role');
const choices=[...document.querySelectorAll('input[name="role"]')];

function updateGoogleLink(role){
  const mode=role==='agent'?'register-agent':role==='engineer'?'register-engineer':'register';
  googleRegister.href='/api/auth/google?from='+mode;
  googleRegister.textContent=role==='client'
    ? 'Continue with Google — Client'
    : 'Continue with Google — '+(role==='agent'?'Property Agent':'Engineer')+' (approval required)';
}

if(['client','agent','engineer'].includes(requestedRole)){
  const choice=choices.find(input=>input.value===requestedRole);
  if(choice) choice.checked=true;
}
choices.forEach(input=>input.addEventListener('change',()=>updateGoogleLink(input.value)));
updateGoogleLink(choices.find(input=>input.checked)?.value||'client');

const pendingRole=new URLSearchParams(location.search).get('pending');
if(pendingRole){
  const role=pendingRole==='agent'?'Property Agent':'Engineer';
  const card=document.querySelector('.auth-card');
  const chooser=document.getElementById('accountTypeChooser');
  if(chooser) chooser.hidden=true;
  googleRegister.hidden=true;
  document.getElementById('registrationTitle').textContent='Application received.';
  document.getElementById('registrationIntro').textContent='Your Google account has been created. Your '+role+' access is pending administrator approval. You will be able to sign in when approved.';
  message.textContent='Your application was submitted successfully. No further registration is required.';
  message.className='form-message success';
}

const googleErrors={
  google_unavailable:'Google sign-in is not configured yet. Please contact support.',
  google_cancelled:'Google sign-in was cancelled.',
  google_failed:'Google sign-in could not be completed. Please try again.',
  google_unverified:'Your Google email address must be verified.',
  account_inactive:'This account is awaiting approval or has been disabled.'
};
const googleError=googleErrors[new URLSearchParams(location.search).get('error')];
if(googleError){message.textContent=googleError;message.className='form-message error';}
