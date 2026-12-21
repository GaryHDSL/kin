import { json } from '../../_lib/auth.js';

export async function onRequestGet({request,env}) {
  if(!env.DB)return json({error:'Database is unavailable.'},503);
  const url=new URL(request.url);
  const menu=String(url.searchParams.get('menu')||'main').slice(0,40);
  const rows=await env.DB.prepare(
    'SELECT id,label,url,target,parent_id,sort_order FROM site_navigation WHERE menu_key=? AND is_active=TRUE ORDER BY sort_order,label'
  ).bind(menu).all();
  return json({items:rows.results||[]});
}
