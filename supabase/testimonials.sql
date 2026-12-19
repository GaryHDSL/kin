-- KIN / Core Webber client testimonials
-- Run this script in the Supabase SQL Editor for the project's connected database.
create table if not exists public.testimonials (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references auth.users(id) on delete cascade,
  display_name text not null check (char_length(display_name) between 1 and 80),
  project_title text not null default '',
  testimonial text not null check (char_length(testimonial) between 1 and 1500),
  project_url text,
  status text not null default 'pending' check (status in ('pending','approved','rejected')),
  created_at timestamptz not null default now()
);
alter table public.testimonials enable row level security;
drop policy if exists "Clients can view their own testimonials" on public.testimonials;
create policy "Clients can view their own testimonials" on public.testimonials
  for select to authenticated using (auth.uid() = client_id);
drop policy if exists "Clients can submit their own testimonials" on public.testimonials;
create policy "Clients can submit their own testimonials" on public.testimonials
  for insert to authenticated with check (auth.uid() = client_id and status = 'pending');
