<?php
use Illuminate\\Support\\Facades\\Route;
use App\\Http\\Controllers\\AuthController;
use App\\Http\\Controllers\\PropertyController;
use App\\Http\\Controllers\\EnquiryController;
use App\\Http\\Controllers\\DashboardController;
use App\\Http\\Controllers\\LeadJobController;
use App\\Http\\Controllers\\HealthController;

Route::get('/health', HealthController::class)->name('health');
Route::get('/', [PropertyController::class, 'home'])->name('home');
Route::get('/properties', [PropertyController::class, 'index'])->name('properties.index');
Route::get('/api/properties', [PropertyController::class, 'apiIndex'])->name('api.properties');
Route::get('/properties/{property}', [PropertyController::class, 'show'])->name('properties.show');
Route::redirect('/index.html', '/');
Route::redirect('/properties-sale.html', '/properties?listing_type=sale');
Route::redirect('/properties-rent.html', '/properties?listing_type=rent');
Route::redirect('/reset-password.html', '/forgot-password');
Route::post('/enquiries', [EnquiryController::class, 'store'])->middleware('throttle:10,1')->name('enquiries.store');

Route::middleware('guest')->group(function () {
    Route::get('/client-login.html', [AuthController::class, 'loginForm'])->name('login');
    Route::get('/login', [AuthController::class, 'loginForm']);
    Route::post('/login', [AuthController::class, 'login'])->middleware('throttle:6,1')->name('login.store');
    Route::get('/client-register.html', [AuthController::class, 'registerForm'])->name('register');
    Route::get('/register', [AuthController::class, 'registerForm']);
    Route::post('/register', [AuthController::class, 'register'])->middleware('throttle:5,1')->name('register.store');
    Route::get('/forgot-password', [AuthController::class, 'forgotForm'])->name('password.request');
    Route::post('/forgot-password', [AuthController::class, 'sendReset'])->middleware('throttle:5,1')->name('password.email');
    Route::get('/reset-password/{token}', [AuthController::class, 'resetForm'])->name('password.reset');
    Route::post('/reset-password', [AuthController::class, 'reset'])->name('password.update');
});

Route::middleware('auth')->group(function () {
    Route::post('/logout', [AuthController::class, 'logout'])->name('logout');
    Route::view('/leads-jobs.html','pages.leads-jobs')->name('leads.jobs');
    Route::get('/api/leads-jobs/profile',[LeadJobController::class,'profile']);
    Route::post('/api/leads-jobs/profile',[LeadJobController::class,'saveProfile']);
    Route::get('/api/leads',[LeadJobController::class,'leads']);
    Route::get('/api/job-posts',[LeadJobController::class,'jobs']);
    Route::post('/api/job-posts',[LeadJobController::class,'createJob']);
    Route::post('/api/job-posts/{job}/apply',[LeadJobController::class,'apply']);
    Route::get('/api/leads-jobs/messages',[LeadJobController::class,'messages']);
    Route::post('/api/leads-jobs/messages',[LeadJobController::class,'sendMessage']);
    Route::get('/client-dashboard.html', [DashboardController::class, 'client'])->name('client.dashboard');
    Route::get('/agent-dashboard.html', [DashboardController::class, 'agent'])->name('agent.dashboard');
    Route::view('/agent-register.html', 'pages.agent-register')->name('agent.register');
    Route::post('/admin/agents/{user}/approve', [DashboardController::class, 'approveAgent'])->middleware('can:manage-kin')->name('admin.agents.approve');
    Route::post('/admin/properties/{property}/status', [DashboardController::class, 'updatePropertyStatus'])->middleware('can:manage-kin')->name('admin.properties.status');
    Route::post('/agent/apply', [DashboardController::class, 'applyAgent'])->name('agent.apply');
    Route::post('/agent/properties', [PropertyController::class, 'store'])->name('agent.properties.store');
    Route::get('/admin', [DashboardController::class, 'admin'])->middleware('can:manage-kin')->name('admin.dashboard');
});

$pageMap = [
 'about'=>'about','agricultural-machinery'=>'agricultural-machinery',
 'chicken-nesting-houses'=>'chicken-nesting-houses','construction'=>'construction',
 'contact'=>'contact','fishing-dams'=>'fishing-dams',
 'livestock-farming'=>'livestock-farming','modern-homes'=>'modern-homes',
 'modern-house'=>'modern-house','renovations'=>'renovations',
 'sell'=>'sell','property-detail'=>'property-detail'
];
foreach ($pageMap as $slug=>$view) Route::view('/'.$slug.'.html','pages.'.$view)->name('page.'.$slug);

