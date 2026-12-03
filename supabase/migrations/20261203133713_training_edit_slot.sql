-- Update an existing future slot in place, using the same lock as reservation operations.
create function training.edit_slot(payload jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare
 s training.slots%rowtype;
 sid uuid;
 ns timestamptz;
 ne timestamptz;
 cap int;
 reserve int;
 accept_v boolean;
 approval_v boolean;
 kind_v text;
 coach_v text;
 location_v text;
 notes_v text;
 occupied int;
 standard_occupied int;
begin
 if auth.uid() is null or not coalesce(public.is_admin(),false) then
   raise exception 'Acces rezervat administratorilor.' using errcode='42501';
 end if;
 perform pg_advisory_xact_lock(79268431::bigint);
 sid:=(payload->>'slot')::uuid;
 select * into s from training.slots sl where sl.id=sid for update;
 if not found or s.cancelled or s.starts<=clock_timestamp() then
   raise exception 'Poți edita doar un interval viitor, neanulat.';
 end if;
 ns:=((payload->>'starts')::timestamp at time zone 'Europe/Bucharest');
 ne:=((payload->>'ends')::timestamp at time zone 'Europe/Bucharest');
 cap:=(payload->>'capacity')::int;
 reserve:=(payload->>'reserved_vouchers')::int;
 accept_v:=(payload->>'accepts_vouchers')::boolean;
 approval_v:=(payload->>'approval')::boolean;
 kind_v:=payload->>'kind';
 coach_v:=trim(payload->>'coach');
 location_v:=trim(payload->>'location');
 notes_v:=trim(coalesce(payload->>'notes',''));
 if ns is null or ne is null or not isfinite(ns) or not isfinite(ne)
   or ns<=clock_timestamp() or ne<=ns or ne-ns>interval '12 hours' then
   raise exception 'Verifică data și orele antrenamentului.';
 end if;
 if cap is null or cap not between 1 and 30 or reserve is null or reserve not between 0 and cap
   or accept_v is null or approval_v is null or kind_v is null or kind_v not in ('individual','group')
   or (kind_v='individual' and cap<>1) or (not accept_v and reserve<>0)
   or coach_v is null or length(coach_v) not between 1 and 100
   or location_v is null or length(location_v) not between 1 and 160 or length(notes_v)>1000 then
   raise exception 'Verifică tipul, capacitatea, voucherele și datele antrenamentului.';
 end if;
 select count(*) filter(where b.status in ('CONFIRMED','COMPLETED'))::int,
        count(*) filter(where b.status in ('CONFIRMED','COMPLETED') and b.voucher_id is null)::int
 into occupied,standard_occupied from training.bookings b where b.slot_id=sid;
 if cap<occupied or cap-reserve<standard_occupied then
   raise exception 'Capacitatea sau locurile standard sunt insuficiente pentru rezervările existente.';
 end if;
 if not accept_v and exists(select 1 from training.bookings b where b.slot_id=sid and b.voucher_id is not null and b.status in ('PENDING','CONFIRMED','COMPLETED')) then
   raise exception 'Există rezervări sau cereri cu voucher. Nu poți dezactiva voucherele.';
 end if;
 if (ns is distinct from s.starts or ne is distinct from s.ends) and exists(
   select 1 from training.bookings b join training.bookings other
   on other.player=b.player and other.slot_id<>sid and other.status in ('PENDING','CONFIRMED')
   join training.slots os on os.id=other.slot_id
   where b.slot_id=sid and b.status in ('PENDING','CONFIRMED')
   and not os.cancelled and os.starts<ne and os.ends>ns
 ) then raise exception 'Noul interval se suprapune cu o altă programare a unui participant.'; end if;
 update training.slots set starts=ns,ends=ne,coach=coach_v,location=location_v,
 notes=notes_v,kind=kind_v,capacity=cap,accepts_vouchers=accept_v,
 reserved_vouchers=reserve,approval=approval_v where id=sid;
 return jsonb_build_object('id',sid,'updated',true);
end $$;
revoke all on function training.edit_slot(jsonb) from public,anon,authenticated;
grant execute on function training.edit_slot(jsonb) to authenticated;
create function public.training_edit_slot(payload jsonb) returns jsonb
language sql security invoker set search_path='' as $$ select training.edit_slot(payload); $$;
revoke all on function public.training_edit_slot(jsonb) from public,anon,authenticated;
grant execute on function public.training_edit_slot(jsonb) to authenticated;
