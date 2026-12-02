-- Number new manually issued training vouchers automatically and atomically.
-- Count historical numeric serials (including BeerPong prize vouchers) for continuity.
-- Do not change the separate one-time redemption code.
create unique index if not exists training_manual_voucher_serial_unique
  on training.vouchers(serial) where source in ('gift','admin');

create or replace function public.training_voucher_auto(action text, payload jsonb default '{}'::jsonb)
returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  next_number numeric;
  next_serial text;
  player_id uuid;
  voucher_id uuid;
  gift_code text;
begin
  if auth.uid() is null or not public.is_admin() then
    raise exception 'Acces rezervat administratorilor.' using errcode = '42501';
  end if;
  if action not in ('next','issue') or action is null then
    raise exception 'Acțiune necunoscută.';
  end if;

  -- Serialize issuance using the same advisory lock as training.portal.
  if action = 'issue' then
    perform pg_advisory_xact_lock(79268431::bigint);
  end if;
  select coalesce(max(v.serial::numeric),0) + 1 into next_number
  from training.vouchers v
  where v.serial ~ '^[0-9]+$';

  next_serial := lpad(next_number::text,3,'0');
  if length(next_serial) > 100 then raise exception 'Limita de numerotare a voucherelor a fost atinsă.'; end if;
  if action = 'next' then
    return jsonb_build_object('serial',next_serial);
  end if;

  player_id := nullif(trim(coalesce(payload->>'player','')),'')::uuid;
  if player_id is not null and not exists(
      select 1 from public.players pl join auth.users au on au.id = pl.id
      where pl.id = player_id
  ) then raise exception 'Jucătorul nu are un cont valid.'; end if;

  gift_code := case when player_id is null then replace(gen_random_uuid()::text,'-','') else null end;
  insert into training.vouchers(source,owner,serial,code)
    values(case when player_id is null then 'gift' else 'admin' end,player_id,next_serial,gift_code)
    returning id into voucher_id;

  return jsonb_build_object('id',voucher_id,'serial',next_serial,'code',gift_code);
end;
$$;

revoke all on function public.training_voucher_auto(text,jsonb) from public, anon, authenticated;
grant execute on function public.training_voucher_auto(text,jsonb) to authenticated;
