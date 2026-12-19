<?php
namespace App\\Models;
use Illuminate\\Database\\Eloquent\\Factories\\HasFactory;
use Illuminate\\Foundation\\Auth\\User as Authenticatable;
use Illuminate\\Notifications\\Notifiable;
class User extends Authenticatable
{
    use HasFactory, Notifiable;
    protected $fillable = ['name','email','phone','password','role','status'];
    protected $hidden = ['password','remember_token'];
    protected function casts(): array { return ['email_verified_at'=>'datetime','password'=>'hashed']; }
    public function properties() { return $this->hasMany(Property::class, 'agent_id'); }
    public function enquiries() { return $this->hasMany(Enquiry::class); }
    public function isAdmin(): bool { return in_array($this->role, ['admin','staff'], true); }
    public function isAgent(): bool { return $this->role === 'agent'; }
}
