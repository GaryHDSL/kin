<?php
namespace App\\Http\\Controllers;
use App\\Models\\Enquiry;
use App\\Models\\Property;
use Illuminate\\Http\\Request;
class EnquiryController extends Controller
{
    public function store(Request $request) {
        $data=$request->validate([
            'property_id'=>'nullable|exists:properties,id',
            'full_name'=>'nullable|required_without:name|string|max:160',
            'name'=>'nullable|required_without:full_name|string|max:160',
            'email'=>'required|email|max:254','phone'=>'nullable|string|max:40',
            'subject'=>'nullable|string|max:220','service'=>'nullable|string|max:180',
            'country'=>'nullable|string|max:100','project_location'=>'nullable|string|max:180','property_type'=>'nullable|string|max:80',
            'message'=>'required|string|max:5000'
        ]);
        if (!empty($data['property_id'])) abort_unless(Property::whereKey($data['property_id'])->where('status','published')->exists(),404);
        $fullName=$data['full_name']??$data['name'];
        $subject=$data['subject']??$data['service']??'General enquiry';
        $message=$data['message'];
        if (!empty($data['country'])) $message="Country: ".$data['country']."\\n".$message;
        if (!empty($data['project_location'])) $message="Project location: ".$data['project_location']."\\n".$message;
        if (!empty($data['property_type'])) $message="Property type: ".$data['property_type']."\\n".$message;
        Enquiry::create([
            'user_id'=>$request->user()?->id,'property_id'=>$data['property_id']??null,
            'full_name'=>$fullName,'email'=>$data['email'],'phone'=>$data['phone']??'',
            'subject'=>$subject,'message'=>$message,'status'=>'new'
        ]);
        return back()->with('status','Thank you. Your enquiry has been received.');
    }
}
