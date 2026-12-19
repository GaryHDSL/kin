<?php
namespace App\\Http\\Controllers;
use App\\Models\\Enquiry;
use Illuminate\\Http\\Request;
class EnquiryController extends Controller
{
    public function store(Request $request) {
        $data=$request->validate(['property_id'=>'nullable|exists:properties,id','full_name'=>'required|string|max:160','email'=>'required|email|max:254','phone'=>'nullable|string|max:40','subject'=>'required|string|max:220','message'=>'required|string|max:5000']);
        if ($request->user()) $data['user_id']=$request->user()->id;
        if (!empty($data['property_id'])) abort_unless(\App\\Models\\Property::whereKey($data['property_id'])->where('status','published')->exists(),404);
        Enquiry::create($data + ['status'=>'new']);
        return back()->with('status','Thank you. Your enquiry has been received.');
    }
}
