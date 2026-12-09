-- Keep account contact numbers out of the publicly readable player directory.
create table training.player_contacts (
 player_id uuid primary key references public.players(id) on delete cascade deferrable initially deferred,
 phone text not null,
 updated_at timestamptz not null default now()
);
alter table training.player_contacts enable row level security;
revoke all on training.player_contacts from public,anon,authenticated;
insert into training.player_contacts(player_id,phone)
 select id,trim(phone) from public.players where nullif(trim(phone),'') is not null;
update public.players set phone=null where phone is not null;
-- Compatibility with existing server-side admin updates and legacy clients.
-- Null/empty legacy writes are ignored; explicit deletion uses the authorized RPC.
create function training.capture_legacy_phone() returns trigger
language plpgsql security definer set search_path='' as $$
begin
 if nullif(trim(new.phone),'') is not null then
   insert into training.player_contacts(player_id,phone) values(new.id,trim(new.phone))
    on conflict(player_id) do update set phone=excluded.phone,updated_at=now();
 end if;
 new.phone:=null;
 return new;
end $$;
revoke all on function training.capture_legacy_phone() from public,anon,authenticated;
create trigger training_capture_legacy_phone before insert or update of phone on public.players
 for each row execute function training.capture_legacy_phone();
create function training.profile_phone(p_player uuid) returns text
language sql stable set search_path='' as $$ select c.phone from training.player_contacts c where c.player_id=p_player $$;
revoke all on function training.profile_phone(uuid) from public,anon,authenticated;
create function training.player_contact(p_action text,p_phone text,p_player uuid) returns jsonb
language plpgsql security definer set search_path='' as $$
declare uid uuid:=auth.uid(); target uuid:=coalesce(p_player,uid); normalized text;
begin
 if uid is null or (target<>uid and not coalesce(public.is_admin(),false)) then
   raise exception 'Acces nepermis.' using errcode='42501';
 end if;
 if not exists(select 1 from public.players pl where pl.id=target) then raise exception 'Profilul nu există.'; end if;
 if p_action='view' then
   return jsonb_build_object('phone',training.profile_phone(target));
 elsif p_action='save' then
   if nullif(trim(p_phone),'') is null then
     delete from training.player_contacts where player_id=target;
     return jsonb_build_object('phone',null);
   end if;
   normalized:=training.normalize_phone(p_phone);
   if normalized is null then raise exception 'Introdu un număr de telefon valid (07… sau +40…).'; end if;
   insert into training.player_contacts(player_id,phone) values(target,normalized)
     on conflict(player_id) do update set phone=excluded.phone,updated_at=now();
   return jsonb_build_object('phone',normalized);
 end if;
 raise exception 'Acțiune necunoscută.';
end $$;
revoke all on function training.player_contact(text,text,uuid) from public,anon,authenticated;
grant execute on function training.player_contact(text,text,uuid) to authenticated;
create function public.player_contact(p_action text,p_phone text default null,p_player uuid default null) returns jsonb
language sql security invoker set search_path='' as $$ select training.player_contact(p_action,p_phone,p_player) $$;
revoke all on function public.player_contact(text,text,uuid) from public,anon,authenticated;
grant execute on function public.player_contact(text,text,uuid) to authenticated;

CREATE OR REPLACE FUNCTION training.portal(action text, payload jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
 uid uuid:=auth.uid();
 admin boolean:=false;
 s training.slots%rowtype;
 booking training.bookings%rowtype;
 voucher training.vouchers%rowtype;
 sid uuid;
 vid uuid;
 player_id uuid;
 start_local timestamp;
 end_local timestamp;
 repeats int;
 cap int;
 reserve int;
 accept_v boolean;
 approval_v boolean;
 kind_v text;
 count_confirmed int;
 count_standard int;
 st text;
 gift_code text;
 label_v text;
 phone_v text;
 i int;
 result jsonb;
begin
 if action is null or action not in ('view','request','cancel','claim','publish','manage','cancel_slot','issue','find_players','update_contact','admin_add_booking','admin_player_vouchers') then
   raise exception 'Acțiune necunoscută.';
 end if;
 payload:=coalesce(payload,'{}'::jsonb);
 if uid is not null then admin:=coalesce(public.is_admin(),false); end if;
 if action<>'view' and uid is null then raise exception 'Autentifică-te mai întâi.' using errcode='42501'; end if;
 if action in ('publish','manage','cancel_slot','issue','find_players','admin_add_booking','admin_player_vouchers') and not admin then
   raise exception 'Acces rezervat administratorilor.' using errcode='42501';
 end if;
 if action='view' then
   if admin then
     perform pg_advisory_xact_lock(79268431::bigint);
     insert into training.vouchers(source,owner,serial,edition)
       select 'beerpong',win.player,lpad(win.voucher::text,greatest(3,length(win.voucher::text)),'0'),e.id
       from beerpong.editions e cross join lateral beerpong.board(e,statement_timestamp()) win
       where e.ends<=statement_timestamp() and win.voucher is not null
       on conflict(edition,owner) do nothing;
   elsif uid is not null then perform training.sync_prizes(uid); end if;
   return jsonb_build_object('admin',admin,
    'profile_phone',(select training.normalize_phone(training.profile_phone(pl.id)) from public.players pl where pl.id=uid),
    'slots',coalesce((select jsonb_agg(jsonb_build_object(
      'id',sl.id,'starts',sl.starts,'ends',sl.ends,'coach',sl.coach,'location',sl.location,
      'notes',sl.notes,'kind',sl.kind,'capacity',sl.capacity,'accepts_vouchers',sl.accepts_vouchers,
      'reserved_vouchers',sl.reserved_vouchers,'approval',sl.approval,'cancelled',sl.cancelled,
      'free',greatest(0,sl.capacity-c.total),
      'standard_free',greatest(0,least(sl.capacity-c.total,sl.capacity-sl.reserved_vouchers-c.standard)),
      'pending',c.pending) order by sl.starts,sl.id)
      from training.slots sl cross join lateral (
       select count(*) filter(where bk.status in ('CONFIRMED','COMPLETED'))::int total,
        count(*) filter(where bk.status in ('CONFIRMED','COMPLETED') and bk.voucher_id is null)::int standard,
        count(*) filter(where bk.status='PENDING')::int pending
       from training.bookings bk where bk.slot_id=sl.id) c
      where (not sl.cancelled and sl.starts>statement_timestamp())
       or (admin and sl.ends>statement_timestamp()-interval '90 days')
       or exists(select 1 from training.bookings bk where bk.slot_id=sl.id and bk.player=uid)),'[]'::jsonb),
    'bookings',coalesce((select jsonb_agg(jsonb_build_object('id',bk.id,'slot_id',bk.slot_id,'status',bk.status,
      'name',case when admin then coalesce(nullif(trim(pl.full_name),''),nullif(trim(pl.display_name),''),'Jucător') else null end,
      'phone',case when admin or bk.player=uid then coalesce(bk.contact_phone,training.normalize_phone(training.profile_phone(pl.id))) else null end,
      'voucher_serial',vv.serial,'voucher_source',vv.source,'created_at',bk.created_at,'mine',bk.player=uid)
      order by (vv.id is not null) desc,bk.created_at,bk.id)
      from training.bookings bk join training.slots sl on sl.id=bk.slot_id
      left join training.vouchers vv on vv.id=bk.voucher_id left join public.players pl on pl.id=bk.player
      where bk.player=uid or (admin and sl.ends>statement_timestamp()-interval '90 days')),'[]'::jsonb),
    'vouchers',coalesce((select jsonb_agg(jsonb_build_object('id',vv.id,'serial',vv.serial,'source',vv.source,
      'edition_title',e.title,'state',case when exists(select 1 from training.bookings bk where bk.voucher_id=vv.id and bk.status='COMPLETED') then 'USED'
       when exists(select 1 from training.bookings bk where bk.voucher_id=vv.id and bk.status in ('PENDING','CONFIRMED')) then 'RESERVED' else 'AVAILABLE' end)
      order by vv.created_at desc) from training.vouchers vv left join beerpong.editions e on e.id=vv.edition where vv.owner=uid),'[]'::jsonb),
    'issued',case when admin then coalesce((select jsonb_agg(jsonb_build_object('serial',vv.serial,'code',case when vv.owner is null then vv.code else null end,
      'source',vv.source,'recipient',coalesce(nullif(trim(pl.full_name),''),nullif(trim(pl.display_name),'')),'claimed',vv.owner is not null,'state',case when exists(select 1 from training.bookings bk where bk.voucher_id=vv.id and bk.status='COMPLETED') then 'USED'
      when exists(select 1 from training.bookings bk where bk.voucher_id=vv.id and bk.status in ('PENDING','CONFIRMED')) then 'RESERVED' else 'AVAILABLE' end) order by vv.created_at desc)
      from training.vouchers vv left join public.players pl on pl.id=vv.owner where vv.source in ('gift','admin','beerpong')),'[]'::jsonb) else '[]'::jsonb end);
 end if;
 if action='find_players' then
   if length(trim(coalesce(payload->>'query','')))<2 then return '[]'::jsonb; end if;
   return coalesce((select jsonb_agg(to_jsonb(p)) from (select pl.id,coalesce(nullif(trim(pl.full_name),''),nullif(trim(pl.display_name),''),'Jucător') name
     from public.players pl join auth.users au on au.id=pl.id
     where strpos(lower(coalesce(pl.full_name,'')||' '||coalesce(pl.display_name,'')),lower(trim(payload->>'query')))>0
     order by name limit 20) p),'[]'::jsonb);
 end if;
 -- Serialize writes; checking capacity, voucher use and overlapping bookings is atomic.
 perform pg_advisory_xact_lock(79268431::bigint);
 if action='admin_player_vouchers' then
   player_id:=(payload->>'player')::uuid;
   if player_id is null or not exists(select 1 from public.players pl join auth.users au on au.id=pl.id where pl.id=player_id) then
     raise exception 'Alege un jucător cu un cont valid.';
   end if;
   perform training.sync_prizes(player_id);
   return coalesce((select jsonb_agg(jsonb_build_object('id',vv.id,'serial',vv.serial,'source',vv.source,'edition_title',e.title,'state','AVAILABLE') order by vv.created_at,vv.id)
      from training.vouchers vv left join beerpong.editions e on e.id=vv.edition
      where vv.owner=player_id and not exists(select 1 from training.bookings bk where bk.voucher_id=vv.id and bk.status in ('PENDING','CONFIRMED','COMPLETED'))),'[]'::jsonb);
 elsif action='publish' then
   start_local:=(payload->>'starts')::timestamp; end_local:=(payload->>'ends')::timestamp;
   repeats:=coalesce((payload->>'weeks')::int,1); cap:=(payload->>'capacity')::int;
   reserve:=coalesce((payload->>'reserved_vouchers')::int,0);
   accept_v:=coalesce((payload->>'accepts_vouchers')::boolean,true);
   approval_v:=coalesce((payload->>'approval')::boolean,true); kind_v:=payload->>'kind';
   if start_local is null or end_local is null or end_local<=start_local or not isfinite(start_local) or not isfinite(end_local)
     or start_local at time zone 'Europe/Bucharest'<=statement_timestamp() or end_local-start_local>interval '12 hours'
     or repeats not between 1 and 12 then raise exception 'Verifică intervalul și recurența.'; end if;
   for i in 0..repeats-1 loop
     insert into training.slots(starts,ends,coach,location,notes,kind,capacity,accepts_vouchers,reserved_vouchers,approval,created_by)
     values ((start_local+i*interval '1 week') at time zone 'Europe/Bucharest',(end_local+i*interval '1 week') at time zone 'Europe/Bucharest',
      trim(payload->>'coach'),trim(payload->>'location'),trim(coalesce(payload->>'notes','')),kind_v,cap,accept_v,reserve,approval_v,uid);
   end loop;
   return jsonb_build_object('created',repeats);
 elsif action='issue' then
   label_v:=trim(coalesce(payload->>'serial',''));
   if length(label_v) not between 1 and 100 then raise exception 'Introdu numărul voucherului.'; end if;
   if label_v ~ '^[0-9]+$' then
     if training.serial_reserved(label_v::numeric) then raise exception 'Seria este deja utilizată sau rezervată.'; end if;
     label_v:=lpad((label_v::numeric)::text,greatest(3,length((label_v::numeric)::text)),'0');
   end if;
   player_id:=nullif(payload->>'player','')::uuid;
   if player_id is not null and not exists(select 1 from public.players pl join auth.users au on au.id=pl.id where pl.id=player_id) then
     raise exception 'Jucătorul nu are un cont valid.';
   end if;
   gift_code:=case when player_id is null then replace(gen_random_uuid()::text,'-','') else null end;
   insert into training.vouchers(source,owner,serial,code) values(case when player_id is null then 'gift' else 'admin' end,player_id,label_v,gift_code)
     returning id into vid;
   return jsonb_build_object('id',vid,'code',gift_code,'serial',label_v);
 elsif action in ('claim','request') then
   if not exists(select 1 from public.players pl where pl.id=uid) then raise exception 'Completează mai întâi profilul de jucător.'; end if;
   if action='request' then
     phone_v:=training.normalize_phone(payload->>'phone');
     if phone_v is null and not (payload ? 'phone') then
       select training.normalize_phone(training.profile_phone(pl.id)) into phone_v from public.players pl where pl.id=uid;
     end if;
     if phone_v is null then raise exception 'Introdu un număr de telefon valid pentru contactul privind antrenamentul (de exemplu 07… sau +40…).'; end if;
   end if;
   perform training.sync_prizes(uid);
   gift_code:=lower(replace(trim(coalesce(payload->>'code','')),'-',''));
   vid:=nullif(payload->>'voucher','')::uuid;
   if gift_code<>'' and vid is not null then raise exception 'Alege un singur voucher.'; end if;
   if gift_code<>'' then
     select * into voucher from training.vouchers vv where vv.code=gift_code and (vv.owner is null or vv.owner=uid) for update;
     if not found then raise exception 'Cod de voucher invalid sau deja revendicat.'; end if;
     if voucher.owner is null then update training.vouchers set owner=uid where id=voucher.id; end if;
     vid:=voucher.id;
   elsif vid is not null then
     select * into voucher from training.vouchers vv where vv.id=vid and vv.owner=uid for update;
     if not found then raise exception 'Voucher indisponibil.'; end if;
   end if;
   if action='claim' then
     if gift_code='' then raise exception 'Introdu codul unic al voucherului.'; end if;
     return jsonb_build_object('claimed',true);
   end if;
   sid:=(payload->>'slot')::uuid;
   select * into s from training.slots sl where sl.id=sid for update;
   if not found or s.cancelled or s.starts<=clock_timestamp() then raise exception 'Intervalul nu mai este disponibil.'; end if;
   if vid is not null then
     if not s.accepts_vouchers then raise exception 'Acest interval nu acceptă vouchere.'; end if;
     if exists(select 1 from training.bookings bk where bk.voucher_id=vid and bk.status in ('PENDING','CONFIRMED','COMPLETED')) then
       raise exception 'Voucherul este deja rezervat sau utilizat.';
     end if;
   end if;
   if exists(select 1 from training.bookings bk join training.slots sl on sl.id=bk.slot_id
    where bk.player=uid and bk.status in ('PENDING','CONFIRMED') and sl.starts<s.ends and sl.ends>s.starts) then
     raise exception 'Ai deja o rezervare sau cerere care se suprapune acestui interval.';
   end if;
   select count(*)::int,count(*) filter(where bk.voucher_id is null)::int into count_confirmed,count_standard
     from training.bookings bk where bk.slot_id=s.id and bk.status in ('CONFIRMED','COMPLETED');
   if count_confirmed>=s.capacity or (vid is null and count_standard>=s.capacity-s.reserved_vouchers) then
     raise exception 'Nu mai sunt locuri disponibile pentru acest tip de rezervare.';
   end if;
   st:=case when s.approval then 'PENDING' else 'CONFIRMED' end;
   insert into training.bookings(slot_id,player,voucher_id,status,contact_phone) values(s.id,uid,vid,st,phone_v) returning id into sid;
   return jsonb_build_object('id',sid,'status',st);
 elsif action='admin_add_booking' then
   player_id:=(payload->>'player')::uuid;
   if player_id is null or not exists(select 1 from public.players pl join auth.users au on au.id=pl.id where pl.id=player_id) then
     raise exception 'Alege un jucător cu un cont valid.';
   end if;
   sid:=(payload->>'slot')::uuid;
   select * into s from training.slots sl where sl.id=sid for update;
   if not found or s.cancelled or s.starts<=clock_timestamp() then raise exception 'Intervalul nu mai este disponibil.'; end if;
   if exists(select 1 from training.bookings bk where bk.slot_id=s.id and bk.player=player_id and bk.status in ('PENDING','CONFIRMED','COMPLETED')) then
     raise exception 'Jucătorul are deja o cerere sau rezervare pentru acest interval. Gestionează cererea existentă.';
   end if;
   if exists(select 1 from training.bookings bk join training.slots sl on sl.id=bk.slot_id where bk.player=player_id
      and bk.status in ('PENDING','CONFIRMED') and not sl.cancelled and sl.starts<s.ends and sl.ends>s.starts) then
     raise exception 'Jucătorul are deja o programare care se suprapune acestui interval.';
   end if;
   vid:=nullif(payload->>'voucher','')::uuid;
   gift_code:=lower(replace(trim(coalesce(payload->>'code','')),'-',''));
   if vid is not null and gift_code<>'' then raise exception 'Alege un singur voucher.'; end if;
   if gift_code<>'' then
     select * into voucher from training.vouchers vv where vv.code=gift_code and (vv.owner is null or vv.owner=player_id) for update;
     if not found then raise exception 'Cod de voucher invalid sau revendicat de alt jucător.'; end if;
     vid:=voucher.id;
   elsif vid is not null then
     select * into voucher from training.vouchers vv where vv.id=vid and vv.owner=player_id for update;
     if not found then raise exception 'Voucherul nu aparține jucătorului.'; end if;
   end if;
   if vid is not null then
     if not s.accepts_vouchers then raise exception 'Intervalul nu acceptă vouchere.'; end if;
     if exists(select 1 from training.bookings bk where bk.voucher_id=vid and bk.status in ('PENDING','CONFIRMED','COMPLETED')) then
       raise exception 'Voucherul este deja rezervat sau utilizat.';
     end if;
   end if;
   select count(*)::int,count(*) filter(where bk.voucher_id is null)::int into count_confirmed,count_standard
     from training.bookings bk where bk.slot_id=s.id and bk.status in ('CONFIRMED','COMPLETED');
   if count_confirmed>=s.capacity or (vid is null and count_standard>=s.capacity-s.reserved_vouchers) then
     raise exception 'Nu mai sunt locuri disponibile pentru acest tip de rezervare.';
   end if;
   if vid is null and exists(select 1 from training.bookings bk where bk.slot_id=s.id and bk.status='PENDING' and bk.voucher_id is not null) then
     raise exception 'Confirmă mai întâi cererile cu voucher.';
   end if;
   phone_v:=training.normalize_phone(nullif(trim(payload->>'phone'),''));
   if nullif(trim(payload->>'phone'),'') is not null and phone_v is null then raise exception 'Numărul de telefon nu este valid.'; end if;
   if phone_v is null then select training.normalize_phone(training.profile_phone(pl.id)) into phone_v from public.players pl where pl.id=player_id; end if;
   if vid is not null and voucher.owner is null then update training.vouchers set owner=player_id where id=vid; end if;
   insert into training.bookings(slot_id,player,status,contact_phone,voucher_id) values(s.id,player_id,'CONFIRMED',phone_v,vid) returning id into sid;
   insert into training.notifications(booking_id,player,status) values(sid,player_id,'CONFIRMED')
     on conflict(booking_id) do nothing;
   return jsonb_build_object('id',sid,'status','CONFIRMED');
 elsif action='update_contact' then
   phone_v:=training.normalize_phone(payload->>'phone');
   if phone_v is null then raise exception 'Introdu un număr de telefon valid.'; end if;
   select * into booking from training.bookings bk where bk.id=(payload->>'booking')::uuid and bk.player=uid for update;
   if not found or booking.status not in ('PENDING','CONFIRMED') then raise exception 'Rezervarea nu poate fi modificată.'; end if;
   select * into s from training.slots sl where sl.id=booking.slot_id;
   if s.cancelled or s.starts<=clock_timestamp() then raise exception 'Poți modifica telefonul doar pentru un antrenament viitor.'; end if;
   update training.bookings set contact_phone=phone_v,updated_at=now() where id=booking.id;
   return jsonb_build_object('updated',true);
 elsif action='cancel_slot' then
   sid:=(payload->>'slot')::uuid;
   select * into s from training.slots sl where sl.id=sid for update;
   if not found or s.cancelled or s.starts<=clock_timestamp() then raise exception 'Poți anula doar un interval viitor.'; end if;
   update training.slots set cancelled=true where id=sid;
   update training.bookings set status='CANCELLED',updated_at=now() where slot_id=sid and status in ('PENDING','CONFIRMED');
   return jsonb_build_object('cancelled',true);
 elsif action in ('cancel','manage') then
   select * into booking from training.bookings bk where bk.id=(payload->>'booking')::uuid for update;
   if not found or (action='cancel' and booking.player<>uid) then raise exception 'Rezervarea nu există.'; end if;
   select * into s from training.slots sl where sl.id=booking.slot_id for update;
   st:=case when action='cancel' then 'CANCELLED' else payload->>'status' end;
   if st='CONFIRMED' then
     if booking.status<>'PENDING' or s.cancelled or s.starts<=clock_timestamp() then raise exception 'Cererea nu mai poate fi confirmată.'; end if;
     select count(*)::int,count(*) filter(where bk.voucher_id is null)::int into count_confirmed,count_standard
     from training.bookings bk where bk.slot_id=s.id and bk.status in ('CONFIRMED','COMPLETED');
     if count_confirmed>=s.capacity or (booking.voucher_id is null and count_standard>=s.capacity-s.reserved_vouchers) then
       raise exception 'Nu mai sunt locuri disponibile.';
     end if;
     if booking.voucher_id is null and exists(select 1 from training.bookings bk where bk.slot_id=s.id and bk.status='PENDING' and bk.voucher_id is not null) then
       raise exception 'Confirmă mai întâi cererile cu voucher.';
     end if;
   elsif st='COMPLETED' then
     if booking.status<>'CONFIRMED' or s.starts>clock_timestamp() then raise exception 'Antrenamentul nu poate fi marcat efectuat încă.'; end if;
   elsif st='REJECTED' then
     if booking.status<>'PENDING' then raise exception 'Doar cererile în așteptare pot fi respinse.'; end if;
   elsif st='CANCELLED' then
     if booking.status not in ('PENDING','CONFIRMED') or (action='cancel' and s.starts<=clock_timestamp()) then
       raise exception 'Rezervarea nu mai poate fi anulată online.';
     end if;
   else raise exception 'Stare nepermisă.';
   end if;
   update training.bookings set status=st,updated_at=now() where id=booking.id;
   return jsonb_build_object('status',st);
 end if;
 raise exception 'Acțiune necunoscută.';
end $function$
;

