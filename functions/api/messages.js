import {json,currentUser} from '../_lib/auth.js';

export async function onRequestGet({request,env}) {
  const user=await currentUser(request,env);
  if(!user)return json({error:'Please sign in to view messages.'},401);
  const url=new URL(request.url);
  const conversationId=String(url.searchParams.get('conversation_id')||'').trim();
  if(conversationId){
    const conversation=await env.DB.prepare('SELECT id FROM direct_conversations WHERE id=? AND (participant_one=? OR participant_two=?)')
      .bind(conversationId,user.id,user.id).first();
    if(!conversation)return json({error:'Conversation not found.'},404);
    const rows=await env.DB.prepare('SELECT m.id,m.sender_id,m.body,m.created_at,m.read_at,u.full_name AS sender_name FROM direct_messages m JOIN users u ON u.id=m.sender_id WHERE m.conversation_id=? ORDER BY m.created_at ASC LIMIT 500')
      .bind(conversationId).all();
    try{await env.DB.prepare('UPDATE direct_messages SET read_at=now() WHERE conversation_id=? AND sender_id<>? AND read_at IS NULL').bind(conversationId,user.id).run();}catch(error){console.error('KIN message read receipt failed:',error?.message||error);}
    return json({messages:rows.results||[]});
  }
  const rows=await env.DB.prepare(`SELECT c.id,u.id AS other_user_id,u.full_name AS other_name,
      latest.body AS last_message,latest.created_at AS last_message_at,
      (SELECT count(*) FROM direct_messages unread WHERE unread.conversation_id=c.id AND unread.sender_id<>? AND unread.read_at IS NULL) AS unread_count
    FROM direct_conversations c
    JOIN users u ON u.id=CASE WHEN c.participant_one=? THEN c.participant_two ELSE c.participant_one END
    LEFT JOIN LATERAL (SELECT body,created_at FROM direct_messages WHERE conversation_id=c.id ORDER BY created_at DESC LIMIT 1) latest ON TRUE
    WHERE c.participant_one=? OR c.participant_two=?
    ORDER BY COALESCE(latest.created_at,c.updated_at) DESC LIMIT 100`)
    .bind(user.id,user.id,user.id,user.id).all();
  return json({conversations:rows.results||[]});
}

export async function onRequestPost({request,env}) {
  const user=await currentUser(request,env);
  if(!user)return json({error:'Please sign in to send messages.'},401);
  let data;try{data=await request.json();}catch{return json({error:'Invalid request.'},400);}
  const body=String(data.body||'').trim();
  const conversationId=String(data.conversation_id||'').trim();
  if(body.length>3000)return json({error:'Messages must be 3,000 characters or fewer.'},400);
  let conversation;
  if(conversationId){
    conversation=await env.DB.prepare('SELECT id FROM direct_conversations WHERE id=? AND (participant_one=? OR participant_two=?)')
      .bind(conversationId,user.id,user.id).first();
    if(!conversation)return json({error:'Conversation not found.'},404);
  }else{
    const recipientId=String(data.recipient_id||'').trim();
    if(!recipientId||recipientId===user.id)return json({error:'Choose another member to message.'},400);
    const recipient=await env.DB.prepare("SELECT id FROM users WHERE id=? AND status='active'").bind(recipientId).first();
    if(!recipient)return json({error:'This member is not available for messaging.'},404);
    const [one,two]=[user.id,recipientId].sort();
    conversation=await env.DB.prepare('SELECT id FROM direct_conversations WHERE participant_one=? AND participant_two=?').bind(one,two).first();
    if(!conversation){
      const id=crypto.randomUUID();
      await env.DB.prepare('INSERT INTO direct_conversations(id,participant_one,participant_two) VALUES(?,?,?) ON CONFLICT(participant_one,participant_two) DO NOTHING').bind(id,one,two).run();
      conversation=await env.DB.prepare('SELECT id FROM direct_conversations WHERE participant_one=? AND participant_two=?').bind(one,two).first();
    }
  }
  if(body){
    const id=crypto.randomUUID();
    await env.DB.prepare('INSERT INTO direct_messages(id,conversation_id,sender_id,body) VALUES(?,?,?,?)').bind(id,conversation.id,user.id,body).run();
    await env.DB.prepare('UPDATE direct_conversations SET updated_at=now() WHERE id=?').bind(conversation.id).run();
    const other=await env.DB.prepare('SELECT CASE WHEN participant_one=? THEN participant_two ELSE participant_one END AS user_id FROM direct_conversations WHERE id=?').bind(user.id,conversation.id).first();
    if(other?.user_id){
      try{await env.DB.prepare("INSERT INTO notifications(id,user_id,title,message,channel,status,link_url) VALUES(?,?, 'New direct message', ?, 'in_app','unread','/leads-jobs.html')").bind(crypto.randomUUID(),other.user_id,'You have a new private message from '+user.full_name+'.').run();}
      catch(error){console.error('KIN direct message notification failed:',error?.message||error);}
    }
  }
  return json({ok:true,conversation_id:conversation.id,sent:Boolean(body)},body?201:200);
}
