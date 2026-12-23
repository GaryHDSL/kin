import {json,currentUser} from '../_lib/auth.js';
import {notifyAdmins} from '../_lib/notifications.js';
import {sendAdminEmail} from '../_lib/email.js';

export async function onRequestGet({request,env}) {
  const url=new URL(request.url);
  const user=await currentUser(request,env);
  const mine=url.searchParams.get('mine')==='1';
  const all=url.searchParams.get('all')==='1';
  const id=(url.searchParams.get('id')||'').trim();
  if(mine&&!user) return json({error:'Please sign in.'},401);
  if(all&&user?.role!=='admin') return json({error:'Forbidden'},403);
  let sql='SELECT id,title,description,listing_type,property_type,price,currency,address,suburb,city,bedrooms,bathrooms,image_url,image_urls,features,status,created_at FROM properties WHERE ';
  const params=[];
  if(mine){sql+='owner_id=?';params.push(user.id);}
  else if(all) sql+='1=1';
  else sql+="status='published'";
  if(id){sql+=' AND id=?';params.push(id);}
  const type=url.searchParams.get('type'),loc=(url.searchParams.get('location')||'').trim();
  if(type==='sale'||type==='rent'){sql+=' AND listing_type=?';params.push(type);}
  if(loc){sql+=' AND (suburb ILIKE ? OR city ILIKE ?)';params.push('%'+loc+'%','%'+loc+'%');}
  const result=await env.DB.prepare(sql+' ORDER BY created_at DESC LIMIT 100').bind(...params).all();
  return json({properties:result.results||[]});
}

export async function onRequestPost({request,env}) {
  const user=await currentUser(request,env);
  if(!user||!['admin','agent'].includes(user.role)||(user.role==='agent'&&user.status!=='active')) return json({error:'Agent approval is required before submitting listings.'},403);
  let data;
  try{data=await request.json();}catch{return json({error:'Invalid request.'},400);}
  const title=String(data.title||'').trim();
  const listingType=String(data.listing_type||'');
  const description=String(data.description||'').trim();
  const suburb=String(data.suburb||'').trim();
  const city=String(data.city||'').trim();
  const price=Number(data.price);
  if(title.length<5||title.length>160||!['sale','rent'].includes(listingType)||!Number.isFinite(price)||price<=0||!suburb||!city||description.length<20){
    return json({error:'Complete the title, listing type, positive price, suburb, city and a description of at least 20 characters.'},400);
  }
  const imageText=String(data.image_urls||data.image_url||'').split(/\r?\n/).map(x=>x.trim()).filter(Boolean);
  const validImages=imageText.filter(x=>/^https:\/\//i.test(x));
  const imageUrl=validImages[0]||'';
  const address=String(data.address||'').trim();
  const features=String(data.features||'').trim();
  const id=crypto.randomUUID();
  await env.DB.prepare("INSERT INTO properties(id,owner_id,title,description,listing_type,property_type,price,currency,address,suburb,city,bedrooms,bathrooms,image_url,image_urls,features,status) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?, 'pending')")
    .bind(id,user.id,title,description,listingType,String(data.property_type||'house'),price,'ZAR',address,suburb,city,Math.max(0,Number(data.bedrooms)||0),Math.max(0,Number(data.bathrooms)||0),imageUrl,validImages.join('\n'),features).run();
  await notifyAdmins(env.DB,'New property awaiting approval',user.full_name+' submitted “'+title+'” in '+suburb+', '+city+'.');
  const notification=await sendAdminEmail({
    subject:'New KIN property listing: '+title,
    text:'A property listing is awaiting administrator review.\n\nSubmitted by: '+user.full_name+'\nEmail: '+user.email+'\nTitle: '+title+'\nType: '+listingType+'\nPrice: '+price+' ZAR\nLocation: '+suburb+', '+city+'\n\nDescription:\n'+description,
    replyTo:user.email
  });
  return json({ok:true,id,status:'pending',email_sent:notification.sent},201);
}

export async function onRequestPut({request,env}) {
  const actor=await currentUser(request,env);
  if(!actor||!['admin','agent'].includes(actor.role)||actor.role==='agent'&&actor.status!=='active')return json({error:'Approved agent or administrator access required.'},403);
  let data;try{data=await request.json();}catch{return json({error:'Invalid request.'},400);}
  const id=String(data.id||'');if(!id)return json({error:'Choose a property.'},400);
  if(actor.role==='agent'){
    const title=String(data.title||'').trim(),listingType=String(data.listing_type||''),description=String(data.description||'').trim(),suburb=String(data.suburb||'').trim(),city=String(data.city||'').trim(),price=Number(data.price);
    if(title.length<5||title.length>160||!['sale','rent'].includes(listingType)||!Number.isFinite(price)||price<=0||!suburb||!city||description.length<20)return json({error:'Complete the title, listing type, positive price, suburb, city and a description of at least 20 characters.'},400);
    const row=await env.DB.prepare("UPDATE properties SET title=?,description=?,listing_type=?,property_type=?,price=?,address=?,suburb=?,city=?,bedrooms=?,bathrooms=?,features=?,status='pending',updated_at=now() WHERE id=? AND owner_id=? RETURNING id").bind(title,description,listingType,String(data.property_type||'house'),price,String(data.address||''),suburb,city,Math.max(0,Number(data.bedrooms)||0),Math.max(0,Number(data.bathrooms)||0),String(data.features||''),id,actor.id).first();
    if(!row)return json({error:'Property not found.'},404);
    await env.DB.prepare("INSERT INTO audit_logs(id,actor_user_id,action,entity_type,entity_id) VALUES(?,?,?,?,?)").bind(crypto.randomUUID(),actor.id,'update','property',id).run();
    return json({ok:true,id,status:'pending'});
  }
  const decision=String(data.status||'');if(!['published','archived'].includes(decision))return json({error:'Choose approve or reject.'},400);
  const row=await env.DB.prepare("UPDATE properties SET status=?,updated_at=now() WHERE id=? AND status='pending' RETURNING owner_id,title").bind(decision,id).first();
  if(!row)return json({error:'Pending property not found.'},404);
  if(row.owner_id)await env.DB.prepare("INSERT INTO notifications(id,user_id,title,message,channel,status,link_url) VALUES(?,?,?,?,'in_app','unread','agent-dashboard.html')").bind(crypto.randomUUID(),row.owner_id,decision==='published'?'Property approved':'Property not approved',decision==='published'?'Your property was approved and is now published.':'Your property was not approved. Please contact KIN for details.').run();
  await env.DB.prepare("INSERT INTO audit_logs(id,actor_user_id,action,entity_type,entity_id) VALUES(?,?,?,?,?)").bind(crypto.randomUUID(),actor.id,decision==='published'?'approve':'reject','property',id).run();
  return json({ok:true,status:decision});
}
