export async function notifyAdmins(DB,title,message,linkUrl='/admin.html'){
 // Notifications are secondary to the underlying submission. A notification
 // schema or delivery problem must never turn a saved form into a failed form.
 try {
  const rows=await DB.prepare("SELECT id FROM users WHERE role='admin' AND status='active'").all();
  for(const admin of rows.results||[]){
   try {
    await DB.prepare("INSERT INTO notifications(id,user_id,title,message,channel,status,link_url) VALUES(?,?,?,?,'in_app','unread',?)")
     .bind(crypto.randomUUID(),admin.id,title,message,linkUrl).run();
   } catch(error) {
    console.error('KIN admin notification could not be saved:',error?.message||error);
   }
  }
 } catch(error) {
  console.error('KIN admin notifications unavailable:',error?.message||error);
 }
}
