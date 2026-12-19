<?php
namespace Database\\Seeders;
use App\\Models\\User;
use Illuminate\\Database\\Seeder;
use Illuminate\\Support\\Facades\\Hash;
class KinAdminSeeder extends Seeder
{
 public function run(): void {
  $email=env('KIN_ADMIN_EMAIL'); $password=env('KIN_ADMIN_PASSWORD');
  if (!$email || !$password) throw new \\RuntimeException('Set KIN_ADMIN_EMAIL and KIN_ADMIN_PASSWORD in the server environment before running this seeder.');
  User::updateOrCreate(['email'=>$email],[
   'name'=>env('KIN_ADMIN_NAME','KIN Administrator'),'password'=>Hash::make($password),
   'role'=>'admin','status'=>'active','email_verified_at'=>now()
  ]);
 }
}
