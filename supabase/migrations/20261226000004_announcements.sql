-- Short notices shown above the headline on the home page.
create table public.announcements (
  id uuid primary key default gen_random_uuid(),
  message text not null check (length(message) between 1 and 240),
  link_label text not null default '' check (length(link_label) <= 60),
  link_url text not null default '' check (link_url = '' or link_url ~ '^(https://|/)[^\s]*$'),
  starts_at timestamptz not null default now(),
  -- Empty means it stays until someone removes it.
  ends_at timestamptz,
  created_at timestamptz not null default now(),
  check (ends_at is null or ends_at > starts_at),
  check ((link_label = '') = (link_url = ''))
);

alter table public.announcements enable row level security;
revoke all on public.announcements from anon, authenticated;
grant select on public.announcements to anon, authenticated;
grant insert, update, delete on public.announcements to authenticated;

create policy "current or admin" on public.announcements for select to anon, authenticated
  using ((starts_at <= now() and (ends_at is null or ends_at > now())) or (select private.is_admin()));
create policy "admins insert" on public.announcements for insert to authenticated with check ((select private.is_admin()));
create policy "admins update" on public.announcements for update to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));
create policy "admins delete" on public.announcements for delete to authenticated using ((select private.is_admin()));
