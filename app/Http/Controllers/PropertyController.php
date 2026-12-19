<?php
namespace App\\Http\\Controllers;
use App\\Models\\Property;
use Illuminate\\Http\\Request;
class PropertyController extends Controller
{
    public function home() {
        $properties = Property::where('status','published')->latest()->limit(12)->get();
        return view('pages.index', compact('properties'));
    }
    public function apiIndex(Request $request) {
        $query = Property::where('status','published');
        $listing = $request->input('listing_type', $request->input('listing'));
        if (in_array($listing, ['sale','rent'], true)) $query->where('listing_type',$listing);
        if ($request->filled('location')) $query->where(function($q) use ($request) {
            $term = '%'.$request->string('location')->toString().'%';
            $q->where('suburb','like',$term)->orWhere('city','like',$term)->orWhere('address','like',$term);
        });
        if ($request->filled('property_type')) $query->where('property_type',$request->input('property_type'));
        if ($request->filled('min_price')) $query->where('price','>=',$request->input('min_price'));
        if ($request->filled('max_price')) $query->where('price','<=',$request->input('max_price'));
        if ($request->filled('bedrooms')) $query->where('bedrooms','>=',$request->input('bedrooms'));
        return response()->json(['ok'=>true,'properties'=>$query->latest()->limit(100)->get()]);
    }
    public function index(Request $request) {
        $query = Property::where('status','published');
        foreach (['listing_type','property_type','city','suburb'] as $field) if ($request->filled($field)) $query->where($field, $request->input($field));
        if ($request->filled('min_price')) $query->where('price','>=',$request->input('min_price'));
        if ($request->filled('max_price')) $query->where('price','<=',$request->input('max_price'));
        if ($request->filled('bedrooms')) $query->where('bedrooms','>=',$request->input('bedrooms'));
        $properties = $query->latest()->paginate(12)->withQueryString();
        return view('properties.index', compact('properties'));
    }
    public function show(Property $property) {
        abort_unless($property->status === 'published', 404);
        return view('properties.show', compact('property'));
    }
    public function store(Request $request) {
        abort_unless($request->user()->isAgent(), 403);
        $data = $request->validate([
            'title'=>'required|string|max:220','description'=>'required|string',
            'listing_type'=>'required|in:sale,rent','property_type'=>'required|string|max:80',
            'price'=>'nullable|numeric|min:0','address'=>'nullable|string|max:255',
            'suburb'=>'nullable|string|max:120','city'=>'nullable|string|max:120',
            'bedrooms'=>'nullable|integer|min:0|max:50','bathrooms'=>'nullable|numeric|min:0|max:50',
            'parking_spaces'=>'nullable|integer|min:0|max:50','image_urls'=>'nullable|array|max:12',
            'image_urls.*'=>'url|max:2048'
        ]);
        $data['agent_id']=$request->user()->id; $data['status']='pending_review'; $data['currency']='ZAR';
        Property::create($data);
        return back()->with('status','Your property was submitted for review.');
    }
}