const NOTIFY_TO = 'susugorger@gmail.com';

export async function sendAdminEmail({subject, text, replyTo}) {
  const apiKey = String(process.env.RESEND_API_KEY || '').trim();
  const from = String(process.env.KIN_EMAIL_FROM || '').trim();
  if (!apiKey || !from) {
    console.warn('KIN email notification skipped: RESEND_API_KEY or KIN_EMAIL_FROM is not configured.');
    return {sent:false, reason:'email_not_configured'};
  }
  try {
    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {authorization:'Bearer ' + apiKey, 'content-type':'application/json'},
      body: JSON.stringify({
        from,
        to: [NOTIFY_TO],
        subject: String(subject || 'New KIN message').slice(0,180),
        text: String(text || '').slice(0,18000),
        ...(replyTo && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(replyTo) ? {reply_to:replyTo} : {})
      })
    });
    if (!response.ok) {
      const detail = await response.text().catch(() => '');
      console.error('KIN email provider rejected notification:', response.status, detail.slice(0,500));
      return {sent:false, reason:'email_provider_error'};
    }
    return {sent:true};
  } catch (error) {
    console.error('KIN email notification failed:', error?.message || error);
    return {sent:false, reason:'email_send_failed'};
  }
}
