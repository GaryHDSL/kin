export async function notifyAdmins(DB,title,message,linkUrl='/admin.html'){
 const rows=await DB.prepare("SELECT id FROM users WHERE role='admin' AND status='active'").all();
 for(const admin of rows.results||[]){
  await DB.prepare("INSERT INTO notifications(id,user_id,title,message,channel,status,link_url) VALUES(?,?,?,?,'in_app','unread',?)")
   .bind(crypto.randomUUID(),admin.id,title,message,linkUrl).run();
 }
}
