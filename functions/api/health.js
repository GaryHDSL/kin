import {json} from '../_lib/auth.js';

// D1 readiness probe for the Cloudflare Pages production runtime.
export async function onRequestGet({env}) {
  if (!env?.DB?.prepare) {
    return json({ok:false,api:'online',database:'unavailable',schema:'unavailable'},503);
  }

  try {
    const result = await env.DB.prepare(
      "SELECT name FROM sqlite_master WHERE type='table' AND name IN ('users','sessions','properties','enquiries','agent_applications','documents','document_links','engineer_applications','property_images','engineering_jobs','service_requests','marketplace_opportunities')"
    ).all();

    const present = new Set((result.results || []).map(row => row.name));
    const required = ['users','sessions','properties','enquiries','agent_applications','documents','document_links','engineer_applications'];
    const ready = required.every(name => present.has(name));

    return json({
      ok: ready,
      api: 'online',
      database: 'connected',
      schema: ready ? 'ready' : 'incomplete',
      features: {
        accounts: present.has('users') && present.has('sessions'),
        property_listings: present.has('properties'),
        enquiries: present.has('enquiries'),
        agent_applications: present.has('agent_applications'),
        engineer_applications: present.has('engineer_applications'),
        document_uploads: present.has('documents') && present.has('document_links'),
        property_image_gallery: present.has('property_images'),
        engineering_jobs: present.has('engineering_jobs'),
        service_requests: present.has('service_requests'),
        marketplace: present.has('marketplace_opportunities')
      }
    }, ready ? 200 : 503);
  } catch (error) {
    console.error('KIN D1 health check failed:', error?.message || 'database error');
    return json({ok:false,api:'online',database:'unavailable',schema:'unavailable'},503);
  }
}
