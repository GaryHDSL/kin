import {json,currentUser} from '../_lib/auth.js';
import {notifyAdmins} from '../_lib/notifications.js';

export async function onRequestGet({request,env}) {
  const url=new URL(request.url);
  const user=await currentUser(request,env);
  const mine=url.searchParams.get('mine')==='1';
  const all=url.searchParams.get('all')==='1';
  if(mine&&!user) return json({error:'Please sign in.'},401);
  if(all&&user?.role!=='admin') return json({error:'Forbidden'},403);
  let sql='SELECT id,title,description,listing_type,property_type,price,currency,address,suburb,city,bedrooms,bathrooms,image_url,image_urls,features,status,created_at FROM properties WHERE ';
  const params=[];
  if(mine){sql+='owner_id=?';params.push(user.id);}
  else if(all) sql+='1=1';
  else sql+="status='published'";
  const type=url.searchParams.get('type'),loc=(url.searchParams.get('location')||'').trim();
  if(type==='sale'||type==='rent'){sql+=' AND listing_type=?';params.push(type);}
  if(loc){sql+=' AND (suburb ILIKE ? OR city ILIKE ?)';params.push('%'+loc+'%','%'+loc+'%');}
  const result=await env.DB.prepare(sql+' ORDER BY created_at DESC LIMIT 100').bind(...params).all();
  return json({properties:result.results||[]});
}

export async function onRequestPost({request,env}) {
  const user=await currentUser(request,env);
  if(!user||!['agent','admin'].includes(user.role)) return json({error:'Agent approval is required before submitting listings.'},403);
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
  return json({ok:true,id,status:'pending'},201);
}
