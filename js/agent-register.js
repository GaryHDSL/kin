const message=document.getElementById('message');
const googleButton=document.getElementById('googleAgentRegister');
const params=new URLSearchParams(location.search);
if(params.get('pending')==='agent'){
  googleButton.hidden=true;
  document.getElementById('agentRegistrationTitle').textContent='Application received.';
  document.getElementById('agentRegistrationIntro').textContent='Your Google account has been created. Your Property Agent access is pending administrator approval. You will be able to sign in when approved.';
  message.textContent='Your application was submitted successfully. No further registration is required.';
  message.className='form-message success';
}
const errors={
  google_unavailable:'Google sign-in is not configured yet. Please contact support.',
  google_cancelled:'Google sign-in was cancelled.',
  google_failed:'Google sign-in could not be completed. Please try again.',
  google_unverified:'Your Google email address must be verified.',
  account_inactive:'This account is awaiting approval or has been disabled.'
};
const error=errors[params.get('error')];
if(error){message.textContent=error;message.className='form-message error';}
