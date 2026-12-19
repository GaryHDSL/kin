<?php
namespace App\\Http\\Controllers;
use App\\Models\\User;
use Illuminate\\Http\\Request;
use Illuminate\\Support\\Facades\\Auth;
use Illuminate\\Support\\Facades\\Password;
use Illuminate\\Support\\Facades\\Hash;
use Illuminate\\Auth\\Events\\PasswordReset;
use Illuminate\\Support\\Str;
class AuthController extends Controller
{
    public function loginForm() { return view('auth.login'); }
    public function registerForm() { return view('auth.register'); }
    public function login(Request $request) {
        $credentials = $request->validate(['email'=>'required|email','password'=>'required|string']);
        if (!Auth::attempt($credentials + ['status' => 'active'], $request->boolean('remember'))) return back()->withErrors(['email'=>'The supplied login details are incorrect.'])->onlyInput('email');
        $request->session()->regenerate();
        return redirect()->intended(route('client.dashboard'));
    }
    public function register(Request $request) {
        $data = $request->validate(['name'=>'required|string|max:160','email'=>'required|email|max:254|unique:users,email','phone'=>'nullable|string|max:40','password'=>'required|string|min:10|confirmed']);
        $user = User::create(['name'=>$data['name'],'email'=>$data['email'],'phone'=>$data['phone'] ?? '', 'password'=>$data['password'],'role'=>'client','status'=>'active']);
        Auth::login($user);
        $request->session()->regenerate();
        return redirect()->route('client.dashboard');
    }
    public function logout(Request $request) {
        Auth::logout(); $request->session()->invalidate(); $request->session()->regenerateToken();
        return redirect()->route('home');
    }
    public function forgotForm() { return view('auth.forgot-password'); }
    public function sendReset(Request $request) {
        $request->validate(['email'=>'required|email']);
        $status = Password::sendResetLink($request->only('email'));
        return $status === Password::RESET_LINK_SENT ? back()->with('status', __($status)) : back()->withErrors(['email'=>__($status)]);
    }
    public function resetForm(string $token) { return view('auth.reset-password', ['token'=>$token,'email'=>request('email')]); }
    public function reset(Request $request) {
        $data = $request->validate(['token'=>'required','email'=>'required|email','password'=>'required|string|min:10|confirmed']);
        $status = Password::reset($data, function (User $user, string $password) {
            $user->forceFill(['password'=>Hash::make($password),'remember_token'=>Str::random(60)])->save();
            event(new PasswordReset($user));
        });
        return $status === Password::PASSWORD_RESET ? redirect()->route('login')->with('status', __($status)) : back()->withErrors(['email'=>__($status)]);
    }
}
