<?php
use Illuminate\\Database\\Migrations\\Migration;
use Illuminate\\Database\\Schema\\Blueprint;
use Illuminate\\Support\\Facades\\Schema;
return new class extends Migration {
 public function up(): void {
  Schema::create('properties', function(Blueprint $table) {
   $table->id(); $table->foreignId('agent_id')->nullable()->constrained('users')->nullOnDelete();
   $table->string('title',220); $table->text('description'); $table->string('property_type',80)->default('house');
   $table->enum('listing_type',['sale','rent']); $table->decimal('price',14,2)->nullable(); $table->char('currency',3)->default('ZAR');
   $table->string('address')->nullable(); $table->string('suburb',120)->nullable(); $table->string('city',120)->nullable();
   $table->unsignedSmallInteger('bedrooms')->default(0); $table->decimal('bathrooms',4,1)->default(0); $table->unsignedSmallInteger('parking_spaces')->default(0);
   $table->decimal('floor_size',10,2)->nullable(); $table->decimal('erf_size',10,2)->nullable(); $table->json('features')->nullable(); $table->json('image_urls')->nullable();
   $table->enum('status',['draft','pending_review','published','under_offer','rented','sold','archived'])->default('draft'); $table->timestamps();
   $table->index(['status','listing_type','city','suburb']);
  });
  Schema::create('enquiries', function(Blueprint $table) {
   $table->id(); $table->foreignId('user_id')->nullable()->constrained()->nullOnDelete(); $table->foreignId('property_id')->nullable()->constrained()->nullOnDelete();
   $table->string('full_name',160); $table->string('email'); $table->string('phone',40)->nullable(); $table->string('subject',220); $table->text('message');
   $table->enum('status',['new','reviewing','responded','closed'])->default('new'); $table->timestamps(); $table->index(['status','created_at']);
  });
  Schema::create('agent_applications', function(Blueprint $table) {
   $table->id(); $table->foreignId('user_id')->unique()->constrained()->cascadeOnDelete(); $table->string('agency_name',180)->default('');
   $table->string('registration_number',100)->nullable(); $table->enum('application_status',['pending','approved','rejected'])->default('pending'); $table->timestamps();
  });
  Schema::create('quotations', function(Blueprint $table) {
   $table->id(); $table->foreignId('user_id')->constrained()->cascadeOnDelete(); $table->foreignId('enquiry_id')->nullable()->constrained()->nullOnDelete();
   $table->string('reference')->unique()->nullable(); $table->enum('status',['draft','sent','accepted','declined','expired'])->default('draft');
   $table->decimal('total_amount',14,2)->nullable(); $table->char('currency',3)->default('ZAR'); $table->date('valid_until')->nullable(); $table->text('notes')->nullable(); $table->timestamps();
  });
  Schema::create('projects', function(Blueprint $table) {
   $table->id(); $table->foreignId('user_id')->constrained()->cascadeOnDelete(); $table->foreignId('enquiry_id')->nullable()->constrained()->nullOnDelete();
   $table->foreignId('quotation_id')->nullable()->constrained()->nullOnDelete(); $table->string('title',220); $table->text('description')->nullable();
   $table->enum('status',['planned','scheduled','in_progress','on_hold','completed','cancelled'])->default('planned'); $table->date('start_date')->nullable(); $table->date('target_end_date')->nullable(); $table->timestamps();
  });
  Schema::create('documents', function(Blueprint $table) {
   $table->id(); $table->foreignId('user_id')->constrained()->cascadeOnDelete(); $table->foreignId('project_id')->nullable()->constrained()->cascadeOnDelete();
   $table->foreignId('quotation_id')->nullable()->constrained()->cascadeOnDelete(); $table->string('file_name'); $table->string('storage_path'); $table->string('document_type',80)->default('other'); $table->timestamps();
  });
 }
 public function down(): void { foreach(['documents','projects','quotations','agent_applications','enquiries','properties'] as $table) Schema::dropIfExists($table); }
};
