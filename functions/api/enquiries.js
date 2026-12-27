import {json,currentUser} from '../_lib/auth.js';
import {sendAdminEmail,sendClientEmail} from '../_lib/email.js';

export async function onRequestGet({request,env}) {
  const user=await currentUser(request,env);
  if(!user) return json({error:'Please sign in.'},401);
  const rows=await env.DB.prepare('SELECT id,property_id,subject,message,status,created_at FROM enquiries WHERE user_id=? ORDER BY created_at DESC LIMIT 100').bind(user.id).all();
  return json({enquiries:rows.results||[]});
}

export async function onRequestPost({request,env}) {
  if(!env?.DB) return json({error:'The enquiry service is temporarily unavailable. Please try again shortly.'},503);
  let data;
  try{data=await request.json();}catch{return json({error:'Invalid request.'},400);}
  const name=String(data.full_name||'').trim();
  const email=String(data.email||'').trim().toLowerCase();
  const subject=String(data.subject||'').trim();
  const message=String(data.message||'').trim();
  const propertyId=String(data.property_id||'').trim()||null;
  if(!name||!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)||!subject||message.length<5){
    return json({error:'Please complete all required enquiry fields.'},400);
  }
  const user=await currentUser(request,env);
  if(propertyId){const property=await env.DB.prepare("SELECT id FROM properties WHERE id=? AND status='published'").bind(propertyId).first();if(!property)return json({error:'This property is no longer available.'},404);}
  const images=Array.isArray(data.images)?data.images:[];
  if(images.length>5)return json({error:'Upload no more than 5 images.'},400);
  const validImages=[];
  for(const image of images){
    const fileName=String(image.file_name||'').replace(/[\\r\\n/\\\\]/g,'_').slice(0,180);
    const mime=String(image.mime_type||'').toLowerCase();
    const base64=String(image.file_base64||'').replace(/^data:[^,]+,/,'');
    if(!fileName||!['image/jpeg','image/png','image/webp'].includes(mime)||!base64)return json({error:'Use JPG, PNG or WebP images only.'},400);
    let bytes;try{bytes=Buffer.from(base64,'base64');}catch{return json({error:'An image could not be read.'},400);}
    if(!bytes.length||bytes.length>5*1024*1024)return json({error:fileName+' must be 5 MB or smaller.'},413);
    const valid=mime==='image/jpeg'?bytes[0]===0xff&&bytes[1]===0xd8&&bytes[2]===0xff:
      mime==='image/png'?bytes.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10])):
      bytes.subarray(0,4).toString('ascii')==='RIFF'&&bytes.subarray(8,12).toString('ascii')==='WEBP';
    if(!valid)return json({error:fileName+' is not a valid image of the selected type.'},400);
    validImages.push({id:crypto.randomUUID(),fileName,mime,bytes});
  }
  const enquiryId=crypto.randomUUID();
  await env.DB.prepare('INSERT INTO enquiries(id,user_id,property_id,full_name,email,phone,subject,message) VALUES(?,?,?,?,?,?,?,?)')
    .bind(enquiryId,user?.id||null,propertyId,name,email,String(data.phone||''),subject,message).run();
  let imagesSaved=0;
  let imagesWarning='';
  for(const image of validImages){
    try {
      await env.DB.pool.query('INSERT INTO enquiry_images(id,enquiry_id,file_name,mime_type,file_size,file_data) VALUES($1,$2,$3,$4,$5,$6)',
        [image.id,enquiryId,image.fileName,image.mime,image.bytes.length,image.bytes]);
      imagesSaved++;
    } catch(error) {
      imagesWarning='Your enquiry was saved, but one or more images could not be attached. Please contact us if the images are essential.';
      console.error('KIN enquiry image save failed after enquiry was saved:',error?.message||error);
      break;
    }
  }
  // Lead matching is an optional add-on. A missing or outdated marketplace
  // table must never turn a successfully saved public enquiry into a failed form.
  try {
    const matches=await env.DB.prepare("SELECT id,requested_by,company_name,email FROM lead_requests WHERE status='approved' AND (industry ILIKE ? OR services ILIKE ? OR opportunity_types ILIKE ?) AND (location='' OR ?='' OR ? ILIKE '%'||location||'%' OR location ILIKE ?)")
      .bind('%'+subject+'%','%'+subject+'%','%'+subject+'%',String(data.location||''),String(data.location||''),'%'+String(data.location||'')+'%').all();
    for(const company of matches.results||[]){
      try {
        await env.DB.prepare('INSERT INTO company_leads(id,lead_request_id,subject,details,contact_name,contact_email,contact_phone) VALUES(?,?,?,?,?,?,?)')
          .bind(crypto.randomUUID(),company.id,subject,message,name,email,String(data.phone||'')).run();
        await env.DB.prepare("INSERT INTO notifications(id,user_id,title,message,channel,status,link_url) VALUES(?,?, 'New company lead', ?, 'in_app','unread','/leads-jobs.html')")
          .bind(crypto.randomUUID(),company.requested_by,'A matching enquiry may be a lead for '+company.company_name+'.').run();
        await sendClientEmail({env,to:company.email,subject:'A new KIN lead may match '+company.company_name,text:'A new KIN enquiry matches your approved company lead request.\\n\\nSubject: '+subject+'\\nContact: '+name+'\\nEmail: '+email+'\\nPhone: '+String(data.phone||'')+'\\n\\n'+message+'\\n\\nReview it in your Leads & Jobs dashboard.'});
      } catch(error) {
        console.error('KIN optional lead routing failed:',error?.message||error);
      }
    }
  } catch(error) {
    console.error('KIN optional lead matching unavailable:',error?.message||error);
  }
  const notification=await sendAdminEmail({env,
    subject:'New KIN enquiry: '+subject,
    text:'A new enquiry was submitted on PLACE 2 FIND PROPERTIES.\n\nName: '+name+'\nEmail: '+email+'\nPhone: '+String(data.phone||'')+'\nSubject: '+subject+'\nImages uploaded: '+validImages.length+(validImages.length?'\\n'+validImages.map(image=>image.fileName+': '+new URL('/api/enquiry-images?id='+encodeURIComponent(image.id),request.url).toString()).join('\\n'):'')+'\nEnquiry ID: '+enquiryId+'\n\nMessage:\n'+message,
    replyTo:email
  });
  return json({ok:true,email_sent:notification.sent,images_saved:imagesSaved,...(imagesWarning?{warning:imagesWarning}:{})},201);
}
