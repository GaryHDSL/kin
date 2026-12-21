import {json,currentUser} from '../_lib/auth.js';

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
  const result=await env.DB.prepare(sql+' ORDER BY created_at DESC LIMIT 100').bind(id,user.id,title,description,listingType,String(data.property_type||'house'),price,'ZAR',address,suburb,city,Math.max(0,Number(data.bedrooms)||0),Math.max(0,Number(data.bathrooms)||0),imageUrl,validImages.join(String.fromCharCode(10)),features).run();
  return json({ok:true,id,status:'pending'},201);
}
