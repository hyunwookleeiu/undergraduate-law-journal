-- Dues and club money. Only admins can see any of this.
-- Amounts are whole cents, so sums are always exact.

create table public.finance_terms (
  id uuid primary key default gen_random_uuid(),
  name text not null unique check (length(name) between 1 and 60),
  dues_cents int not null default 1000 check (dues_cents between 0 and 100000),
  -- What the board plans to spend. Empty means no budget was set.
  budget_cents int check (budget_cents between 0 and 100000000),
  created_at timestamptz not null default now()
);

create table public.dues (
  id uuid primary key default gen_random_uuid(),
  term_id uuid not null references public.finance_terms (id) on delete restrict,
  name text not null check (length(name) between 1 and 120),
  amount_cents int not null check (amount_cents between 0 and 100000),
  paid boolean not null default false,
  method text not null default '' check (method in ('', 'Venmo', 'Zelle', 'Cash', 'Other')),
  marked_by text not null default '',
  marked_at timestamptz
);
create unique index dues_term_name_idx on public.dues (term_id, lower(name));

create table public.ledger (
  id uuid primary key default gen_random_uuid(),
  term_id uuid not null references public.finance_terms (id) on delete restrict,
  kind text not null check (kind in ('in', 'out')),
  happened_on date not null,
  description text not null check (length(description) between 1 and 300),
  category text not null default '' check (length(category) <= 60),
  amount_cents int not null check (amount_cents between 1 and 100000000),
  added_by text not null default '',
  created_at timestamptz not null default now(),
  -- Entries are struck out rather than deleted, so the record stays complete.
  removed boolean not null default false,
  removed_by text not null default ''
);
create index ledger_term_id_idx on public.ledger (term_id);

create function private.admin_name() returns text
language sql stable security definer set search_path = '' as $$
  select coalesce((select coalesce(nullif(name, ''), email) from public.admins where user_id = (select auth.uid())), '');
$$;

create function private.guard_dues() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'DELETE' then
    if old.paid then raise exception 'They’ve paid, so untick them before removing them.'; end if;
    return old;
  end if;
  if tg_op = 'INSERT' then
    new.paid := false; new.method := ''; new.marked_by := ''; new.marked_at := null;
  elsif new.paid <> old.paid then
    new.marked_by := private.admin_name(); new.marked_at := now();
    if not new.paid then new.method := ''; end if;
  end if;
  return new;
end $$;
create trigger dues_guard before insert or update or delete on public.dues
  for each row execute function private.guard_dues();

create function private.guard_ledger() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    new.added_by := private.admin_name(); new.removed := false; new.removed_by := '';
  else
    if old.removed then raise exception 'That entry was already removed.'; end if;
    new.removed_by := private.admin_name();
  end if;
  return new;
end $$;
create trigger ledger_guard before insert or update on public.ledger
  for each row execute function private.guard_ledger();

alter table public.finance_terms enable row level security;
alter table public.dues enable row level security;
alter table public.ledger enable row level security;
revoke all on public.finance_terms, public.dues, public.ledger from anon, authenticated;
grant select, insert, update, delete on public.finance_terms to authenticated;
grant select, insert, delete, update (paid, method) on public.dues to authenticated;
grant select, insert, update (removed) on public.ledger to authenticated;

do $$
declare t text;
begin
  foreach t in array array['finance_terms', 'dues', 'ledger'] loop
    execute format('create policy "admins read" on public.%I for select to authenticated using ((select private.is_admin()))', t);
    execute format('create policy "admins insert" on public.%I for insert to authenticated with check ((select private.is_admin()))', t);
    execute format('create policy "admins update" on public.%I for update to authenticated using ((select private.is_admin())) with check ((select private.is_admin()))', t);
  end loop;
  foreach t in array array['finance_terms', 'dues'] loop
    execute format('create policy "admins delete" on public.%I for delete to authenticated using ((select private.is_admin()))', t);
  end loop;
end $$;
