-- Membership applications: editable cycles, sealed reviews and automatic deletion.
-- Visitors can read a published cycle and its questions, nothing else. Applications
-- arrive only through the "applications" Edge Function.

create table public.application_cycles (
  id uuid primary key default gen_random_uuid(),
  title text not null check (length(title) between 1 and 80),
  intro text not null default '',
  opens_at timestamptz not null,
  closes_at timestamptz not null,
  review_due_at timestamptz not null,
  -- Off while the form is being written. The form then opens and closes by date.
  ready boolean not null default false,
  returning_enabled boolean not null default true,
  results_unlocked_at timestamptz,
  purged_at timestamptz,
  checked_at timestamptz,
  created_at timestamptz not null default now(),
  check (opens_at < closes_at),
  check (closes_at < review_due_at)
);

create table public.cycle_questions (
  id uuid primary key default gen_random_uuid(),
  cycle_id uuid not null references public.application_cycles (id) on delete cascade,
  sort int not null default 0,
  kind text not null check (kind in ('short', 'long', 'single', 'multiple', 'ranked', 'file', 'agree')),
  label text not null check (length(label) between 1 and 500),
  help text not null default '',
  required boolean not null default true,
  options text[] not null default '{}',
  word_limit int check (word_limit between 1 and 5000),
  returning_mode text not null default 'ask' check (returning_mode in ('ask', 'optional', 'hide')),
  check (kind not in ('single', 'multiple', 'ranked') or cardinality(options) >= 2)
);
create index cycle_questions_cycle_id_idx on public.cycle_questions (cycle_id);

create table public.cycle_criteria (
  id uuid primary key default gen_random_uuid(),
  cycle_id uuid not null references public.application_cycles (id) on delete cascade,
  sort int not null default 0,
  name text not null check (length(name) between 1 and 200),
  -- What each score means, from 1 to 5.
  levels text[] not null default '{"","","","",""}' check (cardinality(levels) = 5)
);
create index cycle_criteria_cycle_id_idx on public.cycle_criteria (cycle_id);

create table public.applications (
  id uuid primary key default gen_random_uuid(),
  cycle_id uuid not null references public.application_cycles (id) on delete restrict,
  name text not null check (length(name) between 1 and 200),
  email text not null default '',
  is_returning boolean not null default false,
  answers jsonb not null default '{}',
  decision text check (decision in ('accepted', 'waitlisted', 'declined')),
  submitted_at timestamptz not null default now()
);
create index applications_cycle_id_idx on public.applications (cycle_id);

-- Fixed when applications close. People keep their place even if their account is
-- removed, so removing someone can't be used to unlock results early.
create table public.cycle_reviewers (
  cycle_id uuid not null references public.application_cycles (id) on delete cascade,
  user_id uuid not null,
  name text not null,
  dropped boolean not null default false,
  dropped_at timestamptz,
  dropped_by text,
  primary key (cycle_id, user_id)
);

create table public.reviews (
  application_id uuid not null references public.applications (id) on delete cascade,
  reviewer_id uuid not null,
  cycle_id uuid not null references public.application_cycles (id) on delete cascade,
  sitting_out boolean not null default false,
  scores jsonb not null default '{}',
  comment text not null default '' check (length(comment) <= 5000),
  updated_at timestamptz not null default now(),
  primary key (application_id, reviewer_id)
);
create index reviews_cycle_id_idx on public.reviews (cycle_id);

-- Says that a review is done, never what it says. This is all other reviewers can see.
create table public.review_marks (
  application_id uuid not null references public.applications (id) on delete cascade,
  reviewer_id uuid not null,
  cycle_id uuid not null references public.application_cycles (id) on delete cascade,
  primary key (application_id, reviewer_id)
);
create index review_marks_cycle_id_idx on public.review_marks (cycle_id);

-- Slows down anyone flooding the form. Holds scrambled addresses for a day.
create table public.application_attempts (
  id bigint generated always as identity primary key,
  source text not null,
  at timestamptz not null default now()
);
create index application_attempts_source_idx on public.application_attempts (source, at);

/* Results unlock once, when every remaining reviewer has finished every application. */
create function private.try_unlock(target uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  -- One at a time, so two last reviews saved together can't both miss each other.
  perform 1 from public.application_cycles
    where id = target and results_unlocked_at is null and purged_at is null and closes_at < now()
    for update;
  if not found then return; end if;
  if not exists (select 1 from public.applications where cycle_id = target) then return; end if;
  if not exists (select 1 from public.cycle_reviewers where cycle_id = target and not dropped) then return; end if;
  if exists (
    select 1
    from public.applications a
    join public.cycle_reviewers r on r.cycle_id = a.cycle_id and not r.dropped
    left join public.review_marks m on m.application_id = a.id and m.reviewer_id = r.user_id
    where a.cycle_id = target and m.application_id is null
  ) then return; end if;
  update public.application_cycles set results_unlocked_at = now() where id = target;
end $$;

create function private.is_unlocked(target uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.application_cycles where id = target and results_unlocked_at is not null);
$$;
grant execute on function private.is_unlocked(uuid) to authenticated;

/* Cycles */
create function private.guard_cycle() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'DELETE' then
    if exists (select 1 from public.applications where cycle_id = old.id) then
      raise exception 'People have applied, so this cycle can’t be deleted.';
    end if;
    return old;
  end if;
  if new.ready and not old.ready
    and not exists (select 1 from public.cycle_criteria where cycle_id = new.id) then
    raise exception 'Add at least one rubric criterion before publishing the form.';
  end if;
  if exists (select 1 from public.applications where cycle_id = new.id) then
    if old.ready and not new.ready then
      raise exception 'People have already applied, so the form can’t go back to a draft. Change the closing time instead.';
    end if;
    if new.returning_enabled <> old.returning_enabled then
      raise exception 'People have already applied, so the returning member setting is locked.';
    end if;
    if new.review_due_at < old.review_due_at then
      raise exception 'The review deadline can only move later once people have applied.';
    end if;
  end if;
  if old.results_unlocked_at is not null and (new.opens_at, new.closes_at, new.review_due_at)
    is distinct from (old.opens_at, old.closes_at, old.review_due_at) then
    raise exception 'Results are out, so the dates are locked.';
  end if;
  return new;
end $$;
create trigger cycles_guard before update or delete on public.application_cycles
  for each row execute function private.guard_cycle();

create function private.after_cycle() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    insert into public.cycle_reviewers (cycle_id, user_id, name)
      select new.id, user_id, coalesce(nullif(name, ''), email) from public.admins;
  else
    perform private.try_unlock(new.id);
  end if;
  return null;
end $$;
create trigger cycles_after after insert or update on public.application_cycles
  for each row execute function private.after_cycle();

/* Every admin is a reviewer until applications close. After that the list is fixed. */
create function private.sync_reviewers() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    insert into public.cycle_reviewers (cycle_id, user_id, name)
      select id, new.user_id, coalesce(nullif(new.name, ''), new.email)
      from public.application_cycles where closes_at > now()
      on conflict do nothing;
  else
    delete from public.cycle_reviewers r using public.application_cycles c
      where r.user_id = old.user_id and c.id = r.cycle_id and c.closes_at > now();
  end if;
  return null;
end $$;
create trigger admins_sync_reviewers after insert or delete on public.admins
  for each row execute function private.sync_reviewers();

/* Questions lock at the first application, and the rubric at the first review. */
create function private.guard_question() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if exists (select 1 from public.applications where cycle_id = coalesce(new.cycle_id, old.cycle_id)) then
    if tg_op <> 'UPDATE' then
      raise exception 'People have already applied, so questions can’t be added or removed.';
    end if;
    if (new.cycle_id, new.kind, new.required, new.options, new.word_limit, new.returning_mode)
      is distinct from (old.cycle_id, old.kind, old.required, old.options, old.word_limit, old.returning_mode) then
      raise exception 'People have already applied, so only the wording and order of questions can change.';
    end if;
  end if;
  return coalesce(new, old);
end $$;
create trigger questions_guard before insert or update or delete on public.cycle_questions
  for each row execute function private.guard_question();

create function private.guard_criterion() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if exists (select 1 from public.review_marks where cycle_id = coalesce(new.cycle_id, old.cycle_id))
    and (tg_op <> 'UPDATE' or new is distinct from old) then
    raise exception 'Reviewing has started, so the rubric is locked.';
  end if;
  return coalesce(new, old);
end $$;
create trigger criteria_guard before insert or update or delete on public.cycle_criteria
  for each row execute function private.guard_criterion();

/* Applications */
create function private.guard_application() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.application_cycles
    where id = new.cycle_id and ready and now() between opens_at and closes_at) then
    raise exception 'Applications are closed.';
  end if;
  return new;
end $$;
create trigger applications_guard before insert on public.applications
  for each row execute function private.guard_application();

create function private.after_application_delete() returns trigger
language plpgsql security definer set search_path = '' as $$
begin perform private.try_unlock(old.cycle_id); return null; end $$;
create trigger applications_after_delete after delete on public.applications
  for each row execute function private.after_application_delete();

/* Reviews */
create function private.guard_review() returns trigger
language plpgsql security definer set search_path = '' as $$
declare wanted uuid; score text;
begin
  select cycle_id into wanted from public.applications where id = new.application_id;
  if wanted is distinct from new.cycle_id then raise exception 'That application isn’t in this cycle.'; end if;
  perform 1 from public.application_cycles where id = wanted and results_unlocked_at is null and purged_at is null for share;
  if not found then raise exception 'Results are out, so scores can’t change.'; end if;
  if not exists (select 1 from public.cycle_reviewers
    where cycle_id = wanted and user_id = new.reviewer_id and not dropped) then
    raise exception 'You aren’t a reviewer for this cycle.';
  end if;
  if new.sitting_out then
    new.scores := '{}';
  else
    for wanted in select id from public.cycle_criteria where cycle_id = new.cycle_id loop
      score := new.scores ->> wanted::text;
      if score is null or score !~ '^[1-5]$' then raise exception 'Score every part of the rubric from 1 to 5.'; end if;
    end loop;
    select coalesce(jsonb_object_agg(id::text, (new.scores ->> id::text)::int), '{}') into new.scores
      from public.cycle_criteria where cycle_id = new.cycle_id;
  end if;
  new.updated_at := now();
  return new;
end $$;
create trigger reviews_guard before insert or update on public.reviews
  for each row execute function private.guard_review();

create function private.after_review() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.review_marks (application_id, reviewer_id, cycle_id)
    values (new.application_id, new.reviewer_id, new.cycle_id) on conflict do nothing;
  perform private.try_unlock(new.cycle_id);
  return null;
end $$;
create trigger reviews_after after insert or update on public.reviews
  for each row execute function private.after_review();

/* Dropping a reviewer: only after the deadline, only if unfinished, and always on record. */
create function private.guard_drop() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if old.dropped then raise exception 'That reviewer was already dropped.'; end if;
  if not new.dropped then return old; end if;
  if not exists (select 1 from public.application_cycles
    where id = old.cycle_id and review_due_at < now() and results_unlocked_at is null and purged_at is null) then
    raise exception 'Reviewers can only be dropped after the review deadline.';
  end if;
  if not exists (
    select 1 from public.applications a
    left join public.review_marks m on m.application_id = a.id and m.reviewer_id = old.user_id
    where a.cycle_id = old.cycle_id and m.application_id is null
  ) then raise exception 'That reviewer has finished.'; end if;
  new.dropped_at := now();
  select coalesce(nullif(name, ''), email) into new.dropped_by from public.admins where user_id = (select auth.uid());
  return new;
end $$;
create trigger reviewers_guard_drop before update on public.cycle_reviewers
  for each row execute function private.guard_drop();

create function private.after_drop() returns trigger
language plpgsql security definer set search_path = '' as $$
begin perform private.try_unlock(new.cycle_id); return null; end $$;
create trigger reviewers_after_drop after update on public.cycle_reviewers
  for each row execute function private.after_drop();

/* Saves the whole form at once, so a failure never leaves half of it changed. Runs as the caller. */
create function public.save_cycle_form(target uuid, questions jsonb, criteria jsonb) returns void
language plpgsql security invoker set search_path = '' as $$
begin
  delete from public.cycle_questions q where q.cycle_id = target
    and not exists (select 1 from jsonb_array_elements(questions) x where (x ->> 'id')::uuid = q.id);
  update public.cycle_questions q set
    sort = x.sort, kind = x.kind, label = x.label, help = x.help, required = x.required,
    options = x.options, word_limit = x.word_limit, returning_mode = x.returning_mode
  from jsonb_to_recordset(questions) as x (id uuid, sort int, kind text, label text, help text,
    required boolean, options text[], word_limit int, returning_mode text)
  where q.id = x.id and q.cycle_id = target;
  insert into public.cycle_questions (id, cycle_id, sort, kind, label, help, required, options, word_limit, returning_mode)
  select x.id, target, x.sort, x.kind, x.label, x.help, x.required, x.options, x.word_limit, x.returning_mode
  from jsonb_to_recordset(questions) as x (id uuid, sort int, kind text, label text, help text,
    required boolean, options text[], word_limit int, returning_mode text)
  where not exists (select 1 from public.cycle_questions q where q.id = x.id);

  delete from public.cycle_criteria c where c.cycle_id = target
    and not exists (select 1 from jsonb_array_elements(criteria) x where (x ->> 'id')::uuid = c.id);
  update public.cycle_criteria c set sort = x.sort, name = x.name, levels = x.levels
  from jsonb_to_recordset(criteria) as x (id uuid, sort int, name text, levels text[])
  where c.id = x.id and c.cycle_id = target;
  insert into public.cycle_criteria (id, cycle_id, sort, name, levels)
  select x.id, target, x.sort, x.name, x.levels
  from jsonb_to_recordset(criteria) as x (id uuid, sort int, name text, levels text[])
  where not exists (select 1 from public.cycle_criteria c where c.id = x.id);
end $$;
revoke all on function public.save_cycle_form(uuid, jsonb, jsonb) from public, anon;
grant execute on function public.save_cycle_form(uuid, jsonb, jsonb) to authenticated;

/* Access */
alter table public.application_cycles enable row level security;
alter table public.cycle_questions enable row level security;
alter table public.cycle_criteria enable row level security;
alter table public.applications enable row level security;
alter table public.cycle_reviewers enable row level security;
alter table public.reviews enable row level security;
alter table public.review_marks enable row level security;
alter table public.application_attempts enable row level security;

revoke all on public.application_cycles, public.cycle_questions, public.cycle_criteria, public.applications,
  public.cycle_reviewers, public.reviews, public.review_marks, public.application_attempts from anon, authenticated;

grant select (id, title, intro, opens_at, closes_at, review_due_at, ready, returning_enabled)
  on public.application_cycles to anon;
grant select on public.cycle_questions to anon;
grant select, delete on public.application_cycles to authenticated;
grant insert (id, title, intro, opens_at, closes_at, review_due_at, returning_enabled),
  update (title, intro, opens_at, closes_at, review_due_at, ready, returning_enabled, checked_at)
  on public.application_cycles to authenticated;
grant select, insert, update, delete on public.cycle_questions, public.cycle_criteria to authenticated;
grant select, delete, update (decision) on public.applications to authenticated;
grant select, update (dropped) on public.cycle_reviewers to authenticated;
grant select, insert, update on public.reviews to authenticated;
grant select on public.review_marks to authenticated;
grant select, insert, update, delete on public.application_cycles, public.cycle_questions, public.cycle_criteria,
  public.applications, public.cycle_reviewers, public.reviews, public.review_marks, public.application_attempts to service_role;

create policy "published or admin" on public.application_cycles for select to anon, authenticated
  using (ready or (select private.is_admin()));
create policy "published or admin" on public.cycle_questions for select to anon, authenticated
  using (exists (select 1 from public.application_cycles c where c.id = cycle_id and c.ready) or (select private.is_admin()));

do $$
declare t text;
begin
  foreach t in array array['cycle_criteria', 'applications', 'cycle_reviewers', 'review_marks'] loop
    execute format('create policy "admins read" on public.%I for select to authenticated using ((select private.is_admin()))', t);
  end loop;
  foreach t in array array['application_cycles', 'cycle_questions', 'cycle_criteria'] loop
    execute format('create policy "admins insert" on public.%I for insert to authenticated with check ((select private.is_admin()))', t);
    execute format('create policy "admins update" on public.%I for update to authenticated using ((select private.is_admin())) with check ((select private.is_admin()))', t);
  end loop;
  foreach t in array array['application_cycles', 'cycle_questions', 'cycle_criteria', 'applications'] loop
    execute format('create policy "admins delete" on public.%I for delete to authenticated using ((select private.is_admin()))', t);
  end loop;
end $$;

create policy "decide after results" on public.applications for update to authenticated
  using ((select private.is_admin()) and private.is_unlocked(cycle_id))
  with check ((select private.is_admin()) and private.is_unlocked(cycle_id));
create policy "admins drop reviewers" on public.cycle_reviewers for update to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));
-- The seal: your own reviews, and nobody else's until results unlock.
create policy "own or unlocked" on public.reviews for select to authenticated
  using ((select private.is_admin()) and (reviewer_id = (select auth.uid()) or private.is_unlocked(cycle_id)));
create policy "write own" on public.reviews for insert to authenticated
  with check ((select private.is_admin()) and reviewer_id = (select auth.uid()));
create policy "change own" on public.reviews for update to authenticated
  using ((select private.is_admin()) and reviewer_id = (select auth.uid()))
  with check ((select private.is_admin()) and reviewer_id = (select auth.uid()));

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('applications', 'applications', false, 5242880, array['application/pdf']);
create policy "admins read applications" on storage.objects for select to authenticated
  using (bucket_id = 'applications' and (select private.is_admin()));
create policy "admins delete applications" on storage.objects for delete to authenticated
  using (bucket_id = 'applications' and (select private.is_admin()));
