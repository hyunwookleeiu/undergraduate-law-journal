-- Tables, access rules and PDF storage for the journal site.
-- Visitors can read published work. Only people in public.admins can change anything.
-- The next migration replaces the Google login set up here.

create schema if not exists private;
grant usage on schema private to anon, authenticated;

create table public.admins (
  email text primary key check (email = lower(trim(email)) and email like '%_@_%'),
  name text not null default '' check (length(name) <= 120),
  added_at timestamptz not null default now()
);

create function private.is_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1
    from auth.identities i
    join public.admins a on a.email = lower(i.identity_data ->> 'email')
    where i.user_id = (select auth.uid())
      and i.provider = 'google'
      and coalesce((i.identity_data ->> 'email_verified')::boolean, false)
  );
$$;
revoke all on function private.is_admin() from public;
grant execute on function private.is_admin() to anon, authenticated;

create table public.issues (
  id uuid primary key default gen_random_uuid(),
  volume int not null check (volume between 1 and 500),
  number int not null check (number between 1 and 20),
  term text not null check (length(term) between 1 and 40),
  year int not null check (year between 2000 and 2200),
  published boolean not null default false,
  created_at timestamptz not null default now(),
  unique (volume, number)
);

create table public.articles (
  id uuid primary key default gen_random_uuid(),
  issue_id uuid not null references public.issues (id) on delete restrict,
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  kind text not null default 'Article' check (length(kind) between 1 and 40),
  title text not null check (length(title) between 1 and 400),
  authors text[] not null check (cardinality(authors) >= 1),
  abstract text not null default '',
  topics text[] not null default '{}',
  first_page int check (first_page > 0),
  last_page int check (last_page >= first_page),
  pdf_path text,
  sort int not null default 0,
  published boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index articles_issue_id_idx on public.articles (issue_id);
create index articles_pdf_path_idx on public.articles (pdf_path);

create table public.posts (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  title text not null check (length(title) between 1 and 400),
  authors text[] not null check (cardinality(authors) >= 1),
  editor text not null default '',
  summary text not null default '',
  topics text[] not null default '{}',
  body text not null default '',
  published boolean not null default false,
  published_on date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.masthead_sections (
  id uuid primary key default gen_random_uuid(),
  title text not null check (length(title) between 1 and 120),
  empty_note text not null default '',
  sort int not null default 0
);

create table public.masthead_members (
  id uuid primary key default gen_random_uuid(),
  section_id uuid not null references public.masthead_sections (id) on delete cascade,
  name text not null check (length(name) between 1 and 120),
  role text not null default '',
  note text not null default '',
  sort int not null default 0
);
create index masthead_members_section_id_idx on public.masthead_members (section_id);

-- Exactly one row.
create table public.site_settings (
  id boolean primary key default true check (id),
  masthead_volume text not null default '',
  recruitment_term text not null default '',
  recruitment_open boolean not null default false,
  application_url text not null default '' check (application_url = '' or application_url like 'https://%'),
  recruitment_steps jsonb not null default '[]' check (jsonb_typeof(recruitment_steps) = 'array'),
  member_terms jsonb not null default '[]' check (jsonb_typeof(member_terms) = 'array'),
  citation_name text not null default ''
);

create function private.touch_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin new.updated_at := now(); return new; end $$;
create trigger articles_touch before update on public.articles
  for each row execute function private.touch_updated_at();
create trigger posts_touch before update on public.posts
  for each row execute function private.touch_updated_at();

-- Never let the last admin be removed, which would lock everyone out.
create function private.keep_one_admin() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.admins) then
    raise exception 'The site needs at least one admin.';
  end if;
  return null;
end $$;
create trigger admins_keep_one after delete on public.admins
  for each statement execute function private.keep_one_admin();

alter table public.admins enable row level security;
alter table public.issues enable row level security;
alter table public.articles enable row level security;
alter table public.posts enable row level security;
alter table public.masthead_sections enable row level security;
alter table public.masthead_members enable row level security;
alter table public.site_settings enable row level security;

revoke all on all tables in schema public from anon, authenticated;
grant select on public.issues, public.articles, public.posts, public.masthead_sections,
  public.masthead_members, public.site_settings to anon, authenticated;
grant insert, update, delete on public.issues, public.articles, public.posts,
  public.masthead_sections, public.masthead_members to authenticated;
grant update on public.site_settings to authenticated;
grant select, insert, delete on public.admins to authenticated;

create policy "read published or admin" on public.issues for select
  to anon, authenticated using (published or (select private.is_admin()));
create policy "read published or admin" on public.articles for select
  to anon, authenticated using (
    (published and exists (select 1 from public.issues i where i.id = issue_id and i.published))
    or (select private.is_admin()));
create policy "read published or admin" on public.posts for select
  to anon, authenticated using (published or (select private.is_admin()));
create policy "anyone reads" on public.masthead_sections for select to anon, authenticated using (true);
create policy "anyone reads" on public.masthead_members for select to anon, authenticated using (true);
create policy "anyone reads" on public.site_settings for select to anon, authenticated using (true);
create policy "admins read" on public.admins for select to authenticated using ((select private.is_admin()));
create policy "admins add" on public.admins for insert to authenticated with check ((select private.is_admin()));
create policy "admins remove" on public.admins for delete to authenticated using ((select private.is_admin()));
create policy "admins update" on public.site_settings for update to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));

do $$
declare t text;
begin
  foreach t in array array['issues', 'articles', 'posts', 'masthead_sections', 'masthead_members'] loop
    execute format('create policy "admins insert" on public.%I for insert to authenticated with check ((select private.is_admin()))', t);
    execute format('create policy "admins update" on public.%I for update to authenticated using ((select private.is_admin())) with check ((select private.is_admin()))', t);
    execute format('create policy "admins delete" on public.%I for delete to authenticated using ((select private.is_admin()))', t);
  end loop;
end $$;

-- Article PDFs live in a private bucket. A visitor can fetch one only if
-- it belongs to an article they are allowed to see.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('article-pdfs', 'article-pdfs', false, 20971520, array['application/pdf']);

create policy "read pdfs of visible articles" on storage.objects for select to anon, authenticated
  using (bucket_id = 'article-pdfs' and (
    exists (select 1 from public.articles a where a.pdf_path = storage.objects.name)
    or (select private.is_admin())));
create policy "admins upload pdfs" on storage.objects for insert to authenticated
  with check (bucket_id = 'article-pdfs' and (select private.is_admin()));
create policy "admins delete pdfs" on storage.objects for delete to authenticated
  using (bucket_id = 'article-pdfs' and (select private.is_admin()));
