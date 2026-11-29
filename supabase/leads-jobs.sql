-- KIN Leads & Jobs workspace
-- Run once in the connected Supabase project's SQL Editor.
create table if not exists public.lead_accounts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references auth.users(id) on delete cascade,
  account_type text not null check (account_type in ('service_provider','employer','job_seeker')),
  display_name text not null check (char_length(display_name) between 2 and 100),
  business_name text not null default '',
  phone text not null default '',
  location text not null default '',
  services text[] not null default '{}',
  bio text not null default '',
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table if not exists public.job_posts (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  title text not null check (char_length(title) between 5 and 140),
  category text not null default 'General',
  description text not null check (char_length(description) between 20 and 5000),
  location text not null default '',
  employment_type text not null default 'Contract',
  budget text not null default '',
  contact_email text not null default '',
  status text not null default 'open' check (status in ('open','closed','filled')),
  created_at timestamptz not null default now()
);
create table if not exists public.job_applications (
  id uuid primary key default gen_random_uuid(),
  job_id uuid not null references public.job_posts(id) on delete cascade,
  applicant_id uuid not null references auth.users(id) on delete cascade,
  cover_message text not null check (char_length(cover_message) between 10 and 2000),
  status text not null default 'submitted' check (status in ('submitted','reviewing','shortlisted','declined','accepted')),
  created_at timestamptz not null default now(),
  unique(job_id, applicant_id)
);
create table if not exists public.job_messages (
  id uuid primary key default gen_random_uuid(),
  job_id uuid references public.job_posts(id) on delete set null,
  sender_id uuid not null references auth.users(id) on delete cascade,
  recipient_id uuid not null references auth.users(id) on delete cascade,
  body text not null check (char_length(body) between 1 and 3000),
  created_at timestamptz not null default now(),
  constraint job_messages_no_self check (sender_id <> recipient_id)
);
create index if not exists job_posts_status_created_idx on public.job_posts(status, created_at desc);
create index if not exists job_applications_job_idx on public.job_applications(job_id, created_at desc);
create index if not exists job_messages_participants_idx on public.job_messages(sender_id, recipient_id, created_at desc);

alter table public.lead_accounts enable row level security;
alter table public.job_posts enable row level security;
alter table public.job_applications enable row level security;
alter table public.job_messages enable row level security;

drop policy if exists "Active lead accounts are public" on public.lead_accounts;
create policy "Active lead accounts are public" on public.lead_accounts for select using (is_active = true or auth.uid() = user_id);
drop policy if exists "Users manage own lead account" on public.lead_accounts;
create policy "Users manage own lead account" on public.lead_accounts for all to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "Open jobs are public" on public.job_posts;
create policy "Open jobs are public" on public.job_posts for select using (status = 'open' or auth.uid() = owner_id);
drop policy if exists "Signed in users can post jobs" on public.job_posts;
create policy "Signed in users can post jobs" on public.job_posts for insert to authenticated with check (auth.uid() = owner_id);
drop policy if exists "Owners update their jobs" on public.job_posts;
create policy "Owners update their jobs" on public.job_posts for update to authenticated using (auth.uid() = owner_id) with check (auth.uid() = owner_id);

drop policy if exists "Applicants and job owners view applications" on public.job_applications;
create policy "Applicants and job owners view applications" on public.job_applications for select to authenticated using (
  auth.uid() = applicant_id or exists (select 1 from public.job_posts j where j.id = job_id and j.owner_id = auth.uid())
);
drop policy if exists "Users apply to open jobs" on public.job_applications;
create policy "Users apply to open jobs" on public.job_applications for insert to authenticated with check (
  auth.uid() = applicant_id and exists (select 1 from public.job_posts j where j.id = job_id and j.status = 'open' and j.owner_id <> auth.uid())
);

drop policy if exists "Message participants can read" on public.job_messages;
create policy "Message participants can read" on public.job_messages for select to authenticated using (auth.uid() = sender_id or auth.uid() = recipient_id);
drop policy if exists "Send messages to job contacts" on public.job_messages;
create policy "Send messages to job contacts" on public.job_messages for insert to authenticated with check (
  auth.uid() = sender_id and sender_id <> recipient_id and
  (job_id is null or exists (
    select 1 from public.job_posts j where j.id = job_id and
    (j.owner_id = sender_id or j.owner_id = recipient_id)
  ))
);
