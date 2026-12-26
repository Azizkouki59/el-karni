-- One shop per account. The phone stays the source of truth: the server holds a copy
-- that another phone of the same owner can read back.
--
-- Three things protect that copy:
--   1. Row Level Security on every table: an account reaches its own shop only.
--   2. Ledger entries can be added and read, never changed or deleted.
--   3. Sending the same record twice changes nothing.

create schema private;

-- Every added or changed row takes the next number. A phone asks for what came after
-- the last number it has seen.
create sequence private.change_number;

create table public.shop (
  id uuid primary key,
  -- "restrict": removing an account must not silently remove a ledger.
  owner_id uuid not null unique default auth.uid() references auth.users (id) on delete restrict,
  name text not null,
  created_at timestamptz not null,
  updated_at timestamptz not null
);

-- The shop is part of each key, so an id chosen by one shop can never collide with,
-- or reveal, a record of another.
create table public.customer (
  shop_id uuid not null references public.shop (id),
  id uuid not null,
  name text not null,
  phone text,
  limit_millimes bigint not null check (limit_millimes between 0 and 9007199254740991),
  archived boolean not null,
  created_at timestamptz not null,
  updated_at timestamptz not null,
  change_number bigint not null,
  primary key (shop_id, id)
);

create table public.entry (
  shop_id uuid not null,
  id uuid not null,
  customer_id uuid not null,
  type text not null check (type in ('credit', 'payment', 'opening', 'reversal')),
  amount_millimes bigint not null check (amount_millimes between -9007199254740991 and 9007199254740991),
  lines jsonb not null check (jsonb_typeof(lines) = 'array'),
  over_limit boolean not null,
  reverses_entry_id uuid,
  created_at timestamptz not null,
  change_number bigint not null,
  primary key (shop_id, id),
  foreign key (shop_id, customer_id) references public.customer (shop_id, id),
  foreign key (shop_id, reverses_entry_id) references public.entry (shop_id, id),
  -- An entry is undone once, even when two phones undo it while offline.
  unique (shop_id, reverses_entry_id),
  check ((type = 'reversal') = (reverses_entry_id is not null)),
  check (case type when 'payment' then amount_millimes < 0 when 'reversal' then amount_millimes <> 0 else amount_millimes > 0 end)
);

create table public.to_buy (
  shop_id uuid not null references public.shop (id),
  id uuid not null,
  name text not null,
  bought_at timestamptz,
  removed boolean not null,
  created_at timestamptz not null,
  updated_at timestamptz not null,
  change_number bigint not null,
  primary key (shop_id, id)
);

create index customer_changes on public.customer (shop_id, change_number);
create index entry_changes on public.entry (shop_id, change_number);
create index to_buy_changes on public.to_buy (shop_id, change_number);
create index entry_of_customer on public.entry (shop_id, customer_id);

-- ---------------------------------------------------------------- change numbers

-- The lock makes a shop's changes commit in the order of their numbers. Without it, a
-- phone could see number 8, move on, and never learn of a number 7 that committed later.
create function private.take_change_number() returns trigger
language plpgsql set search_path = '' as $$
begin
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(new.shop_id::text, 0));
  new.change_number := pg_catalog.nextval('private.change_number');
  return new;
end $$;

create trigger take_change_number before insert or update on public.customer
  for each row execute function private.take_change_number();
create trigger take_change_number before insert on public.entry
  for each row execute function private.take_change_number();
create trigger take_change_number before insert or update on public.to_buy
  for each row execute function private.take_change_number();

-- ---------------------------------------------------------------- who may do what

alter table public.shop enable row level security;
alter table public.customer enable row level security;
alter table public.entry enable row level security;
alter table public.to_buy enable row level security;

revoke all on public.shop, public.customer, public.entry, public.to_buy from public, anon, authenticated;
grant select, insert on public.shop, public.customer, public.entry, public.to_buy to authenticated;
-- Nobody may move a record to another shop or owner, and no entry may change at all.
grant update (name, updated_at) on public.shop to authenticated;
grant update (name, phone, limit_millimes, archived, updated_at) on public.customer to authenticated;
grant update (name, bought_at, removed, updated_at) on public.to_buy to authenticated;

create function private.my_shop_id() returns uuid
language sql stable set search_path = '' as $$
  select id from public.shop where owner_id = (select auth.uid())
$$;

grant usage on schema private to authenticated;
grant usage on sequence private.change_number to authenticated;
revoke all on all functions in schema private from public, anon;
grant execute on function private.my_shop_id(), private.take_change_number() to authenticated;

create policy "the owner reads the shop" on public.shop for select to authenticated
  using (owner_id = (select auth.uid()));
create policy "the owner creates the shop" on public.shop for insert to authenticated
  with check (owner_id = (select auth.uid()));
create policy "the owner changes the shop" on public.shop for update to authenticated
  using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));

create policy "the owner reads customers" on public.customer for select to authenticated
  using (shop_id = (select private.my_shop_id()));
create policy "the owner adds customers" on public.customer for insert to authenticated
  with check (shop_id = (select private.my_shop_id()));
create policy "the owner changes customers" on public.customer for update to authenticated
  using (shop_id = (select private.my_shop_id())) with check (shop_id = (select private.my_shop_id()));

create policy "the owner reads entries" on public.entry for select to authenticated
  using (shop_id = (select private.my_shop_id()));
create policy "the owner adds entries" on public.entry for insert to authenticated
  with check (shop_id = (select private.my_shop_id()));

create policy "the owner reads the list" on public.to_buy for select to authenticated
  using (shop_id = (select private.my_shop_id()));
create policy "the owner adds to the list" on public.to_buy for insert to authenticated
  with check (shop_id = (select private.my_shop_id()));
create policy "the owner changes the list" on public.to_buy for update to authenticated
  using (shop_id = (select private.my_shop_id())) with check (shop_id = (select private.my_shop_id()));

-- ---------------------------------------------------------------- sync

-- Both functions run with the caller's own rights, so the policies above apply to them.

-- Saves a batch completely or not at all. For records that can change, the latest edit
-- wins. An erased customer (empty name) stays erased, whatever another phone still holds.
create function public.push_changes(changes jsonb) returns void
language plpgsql security invoker set search_path = '' as $$
begin
  insert into public.shop as saved (id, name, created_at, updated_at)
  select id, name, created_at, updated_at
  from jsonb_to_recordset(coalesce(changes -> 'shop', '[]'))
    as r (id uuid, name text, created_at timestamptz, updated_at timestamptz)
  on conflict (id) do update set name = excluded.name, updated_at = excluded.updated_at
    where excluded.updated_at > saved.updated_at;

  insert into public.customer as saved (shop_id, id, name, phone, limit_millimes, archived, created_at, updated_at)
  select shop_id, id, name, phone, limit_millimes, archived, created_at, updated_at
  from jsonb_to_recordset(coalesce(changes -> 'customer', '[]'))
    as r (shop_id uuid, id uuid, name text, phone text, limit_millimes bigint, archived boolean, created_at timestamptz, updated_at timestamptz)
  on conflict (shop_id, id) do update set
    name = case when saved.name = '' then '' else excluded.name end,
    phone = case when saved.name = '' then null else excluded.phone end,
    archived = saved.name = '' or excluded.archived,
    limit_millimes = excluded.limit_millimes,
    updated_at = greatest(saved.updated_at, excluded.updated_at)
    where excluded.updated_at > saved.updated_at or (excluded.name = '' and saved.name <> '');

  insert into public.entry (shop_id, id, customer_id, type, amount_millimes, lines, over_limit, reverses_entry_id, created_at)
  select shop_id, id, customer_id, type, amount_millimes, lines, over_limit, reverses_entry_id, created_at
  from jsonb_to_recordset(coalesce(changes -> 'entry', '[]'))
    as r (shop_id uuid, id uuid, customer_id uuid, type text, amount_millimes bigint, lines jsonb, over_limit boolean, reverses_entry_id uuid, created_at timestamptz)
  on conflict do nothing;

  insert into public.to_buy as saved (shop_id, id, name, bought_at, removed, created_at, updated_at)
  select shop_id, id, name, bought_at, removed, created_at, updated_at
  from jsonb_to_recordset(coalesce(changes -> 'to_buy', '[]'))
    as r (shop_id uuid, id uuid, name text, bought_at timestamptz, removed boolean, created_at timestamptz, updated_at timestamptz)
  on conflict (shop_id, id) do update set
    name = excluded.name, bought_at = excluded.bought_at, removed = excluded.removed, updated_at = excluded.updated_at
    where excluded.updated_at > saved.updated_at;
end $$;

-- The shop, and up to "page" records changed after the number "since". Call it again
-- with "next" while "more" is true.
create function public.pull_changes(since bigint, page integer default 2000) returns jsonb
language plpgsql stable security invoker set search_path = '' as $$
declare
  size integer := least(greatest(page, 1), 5000);
  found_count integer;
  last_number bigint;
begin
  select count(*), max(change_number) into found_count, last_number
  from (
    select change_number from (
      (select change_number from public.customer where change_number > since order by change_number limit size)
      union all
      (select change_number from public.entry where change_number > since order by change_number limit size)
      union all
      (select change_number from public.to_buy where change_number > since order by change_number limit size)
    ) as every_table
    order by change_number limit size
  ) as page_of_changes;

  return jsonb_build_object(
    'shop', (select to_jsonb(s) - 'owner_id' from public.shop as s),
    'customer', coalesce((select jsonb_agg(to_jsonb(c) - 'change_number') from public.customer as c
      where c.change_number > since and c.change_number <= last_number), '[]'),
    'entry', coalesce((select jsonb_agg(to_jsonb(e) - 'change_number') from public.entry as e
      where e.change_number > since and e.change_number <= last_number), '[]'),
    'to_buy', coalesce((select jsonb_agg(to_jsonb(t) - 'change_number') from public.to_buy as t
      where t.change_number > since and t.change_number <= last_number), '[]'),
    'next', coalesce(last_number, since),
    'more', found_count = size
  );
end $$;

revoke all on function public.push_changes(jsonb), public.pull_changes(bigint, integer) from public, anon;
grant execute on function public.push_changes(jsonb), public.pull_changes(bigint, integer) to authenticated;
