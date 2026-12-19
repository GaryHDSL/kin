<?php
namespace Tests\\Feature;
use App\\Models\\Property;
use Illuminate\\Foundation\\Testing\\RefreshDatabase;
use Tests\\TestCase;
class KinPortalTest extends TestCase
{
    use RefreshDatabase;

    public function test_homepage_and_login_page_render(): void
    {
        $this->get('/')->assertOk()->assertSee('Find a property');
        $this->get('/client-login.html')->assertOk()->assertSee('Client Login');
    }

    public function test_guest_is_redirected_from_client_dashboard(): void
    {
        $this->get('/client-dashboard.html')->assertRedirect('/client-login.html');
    }

    public function test_client_can_register(): void
    {
        $response=$this->post('/register',[
            'name'=>'Test Client','email'=>'client@example.test','phone'=>'0123456789',
            'password'=>'StrongPass123!','password_confirmation'=>'StrongPass123!'
        ]);
        $response->assertRedirect('/client-dashboard.html');
        $this->assertDatabaseHas('users',['email'=>'client@example.test','role'=>'client','status'=>'active']);
    }

    public function test_public_search_returns_only_published_properties(): void
    {
        Property::create(['title'=>'Published Home','description'=>'Verified listing','property_type'=>'House','listing_type'=>'sale','price'=>1250000,'currency'=>'ZAR','status'=>'published']);
        Property::create(['title'=>'Draft Home','description'=>'Not public','property_type'=>'House','listing_type'=>'sale','status'=>'draft']);
        $this->getJson('/api/properties?listing_type=sale')
            ->assertOk()->assertJsonCount(1,'properties')->assertJsonPath('properties.0.title','Published Home');
    }

    public function test_health_endpoint_confirms_database_connection(): void
    {
        $this->getJson('/health')->assertOk()->assertJsonPath('ok',true)->assertJsonPath('database','connected');
    }
}
