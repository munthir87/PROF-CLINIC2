-- Run in Supabase SQL Editor. Supabase Auth stores password hashes; never store passwords yourself.
create extension if not exists pgcrypto;
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  username text not null unique check (char_length(username) between 3 and 40),
  email text not null,
  preferred_language text not null default 'en' check (preferred_language in ('en','ar')),
  role text not null default 'user' check (role in ('user','admin')),
  created_at timestamptz not null default now()
);
create table if not exists public.tickets (
  id uuid primary key default gen_random_uuid(),
  ticket_number bigint generated always as identity unique,
  created_by uuid not null references public.profiles(id) on delete restrict,
  subject text not null check (char_length(subject) between 3 and 160),
  category text not null,
  description text not null check (char_length(description) between 10 and 10000),
  priority text not null default 'Medium' check (priority in ('Low','Medium','High','Urgent')),
  status text not null default 'Open' check (status in ('Open','In Progress','Waiting for User','Resolved','Closed')),
  admin_note text,
  assigned_to uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists tickets_created_by_idx on public.tickets(created_by);
create index if not exists tickets_status_idx on public.tickets(status);
create or replace function public.handle_new_user() returns trigger language plpgsql security definer set search_path=public as $$
begin
  insert into public.profiles(id,username,email,preferred_language)
  values(new.id,
    coalesce(nullif(new.raw_user_meta_data->>'username',''),split_part(new.email,'@',1)),
    new.email,
    case when new.raw_user_meta_data->>'preferred_language'='ar' then 'ar' else 'en' end);
  return new;
exception when unique_violation then
  raise exception 'Username already exists. Choose another username.';
end; $$;
drop trigger if exists on_auth_user_created_profile on auth.users;
create trigger on_auth_user_created_profile after insert on auth.users for each row execute procedure public.handle_new_user();
create or replace function public.touch_ticket_updated_at() returns trigger language plpgsql as $$ begin new.updated_at=now(); return new; end; $$;
drop trigger if exists tickets_touch_updated_at on public.tickets;
create trigger tickets_touch_updated_at before update on public.tickets for each row execute procedure public.touch_ticket_updated_at();

alter table public.profiles enable row level security;
alter table public.tickets enable row level security;
create or replace function public.is_helpdesk_admin() returns boolean language sql stable security definer set search_path=public as $$
  select exists(select 1 from public.profiles where id=auth.uid() and role='admin');
$$;
revoke all on function public.is_helpdesk_admin() from public;
grant execute on function public.is_helpdesk_admin() to authenticated;
-- Role is only editable by admins; users can update their own display language and username only.
drop policy if exists "profile self or admin read" on public.profiles;
create policy "profile self or admin read" on public.profiles for select to authenticated using (id=auth.uid() or public.is_helpdesk_admin());
drop policy if exists "profile self update safe fields" on public.profiles;
create policy "profile self update safe fields" on public.profiles for update to authenticated using(id=auth.uid()) with check(id=auth.uid());
revoke update on public.profiles from authenticated;
grant update(username, preferred_language) on public.profiles to authenticated;
drop policy if exists "ticket owner or admin read" on public.tickets;
create policy "ticket owner or admin read" on public.tickets for select to authenticated using(created_by=auth.uid() or public.is_helpdesk_admin());
drop policy if exists "employee creates own ticket" on public.tickets;
create policy "employee creates own ticket" on public.tickets for insert to authenticated with check(created_by=auth.uid());
drop policy if exists "admin updates tickets" on public.tickets;
create policy "admin updates tickets" on public.tickets for update to authenticated using(public.is_helpdesk_admin()) with check(public.is_helpdesk_admin());
-- No employee delete policy: ticket history is retained for IT audit.
-- Enforce employee-only ticket creation even if a client sends extra columns.
create or replace function public.guard_employee_ticket_insert() returns trigger language plpgsql security definer set search_path=public as $$
begin
  new.status := 'Open';
  new.admin_note := null;
  new.assigned_to := null;
  return new;
end; $$;
drop trigger if exists tickets_guard_employee_insert on public.tickets;
create trigger tickets_guard_employee_insert before insert on public.tickets for each row execute procedure public.guard_employee_ticket_insert();

-- Allow authenticated administrators to permanently delete tickets from the admin console.
drop policy if exists "admin deletes tickets" on public.tickets;
create policy "admin deletes tickets" on public.tickets for delete to authenticated using (public.is_helpdesk_admin());
grant delete on public.tickets to authenticated;
