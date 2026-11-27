-- Run after backend/schema.sql. Dedicated backend/key for this application.
begin;
create table if not exists transforma_private.astra_month (
  month_utc date primary key,
  committed bigint not null default 0 check (committed >= 0)
);
create table if not exists transforma_private.astra_reservation (
  id uuid primary key default gen_random_uuid(),
  month_utc date not null references transforma_private.astra_month(month_utc),
  held bigint not null check (held > 0),
  actual bigint check (actual >= 0)
);
alter table transforma_private.astra_month enable row level security;
alter table transforma_private.astra_reservation enable row level security;
revoke all on transforma_private.astra_month, transforma_private.astra_reservation from public, anon, authenticated;

create or replace function public.ta_reserve_astra(p_amount bigint) returns jsonb
language plpgsql security definer set search_path='' as $$
declare m date := date_trunc('month', statement_timestamp() at time zone 'UTC')::date;
        t bigint; rid uuid;
begin
  if p_amount is null or p_amount not between 1 and 632000 then raise exception 'Reserva inválida'; end if;
  insert into transforma_private.astra_month(month_utc) values (m) on conflict do nothing;
  -- An UPDATE locks the shared monthly row and the condition is rechecked on contention.
  update transforma_private.astra_month set committed=committed+p_amount
    where month_utc=m and committed+p_amount<=4750000 returning committed into t;
  if not found then return null; end if;
  insert into transforma_private.astra_reservation(month_utc,held) values(m,p_amount) returning id into rid;
  return jsonb_build_object('id',rid,'committed',t);
end $$;

create or replace function public.ta_settle_astra(p_id uuid,p_actual bigint) returns bigint
language plpgsql security definer set search_path='' as $$
declare r transforma_private.astra_reservation%rowtype; t bigint;
begin
  if p_actual is null or p_actual not between 0 and 30000000 then raise exception 'Uso inválido'; end if;
  select * into strict r from transforma_private.astra_reservation where id=p_id for update;
  if r.actual is null then
    update transforma_private.astra_reservation set actual=p_actual where id=p_id;
    update transforma_private.astra_month set committed=committed-r.held+p_actual where month_utc=r.month_utc returning committed into t;
  else
    select committed into t from transforma_private.astra_month where month_utc=r.month_utc;
  end if;
  return t;
end $$;
revoke all on function public.ta_reserve_astra(bigint),public.ta_settle_astra(uuid,bigint) from public,anon,authenticated;
grant execute on function public.ta_reserve_astra(bigint),public.ta_settle_astra(uuid,bigint) to service_role;
commit;
