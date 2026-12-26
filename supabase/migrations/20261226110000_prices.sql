-- The price module. The rest of the app does not need it; the tables may stay empty.
-- Shared public data: every signed-in user reads it, only the server writes it.

create table public.price_offers (
  source text not null,
  store text not null check (store in ('lidl', 'fresh')),
  product_key text not null,
  product_name text not null,
  ingredient_id text,
  -- 'review' = an uncertain match; the app does not use it, only lists it for review.
  match text not null check (match in ('matched', 'review')),
  note text,
  pack_amount numeric not null check (pack_amount > 0),
  pack_unit text not null check (pack_unit in ('g', 'ml', 'ks')),
  -- Sold by weight, you pay for the exact amount.
  loose boolean not null default false,
  price_cents int check (price_cents > 0),
  promo_cents int check (promo_cents > 0),
  loyalty_cents int check (loyalty_cents > 0),
  promo_from date,
  promo_to date,
  observed_on date not null,
  primary key (source, store, product_key),
  check (match = 'review' or ingredient_id is not null),
  check (promo_cents is null and loyalty_cents is null or promo_from is not null and promo_to is not null)
);
create index on public.price_offers (ingredient_id) where match = 'matched';

create table public.price_runs (
  id bigint generated always as identity primary key,
  source text not null,
  started_at timestamptz not null default now(),
  finished_at timestamptz,
  status text not null default 'running' check (status in ('running', 'ok', 'failed')),
  message text,
  offers int
);
create index on public.price_runs (source, started_at desc);

alter table public.price_offers enable row level security;
alter table public.price_runs enable row level security;
revoke all on public.price_offers, public.price_runs from anon, authenticated;
grant select on public.price_offers to authenticated;
grant all on public.price_offers, public.price_runs to service_role;
create policy signed_in_select on public.price_offers for select to authenticated using (match = 'matched');

-- Replaces a source's offers at once. If the download fails, the function is not called and the last valid data stays.
-- Replaces shop by shop: a chain that reported nothing that day (e.g. on a holiday) keeps its last prices.
create function public.replace_price_offers(p_source text, p_offers jsonb) returns int
language plpgsql security invoker set search_path = '' as $$
declare v_count int;
begin
  delete from public.price_offers
  where source = p_source
    and (observed_on < current_date - 60 or store in (select o ->> 'store' from jsonb_array_elements(p_offers) o));
  insert into public.price_offers
  select (jsonb_populate_record(null::public.price_offers, o || jsonb_build_object('source', p_source))).*
  from jsonb_array_elements(p_offers) o;
  get diagnostics v_count = row_count;
  return v_count;
end $$;
revoke all on function public.replace_price_offers(text, jsonb) from public, anon, authenticated;
grant execute on function public.replace_price_offers(text, jsonb) to service_role;
