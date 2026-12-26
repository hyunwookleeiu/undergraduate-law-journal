-- Admins sign in with an email and password instead of Google.
-- Each admin is tied to one account, so signing up elsewhere never grants access.

drop table public.admins cascade;

create table public.admins (
  user_id uuid primary key references auth.users (id) on delete cascade,
  email text not null unique,
  name text not null default '' check (length(name) <= 120),
  -- True until the person replaces the temporary password they were given.
  must_change_password boolean not null default true,
  added_at timestamptz not null default now()
);

create or replace function private.is_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.admins where user_id = (select auth.uid()));
$$;

create trigger admins_keep_one after delete on public.admins
  for each statement execute function private.keep_one_admin();

alter table public.admins enable row level security;
revoke all on public.admins from anon, authenticated;
grant select, update (must_change_password) on public.admins to authenticated;
grant select, insert, update, delete on public.admins to service_role;

create policy "admins read" on public.admins for select to authenticated
  using ((select private.is_admin()));
-- Accounts are created and removed only by the "admins" Edge Function.
create policy "finish own password change" on public.admins for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()) and not must_change_password);
