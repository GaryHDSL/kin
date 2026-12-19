<?php
namespace App\\Http\\Controllers;
use Illuminate\\Http\\Request;
use Illuminate\\Support\\Facades\\DB;
class LeadJobController extends Controller
{
 public function profile(Request $request) {
  $row=DB::table('lead_accounts')->where('user_id',$request->user()->id)->first();
  if($row && $row->services) $row->services=json_decode($row->services,true);
  return response()->json(['ok'=>true,'user_id'=>$request->user()->id,'profile'=>$row]);
 }
 public function saveProfile(Request $request) {
  $data=$request->validate([
   'account_type'=>'required|in:service_provider,employer,job_seeker',
   'display_name'=>'required|string|max:100','business_name'=>'nullable|string|max:120',
   'phone'=>'nullable|string|max:40','location'=>'nullable|string|max:180',
   'services'=>'nullable|string|max:500','bio'=>'nullable|string|max:1000'
  ]);
  $services=array_values(array_filter(array_map('trim',explode(',',$data['services']??''))));
  unset($data['services']);
  DB::table('lead_accounts')->updateOrInsert(['user_id'=>$request->user()->id],$data+[
   'services'=>json_encode($services),'is_active'=>true,'updated_at'=>now(),'created_at'=>now()
  ]);
  return response()->json(['ok'=>true,'message'=>'Your leads profile has been saved.']);
 }
 public function leads(Request $request) {
  $rows=DB::table('lead_accounts')->where('is_active',true)->where('user_id','<>',$request->user()->id)->orderBy('display_name')->limit(100)->get();
  foreach($rows as $row) $row->services=$row->services?json_decode($row->services,true):[];
  return response()->json(['ok'=>true,'leads'=>$rows]);
 }
 public function jobs() {
  $jobs=DB::table('job_posts')->where('status','open')->latest()->limit(60)->get();
  return response()->json(['ok'=>true,'jobs'=>$jobs]);
 }
 public function createJob(Request $request) {
  $data=$request->validate(['title'=>'required|string|max:140','category'=>'required|string|max:100','description'=>'required|string|min:20|max:5000','location'=>'nullable|string|max:180','employment_type'=>'nullable|string|max:80','budget'=>'nullable|string|max:120']);
  $id=DB::table('job_posts')->insertGetId($data+['owner_id'=>$request->user()->id,'contact_email'=>$request->user()->email,'status'=>'open','created_at'=>now(),'updated_at'=>now()]);
  return response()->json(['ok'=>true,'id'=>$id,'message'=>'Job opportunity published.'],201);
 }
 public function apply(Request $request,int $job) {
  $data=$request->validate(['cover_message'=>'required|string|min:10|max:3000']);
  $exists=DB::table('job_posts')->where('id',$job)->where('status','open')->exists();
  abort_unless($exists,404);
  DB::table('job_applications')->updateOrInsert(['job_id'=>$job,'applicant_id'=>$request->user()->id],$data+['created_at'=>now(),'updated_at'=>now()]);
  return response()->json(['ok'=>true,'message'=>'Your application has been submitted.']);
 }
 public function messages(Request $request) {
  $rows=DB::table('job_messages')->where(fn($q)=>$q->where('sender_id',$request->user()->id)->orWhere('recipient_id',$request->user()->id))->latest()->limit(200)->get();
  return response()->json(['ok'=>true,'messages'=>$rows]);
 }
 public function sendMessage(Request $request) {
  $data=$request->validate(['recipient_id'=>'required|exists:users,id','job_id'=>'nullable|exists:job_posts,id','body'=>'required|string|min:1|max:3000']);
  $id=DB::table('job_messages')->insertGetId($data+['sender_id'=>$request->user()->id,'created_at'=>now(),'updated_at'=>now()]);
  return response()->json(['ok'=>true,'id'=>$id],201);
 }
}
