const NOTIFY_TO = 'susugorger@gmail.com';

async function sendEmail({to,subject,text,html,replyTo}) {
  const apiKey=String(process.env.RESEND_API_KEY||'').trim();
  const from=String(process.env.KIN_EMAIL_FROM||'').trim();
  if(!apiKey||!from) {
    console.warn('KIN email skipped: RESEND_API_KEY or KIN_EMAIL_FROM is not configured.');
    return {sent:false,reason:'email_not_configured'};
  }
  try {
    const response=await fetch('https://api.resend.com/emails',{
      method:'POST',
      headers:{authorization:'Bearer '+apiKey,'content-type':'application/json'},
      body:JSON.stringify({from,to:[to||NOTIFY_TO],subject:String(subject||'PLACE 2 FIND PROPERTIES').slice(0,180),text:String(text||'').slice(0,18000),...(html?{html:String(html).slice(0,30000)}:{}),...(replyTo&&/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(replyTo)?{reply_to:replyTo}:{})})
    });
    if(!response.ok) {
      const detail=await response.text().catch(()=>'');
      console.error('KIN email provider rejected message:',response.status,detail.slice(0,500));
      return {sent:false,reason:'email_provider_error'};
    }
    return {sent:true};
  } catch(error) {
    console.error('KIN email send failed:',error?.message||error);
    return {sent:false,reason:'email_send_failed'};
  }
}

export async function sendAdminEmail({subject,text,replyTo}) {
  return sendEmail({to:NOTIFY_TO,subject,text,replyTo});
}

export async function sendClientEmail({to,subject,text}) {
  if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(to||'')))return {sent:false,reason:'invalid_recipient'};
  return sendEmail({to,subject,text});
}

export async function sendPasswordResetEmail({to,name,resetUrl}) {
  const safeName=String(name||'there').replace(/[&<>"]/g,'');
  const subject='Reset your PLACE 2 FIND PROPERTIES password';
  const text='Hello '+safeName+',\n\nWe received a request to reset your PLACE 2 FIND PROPERTIES password. Use this link within 30 minutes:\n'+resetUrl+'\n\nIf you did not request this, you can ignore this email.';
  const html='<p>Hello '+safeName+',</p><p>We received a request to reset your PLACE 2 FIND PROPERTIES password.</p><p><a href="'+resetUrl+'">Choose a new password</a></p><p>This link expires in 30 minutes and can only be used once. If you did not request this, ignore this email.</p>';
  return sendEmail({to,subject,text,html});
}
