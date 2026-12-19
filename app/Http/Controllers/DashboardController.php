<?php
namespace App\\Http\\Controllers;
use App\\Models\\Property;
use App\\Models\\User;
use Illuminate\\Http\\Request;
use Illuminate\\Support\\Facades\\DB;
class DashboardController extends Controller
{
    public function client(Request $request) {
        $enquiries=$request->user()->enquiries()->with('property')->latest()->get();
        $application=DB::table('agent_applications')->where('user_id',$request->user()->id)->first();
        return view('dashboards.client',compact('enquiries','application'));
    }
    public function agent(Request $request) {
        abort_unless($request->user()->isAgent(),403);
        $properties=$request->user()->properties()->latest()->get();
        return view('dashboards.agent',compact('properties'));
    }
    public function applyAgent(Request $request) {
        $data=$request->validate(['agency_name'=>'required|string|max:180','registration_number'=>'nullable|string|max:100']);
        DB::table('agent_applications')->updateOrInsert(
            ['user_id'=>$request->user()->id],
            $data+['application_status'=>'pending','created_at'=>now(),'updated_at'=>now()]
        );
        return redirect()->route('client.dashboard')->with('status','Your agent application has been submitted for review.');
    }
    public function admin(Request $request) {
        abort_unless($request->user()->isAdmin(),403);
        $properties=Property::latest()->paginate(20);
        $enquiries=\\App\\Models\\Enquiry::latest()->paginate(20);
        $applications=DB::table('agent_applications')->join('users','users.id','=','agent_applications.user_id')
            ->select('agent_applications.*','users.name','users.email')->orderBy('agent_applications.created_at','desc')->get();
        return view('dashboards.admin',compact('properties','enquiries','applications'));
    }
    public function approveAgent(Request $request, User $user) {
        abort_unless($request->user()->isAdmin(),403);
        DB::transaction(function() use ($user) {
            $user->update(['role'=>'agent','status'=>'active']);
            DB::table('agent_applications')->where('user_id',$user->id)->update(['application_status'=>'approved','updated_at'=>now()]);
        });
        return back()->with('status','Agent account approved.');
    }
    public function updatePropertyStatus(Request $request, Property $property) {
        abort_unless($request->user()->isAdmin(),403);
        $data=$request->validate(['status'=>'required|in:draft,pending_review,published,under_offer,rented,sold,archived']);
        $property->update($data);
        return back()->with('status','Property status updated.');
    }
}
