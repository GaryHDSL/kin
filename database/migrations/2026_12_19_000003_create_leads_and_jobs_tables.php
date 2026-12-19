<?php
use Illuminate\\Database\\Migrations\\Migration;
use Illuminate\\Database\\Schema\\Blueprint;
use Illuminate\\Support\\Facades\\Schema;
return new class extends Migration {
 public function up(): void {
  Schema::create('lead_accounts', function(Blueprint $table) {
   $table->id(); $table->foreignId('user_id')->unique()->constrained()->cascadeOnDelete();
   $table->enum('account_type',['service_provider','employer','job_seeker'])->default('service_provider');
   $table->string('display_name',100); $table->string('business_name',120)->nullable(); $table->string('phone',40)->nullable();
   $table->string('location',180)->nullable(); $table->json('services')->nullable(); $table->text('bio')->nullable();
   $table->boolean('is_active')->default(true); $table->timestamps();
  });
  Schema::create('job_posts', function(Blueprint $table) {
   $table->id(); $table->foreignId('owner_id')->constrained('users')->cascadeOnDelete();
   $table->string('title',140); $table->string('category',100); $table->text('description');
   $table->string('location',180)->nullable(); $table->string('employment_type',80)->nullable(); $table->string('budget',120)->nullable();
   $table->string('contact_email'); $table->enum('status',['open','closed','archived'])->default('open'); $table->timestamps();
   $table->index(['status','created_at']);
  });
  Schema::create('job_applications', function(Blueprint $table) {
   $table->id(); $table->foreignId('job_id')->constrained('job_posts')->cascadeOnDelete();
   $table->foreignId('applicant_id')->constrained('users')->cascadeOnDelete(); $table->text('cover_message');
   $table->timestamps(); $table->unique(['job_id','applicant_id']);
  });
  Schema::create('job_messages', function(Blueprint $table) {
   $table->id(); $table->foreignId('job_id')->nullable()->constrained('job_posts')->nullOnDelete();
   $table->foreignId('sender_id')->constrained('users')->cascadeOnDelete(); $table->foreignId('recipient_id')->constrained('users')->cascadeOnDelete();
   $table->text('body'); $table->timestamps(); $table->index(['sender_id','recipient_id','created_at']);
  });
 }
 public function down(): void { foreach(['job_messages','job_applications','job_posts','lead_accounts'] as $table) Schema::dropIfExists($table); }
};
