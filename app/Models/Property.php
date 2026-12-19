<?php
namespace App\\Models;
use Illuminate\\Database\\Eloquent\\Model;
class Property extends Model
{
    protected $fillable = ['agent_id','title','description','property_type','listing_type','price','currency','address','suburb','city','bedrooms','bathrooms','parking_spaces','floor_size','erf_size','features','status','image_urls'];
    protected function casts(): array { return ['features'=>'array','image_urls'=>'array','price'=>'decimal:2','bathrooms'=>'decimal:1']; }
    public function agent() { return $this->belongsTo(User::class, 'agent_id'); }
    public function enquiries() { return $this->hasMany(Enquiry::class); }
}
