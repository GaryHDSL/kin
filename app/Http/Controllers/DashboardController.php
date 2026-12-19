<?php
namespace App\\Http\\Controllers;
use Illuminate\\Http\\Request;
use Illuminate\\Support\\Facades\\DB;
class DashboardController extends Controller
{
    public function client(Request $request) {
        $enquiries=$request->user()->enquiries()->with('property')->latest()->get();
        return view('dashboards.client',compact('enquiries'));
    }
    public function agent(Request $request) {
        abort_unless($request->user()->isAgent(),403);
        $properties=$request->user()->properties()->latest()->get();
        return view('dashboards.agent',compact('properties'));
    }
    public function applyAgent(Request $request) {
        $data=$request->validate(['agency_name'=>'required|string|max:180','registration_number'=>'nullable|string|max:100']);
        DB::table('agent_applications')->updateOrInsert(['user_id'=>$request->user()->id],$data+['application_status'=>'pending','created_at'=>now()]);
        return back()->with('status','Your agent application has been submitted for review.');
    }
    public function admin(Request $request) {
        abort_unless($request->user()->isAdmin(),403);
        $properties=\App\\Models\\Property::latest()->paginate(20);
        $enquiries=\App\\Models\\Enquiry::latest()->paginate(20);
        return view('dashboards.admin',compact('properties','enquiries'));
    }
}
