-- Households, plans and shopping. Every household table has household_id and RLS:
-- a member sees and changes only their own household. A signed-out visitor sees nothing.

create extension if not exists btree_gist with schema extensions;
create extension if not exists pgcrypto with schema extensions;
create schema if not exists private;
revoke all on schema private from public, anon;
grant usage on schema private to authenticated;

create table public.households (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(trim(name)) between 1 and 60),
  max_active_min int not null default 15 check (max_active_min between 5 and 60),
  -- The order = precedence when showing a price.
  stores text[] not null default '{lidl,fresh}' check (stores <@ '{lidl,fresh}'::text[]),
  created_at timestamptz not null default now()
);

create table public.household_users (
  -- An account is in at most one household.
  user_id uuid primary key references auth.users on delete cascade,
  household_id uuid not null references public.households on delete cascade,
  created_at timestamptz not null default now()
);
create index on public.household_users (household_id);

create table public.invites (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households on delete cascade,
  token_hash text not null unique,
  expires_at timestamptz not null,
  created_by uuid references auth.users on delete set null,
  created_at timestamptz not null default now()
);
create index on public.invites (household_id);

create table public.members (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households on delete cascade,
  user_id uuid unique references auth.users on delete set null,
  name text not null check (char_length(trim(name)) between 1 and 40),
  diet text not null check (diet in ('omnivore', 'pescetarian', 'vegetarian', 'vegan')),
  allergies text[] not null default '{}',
  disliked text[] not null default '{}',
  protein_goal_g int check (protein_goal_g between 20 and 400),
  created_at timestamptz not null default now(),
  unique (id, household_id)
);
create index on public.members (household_id);

create table public.attendance (
  household_id uuid not null,
  member_id uuid not null,
  weekday smallint not null check (weekday between 1 and 7),
  slot text not null check (slot in ('ranajky', 'obed', 'snack', 'vecera')),
  primary key (member_id, weekday, slot),
  foreign key (member_id, household_id) references public.members (id, household_id) on delete cascade
);
create index on public.attendance (household_id);

create table public.free_slots (
  household_id uuid not null references public.households on delete cascade,
  weekday smallint not null check (weekday between 1 and 7),
  slot text not null check (slot in ('ranajky', 'obed', 'snack', 'vecera')),
  primary key (household_id, weekday, slot)
);

create table public.plans (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households on delete cascade,
  start_date date not null,
  seed bigint not null,
  -- Grows with every change; protects against overwriting a change from another device.
  version int not null default 1,
  confirmed_at timestamptz,
  created_at timestamptz not null default now(),
  unique (id, household_id),
  exclude using gist (household_id with =, daterange(start_date, start_date + 7) with &&)
);

create table public.plan_entries (
  plan_id uuid not null,
  household_id uuid not null,
  date date not null,
  slot text not null check (slot in ('ranajky', 'obed', 'snack', 'vecera')),
  meal_id text,
  eater_ids uuid[] not null default '{}',
  locked boolean not null default false,
  free boolean not null default false,
  empty_reason text,
  -- Meals already rejected here while swapping.
  seen text[] not null default '{}',
  primary key (plan_id, date, slot),
  foreign key (plan_id, household_id) references public.plans (id, household_id) on delete cascade
);
create index on public.plan_entries (household_id);

-- Only the state of items. Amounts are always calculated from the plan.
create table public.shopping_items (
  plan_id uuid not null,
  household_id uuid not null,
  key text not null check (char_length(key) between 1 and 80),
  name text check (char_length(name) between 1 and 80),
  bought numeric not null default 0 check (bought >= 0),
  at_home boolean not null default false,
  deleted boolean not null default false,
  bought_ts timestamptz,
  at_home_ts timestamptz,
  deleted_ts timestamptz,
  primary key (plan_id, key),
  foreign key (plan_id, household_id) references public.plans (id, household_id) on delete cascade
);
create index on public.shopping_items (household_id);

create table public.feedback (
  household_id uuid not null references public.households on delete cascade,
  user_id uuid not null references auth.users on delete cascade,
  meal_id text not null,
  value smallint not null check (value in (-1, 1)),
  primary key (user_id, household_id, meal_id)
);
create index on public.feedback (household_id);

create table public.manual_prices (
  household_id uuid not null references public.households on delete cascade,
  ingredient_id text not null,
  store text not null check (store in ('lidl', 'fresh')),
  price_cents int not null check (price_cents between 1 and 100000),
  -- How many units of the ingredient the price is for.
  pack_amount numeric not null check (pack_amount > 0),
  observed_on date not null,
  primary key (household_id, ingredient_id)
);

-- ---------------------------------------------------------------- access

create function private.my_household() returns uuid
language sql stable security definer set search_path = '' as $$
  select household_id from public.household_users where user_id = (select auth.uid())
$$;
revoke all on function private.my_household() from public, anon;
grant execute on function private.my_household() to authenticated;

revoke all on all tables in schema public from anon, authenticated;

do $$
declare t text;
begin
  foreach t in array array['households', 'household_users', 'invites', 'members', 'attendance', 'free_slots',
    'plans', 'plan_entries', 'shopping_items', 'feedback', 'manual_prices'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('grant all on public.%I to service_role', t);
  end loop;
  -- Writing only where the app really needs it. Accounts and invites are changed only by the functions below.
  foreach t in array array['attendance', 'free_slots', 'plans', 'plan_entries', 'shopping_items', 'manual_prices'] loop
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
    execute format('create policy household_all on public.%I for all to authenticated
      using (household_id = (select private.my_household()))
      with check (household_id = (select private.my_household()))', t);
  end loop;
end $$;

grant select, update (name, max_active_min, stores) on public.households to authenticated;
create policy household_select on public.households for select to authenticated
  using (id = (select private.my_household()));
create policy household_update on public.households for update to authenticated
  using (id = (select private.my_household())) with check (id = (select private.my_household()));

grant select on public.household_users to authenticated;
create policy household_select on public.household_users for select to authenticated
  using (household_id = (select private.my_household()));

-- Nobody needs to see the token hash.
grant select (id, household_id, expires_at) on public.invites to authenticated;
create policy household_select on public.invites for select to authenticated
  using (household_id = (select private.my_household()));

-- Clients cannot change user_id; functions link accounts.
grant select, update (name, diet, allergies, disliked, protein_goal_g) on public.members to authenticated;
create policy household_select on public.members for select to authenticated
  using (household_id = (select private.my_household()));
create policy household_update on public.members for update to authenticated
  using (household_id = (select private.my_household())) with check (household_id = (select private.my_household()));

grant select, insert, update, delete on public.feedback to authenticated;
create policy household_select on public.feedback for select to authenticated
  using (household_id = (select private.my_household()));
create policy own_insert on public.feedback for insert to authenticated
  with check (household_id = (select private.my_household()) and user_id = (select auth.uid()));
create policy own_update on public.feedback for update to authenticated
  using (household_id = (select private.my_household()) and user_id = (select auth.uid()))
  with check (household_id = (select private.my_household()) and user_id = (select auth.uid()));
create policy own_delete on public.feedback for delete to authenticated
  using (household_id = (select private.my_household()) and user_id = (select auth.uid()));

-- ---------------------------------------------------------------- household

create function public.add_member(p_member jsonb, p_slots text[], p_link_me boolean default false) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_household uuid := private.my_household();
  v_id uuid;
begin
  if v_household is null then raise exception 'no_household'; end if;
  insert into public.members (household_id, user_id, name, diet, allergies, disliked, protein_goal_g)
  values (
    v_household, case when p_link_me then auth.uid() end, trim(p_member ->> 'name'), p_member ->> 'diet',
    array(select jsonb_array_elements_text(coalesce(p_member -> 'allergies', '[]'))),
    array(select jsonb_array_elements_text(coalesce(p_member -> 'disliked', '[]'))),
    (p_member ->> 'protein_goal_g')::int
  ) returning id into v_id;
  insert into public.attendance (household_id, member_id, weekday, slot)
  select distinct v_household, v_id, d, s from generate_series(1, 7) d, unnest(p_slots) s;
  return v_id;
end $$;

create function public.create_household(p_name text, p_member jsonb, p_slots text[]) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_household uuid;
begin
  if auth.uid() is null then raise exception 'not_authenticated'; end if;
  if private.my_household() is not null then raise exception 'already_in_household'; end if;
  insert into public.households (name) values (trim(p_name)) returning id into v_household;
  insert into public.household_users (user_id, household_id) values (auth.uid(), v_household);
  perform public.add_member(p_member, p_slots, true);
  return v_household;
end $$;

-- Replaces the whole recurring schedule at once.
create function public.save_schedule(p_attendance jsonb, p_free jsonb) returns void
language plpgsql security invoker set search_path = '' as $$
declare v_household uuid := private.my_household();
begin
  if v_household is null then raise exception 'no_household'; end if;
  delete from public.attendance where household_id = v_household;
  insert into public.attendance (household_id, member_id, weekday, slot)
  select distinct v_household, a.member_id, a.weekday, a.slot
  from jsonb_to_recordset(p_attendance) as a(member_id uuid, weekday smallint, slot text);
  delete from public.free_slots where household_id = v_household;
  insert into public.free_slots (household_id, weekday, slot)
  select distinct v_household, f.weekday, f.slot from jsonb_to_recordset(p_free) as f(weekday smallint, slot text);
end $$;

create function public.remove_member(p_member uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare v_user uuid;
begin
  select user_id into v_user from public.members where id = p_member and household_id = private.my_household();
  if not found then raise exception 'not_found'; end if;
  if v_user = auth.uid() then raise exception 'use_leave'; end if;
  delete from public.members where id = p_member;
  -- Someone who is no longer a member must not keep access.
  delete from public.household_users where user_id = v_user;
end $$;

create function public.leave_household() returns void
language plpgsql security definer set search_path = '' as $$
declare v_household uuid := private.my_household();
begin
  if v_household is null then return; end if;
  -- A lock, so that two people leaving at once do not leave the household without an account.
  perform 1 from public.households where id = v_household for update;
  delete from public.members where user_id = auth.uid();
  delete from public.household_users where user_id = auth.uid();
  delete from public.households h where h.id = v_household
    and not exists (select 1 from public.household_users u where u.household_id = h.id);
end $$;

-- ---------------------------------------------------------------- invites

create function private.hash_token(p_token text) returns text
language sql immutable set search_path = '' as $$
  select encode(extensions.digest(p_token, 'sha256'), 'hex')
$$;

-- Returns the token only once; only its hash is stored. A new invite cancels the old ones.
create function public.create_invite() returns table (token text, expires_at timestamptz)
language plpgsql security definer set search_path = '' as $$
declare
  v_household uuid := private.my_household();
  v_token text := encode(extensions.gen_random_bytes(24), 'hex');
  v_expires timestamptz := now() + interval '7 days';
begin
  if v_household is null then raise exception 'no_household'; end if;
  delete from public.invites i where i.household_id = v_household;
  insert into public.invites (household_id, token_hash, expires_at, created_by)
  values (v_household, private.hash_token(v_token), v_expires, auth.uid());
  return query select v_token, v_expires;
end $$;

-- What an invited person needs to see before accepting: the household name and members without an account.
create function public.preview_invite(p_token text) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'household', h.name,
    'members', coalesce((
      select jsonb_agg(jsonb_build_object('id', m.id, 'name', m.name) order by m.created_at)
      from public.members m where m.household_id = h.id and m.user_id is null), '[]'))
  from public.invites i join public.households h on h.id = i.household_id
  where i.token_hash = private.hash_token(p_token) and i.expires_at > now() and auth.uid() is not null
$$;

create function public.accept_invite(p_token text, p_member uuid default null) returns void
language plpgsql security definer set search_path = '' as $$
declare v_household uuid;
begin
  if auth.uid() is null then raise exception 'not_authenticated'; end if;
  select household_id into v_household from public.invites
  where token_hash = private.hash_token(p_token) and expires_at > now();
  if v_household is null then raise exception 'invite_invalid'; end if;
  if private.my_household() is not null then raise exception 'already_in_household'; end if;
  insert into public.household_users (user_id, household_id) values (auth.uid(), v_household);
  if p_member is not null then
    update public.members set user_id = auth.uid()
    where id = p_member and household_id = v_household and user_id is null;
    if not found then raise exception 'member_taken'; end if;
  end if;
end $$;

-- ---------------------------------------------------------------- plan

-- Saves the whole plan at once. Fails if someone else changed it meanwhile.
create function public.save_plan(p_plan uuid, p_start date, p_seed bigint, p_version int, p_entries jsonb) returns uuid
language plpgsql security invoker set search_path = '' as $$
declare
  v_household uuid := private.my_household();
  v_plan uuid := p_plan;
begin
  if v_household is null then raise exception 'no_household'; end if;
  if v_plan is null then
    insert into public.plans (household_id, start_date, seed) values (v_household, p_start, p_seed) returning id into v_plan;
  else
    update public.plans set version = version + 1, seed = p_seed where id = v_plan and version = p_version;
    if not found then raise exception 'plan_changed'; end if;
  end if;
  delete from public.plan_entries where plan_id = v_plan;
  insert into public.plan_entries (plan_id, household_id, date, slot, meal_id, eater_ids, locked, free, empty_reason, seen)
  select v_plan, v_household, e.date, e.slot, e.meal_id, coalesce(e.eater_ids, '{}'), coalesce(e.locked, false),
         coalesce(e.free, false), e.empty_reason, coalesce(e.seen, '{}')
  from jsonb_to_recordset(p_entries) as e(date date, slot text, meal_id text, eater_ids uuid[], locked boolean,
                                          free boolean, empty_reason text, seen text[]);
  return v_plan;
end $$;

-- ---------------------------------------------------------------- shopping

-- Merges changes from a device. Each field separately, the newer change wins; order and repetition do not matter.
-- `applyOp` in src/domain/shopping.ts has the same rule.
-- Returns the resulting state of the changed items, so that the device adopts the server's times, not its own.
create function public.apply_shopping_ops(p_plan uuid, p_ops jsonb) returns setof public.shopping_items
language plpgsql security invoker set search_path = '' as $$
declare
  v_household uuid := private.my_household();
  op record;
  -- Otherwise a device with a fast clock would win forever.
  v_ts timestamptz;
begin
  if jsonb_array_length(p_ops) > 500 then raise exception 'too_many_ops'; end if;
  perform 1 from public.plans where id = p_plan and household_id = v_household;
  if not found then raise exception 'plan_not_found'; end if;
  for op in
    select * from jsonb_to_recordset(p_ops) as o(key text, name text, field text, value jsonb, ts timestamptz)
    order by o.key, o.ts
  loop
    v_ts := least(op.ts, now());
    insert into public.shopping_items (plan_id, household_id, key, name)
    values (p_plan, v_household, op.key, op.name) on conflict (plan_id, key) do nothing;
    if op.field = 'bought' then
      update public.shopping_items set bought = (op.value #>> '{}')::numeric, bought_ts = v_ts, name = coalesce(name, op.name)
      where plan_id = p_plan and key = op.key and (bought_ts is null or bought_ts <= v_ts);
    elsif op.field = 'atHome' then
      update public.shopping_items set at_home = (op.value #>> '{}')::boolean, at_home_ts = v_ts, name = coalesce(name, op.name)
      where plan_id = p_plan and key = op.key and (at_home_ts is null or at_home_ts <= v_ts);
    elsif op.field = 'deleted' then
      update public.shopping_items set deleted = (op.value #>> '{}')::boolean, deleted_ts = v_ts, name = coalesce(name, op.name)
      where plan_id = p_plan and key = op.key and (deleted_ts is null or deleted_ts <= v_ts);
    else
      raise exception 'unknown_field';
    end if;
  end loop;
  return query select i.* from public.shopping_items i
    where i.plan_id = p_plan and i.key in (select o ->> 'key' from jsonb_array_elements(p_ops) o);
end $$;

revoke all on all functions in schema public from public, anon;
grant execute on function
  public.add_member(jsonb, text[], boolean), public.create_household(text, jsonb, text[]), public.remove_member(uuid),
  public.leave_household(), public.create_invite(), public.preview_invite(text), public.accept_invite(text, uuid),
  public.save_schedule(jsonb, jsonb), public.save_plan(uuid, date, bigint, int, jsonb), public.apply_shopping_ops(uuid, jsonb)
to authenticated;
revoke all on function private.hash_token(text) from public, anon;

-- For live updates it is enough to watch the plan version and the shopping state. RLS applies here too.
alter publication supabase_realtime add table public.plans, public.shopping_items;
