-- Arcade rewards can be tested freely in demo and spent once in official editions.
alter table arcade.profiles add column next_throw timestamptz not null default '-infinity';
create table arcade.competition_state (
 edition uuid not null, player uuid not null, demo boolean not null,
 wood text not null default 'classic', rubber text not null default 'standard',
 active_special text check(active_special in ('freeze','sober','precision')),
 remaining int not null default 0 check(remaining between 0 and 3),
 used int not null default 0 check(used between 0 and 3),
 primary key(edition,player,demo),
 foreign key(edition,player,demo) references beerpong.entries(edition,player,demo) on delete cascade,
 check((remaining=0 and active_special is null) or (remaining>0 and active_special is not null))
);
alter table arcade.competition_state enable row level security;
revoke all on arcade.competition_state from public,anon,authenticated;
CREATE OR REPLACE FUNCTION arcade.portal(action text, payload jsonb DEFAULT '{}'::jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
 uid uuid:=auth.uid(); p arcade.profiles%rowtype; a jsonb; item text; cost int; k text; drop_item text;
 max_power int; guide_count int; amplitude float8; phase float8; angle int; power int; actual_angle int;
 actual_power int; elapsed float8; flight jsonb; score int; choices int[];
begin
 if uid is null then raise exception 'Autentifică-te pentru progresul Arcade.' using errcode='42501';end if;
 if action is null or action not in ('view','avatar','buy','equip','reset','serve','activate','throw') then raise exception 'Acțiune necunoscută.';end if;
 payload:=coalesce(payload,'{}'::jsonb);
 insert into arcade.profiles(player) values(uid) on conflict(player) do nothing;
 select * into p from arcade.profiles where player=uid for update;
 if action='avatar' then
   a:=payload->'avatar';
   if jsonb_typeof(a) is distinct from 'object' or coalesce(a->>'sex','') not in ('male','female') or
      coalesce(a->>'hair','') not in ('short','long','curly','bun','bald') or coalesce(a->>'hairColor','') not in ('black','brown','blond','red','silver') or
      coalesce(a->>'beard','') not in ('none','stubble','full') or coalesce(a->>'skin','') not in ('light','medium','dark') then raise exception 'Avatar invalid.';end if;
   p.avatar:=jsonb_build_object('sex',a->>'sex','hair',a->>'hair','hairColor',a->>'hairColor','beard',case when a->>'sex'='male' then a->>'beard' else 'none' end,'skin',a->>'skin');
 elsif action='buy' then
   item:=payload->>'item';cost:=(arcade.catalog()->>item)::int;
   if cost is null then raise exception 'Articol necunoscut.';end if;
   if item=any(p.inventory) then raise exception 'Ai deja acest articol.';end if;
   if p.coins<cost then raise exception 'Nu ai suficiente puncte Arcade.';end if;
   p.coins:=p.coins-cost;p.inventory:=array_append(p.inventory,item);
 elsif action='equip' then
   item:=payload->>'item';k:=payload->>'kind';
   if item is null or k is null then raise exception 'Echipament invalid.';end if;
   if k='wood' and (item='classic' or (item in ('control','speed') and item=any(p.inventory))) then p.wood:=item;
   elsif k='rubber' and (item='standard' or (item in ('grip','fast') and item=any(p.inventory))) then p.rubber:=item;
   elsif k='clothes' and (item='shirt' or (item in ('hoodie','jersey') and item=any(p.inventory))) then p.clothes:=item;
   elsif k='glasses' and (item='off' or (item='glasses' and item=any(p.inventory))) then p.glasses:=item='glasses';
   elsif k='cap' and (item='off' or (item='cap' and item=any(p.inventory))) then p.cap:=item='cap';
   else raise exception 'Articolul nu este deblocat.';end if;
   if k in ('wood','rubber') then p.token:=null;end if;
 elsif action='reset' then
   p.hits:=0;p.token:=null;p.mug:=null;
 elsif action='activate' then
   item:=payload->>'special';
   if coalesce(item,'') not in ('freeze','sober','precision') then raise exception 'Specială necunoscută.';end if;
   if p.token is null then raise exception 'Pregătește mingea înainte de activare.';end if;
   if p.remaining>0 then raise exception 'Așteaptă terminarea specialei active.';end if;
   if coalesce((p.specials->>item)::int,0)<=0 then raise exception 'Nu ai această specială.';end if;
   -- Demo testing never spends the competition stock.
   p.active_special:=item;p.remaining:=3;
 elsif action='serve' then
   if p.token is null then
     if p.mug is null or p.active_special is distinct from 'freeze' then
       select array_agg(x) into choices from generate_series(42,410) x where p.mug is null or abs(x-p.mug)>=48;
       p.mug:=choices[1+floor(random()*cardinality(choices))::int];
     end if;
     p.token:=gen_random_uuid();p.started:=clock_timestamp();p.shot_wood:=p.wood;p.shot_rubber:=p.rubber;
   end if;
 elsif action='throw' then
   if p.token is null or (payload->>'token')::uuid is distinct from p.token then raise exception 'Pregătește o aruncare nouă.';end if;
   elapsed:=greatest(0,extract(epoch from clock_timestamp()-p.started));
   if clock_timestamp()<p.next_throw then raise exception 'Așteaptă finalul loviturii precedente.';end if;
   if elapsed<0.25 then raise exception 'Așteaptă pregătirea mingii.';end if;
   max_power:=least(120,case when p.shot_wood='speed' then 120 else 100 end+case when p.shot_rubber='fast' then 10 else 0 end);
   angle:=(payload->>'angle')::int;power:=(payload->>'power')::int;
   if angle is null or angle not between 15 and 75 or power is null or power not between 10 and max_power then raise exception 'Unghi sau intensitate invalidă.';end if;
   amplitude:=case when p.active_special='sober' then 0 else 14.0*p.hits/(p.hits+5.0) end;
   phase:=elapsed*(2.2+amplitude/8);
   actual_angle:=greatest(15,least(75,round(angle+amplitude*sin(phase))::int));
   actual_power:=greatest(10,least(max_power,round(power+0.65*amplitude*sin(phase*1.37))::int));
   flight:=arcade.cup_flight(jsonb_build_array(p.mug),actual_angle,actual_power);
   score:=(flight->>'score')::int;
   p.hits:=p.hits+score;p.coins:=p.coins+score;p.earned:=p.earned+score;p.token:=null;
   p.next_throw:=clock_timestamp()+make_interval(secs=>greatest(0.5,(jsonb_array_length(flight->'frames')-1)/60.0));
   if p.remaining>0 then p.remaining:=p.remaining-1;if p.remaining=0 then p.active_special:=null;end if;end if;
   if score=1 and random()<0.25 and ((p.specials->>'freeze')::int+(p.specials->>'sober')::int+(p.specials->>'precision')::int)<3 then
     drop_item:=(array['freeze','sober','precision'])[1+floor(random()*3)::int];
     if (p.specials->>drop_item)::int<5 then
       p.specials:=jsonb_set(p.specials,array[drop_item],to_jsonb((p.specials->>drop_item)::int+1));
     else drop_item:=null;end if;
   end if;
 end if;
 update arcade.profiles set coins=p.coins,earned=p.earned,avatar=p.avatar,inventory=p.inventory,
 wood=p.wood,rubber=p.rubber,clothes=p.clothes,glasses=p.glasses,cap=p.cap,
 specials=p.specials,active_special=p.active_special,remaining=p.remaining,hits=p.hits,
 mug=p.mug,token=p.token,started=p.started,shot_wood=p.shot_wood,shot_rubber=p.shot_rubber,next_throw=p.next_throw,updated_at=now() where player=uid;
 if action='throw' then return flight||jsonb_build_object('hits',p.hits,'profile',arcade.snapshot(p),'drop',drop_item);
 elsif action in ('serve','activate') and p.token is not null then
   max_power:=least(120,case when p.shot_wood='speed' then 120 else 100 end+case when p.shot_rubber='fast' then 10 else 0 end);
   guide_count:=case when p.shot_wood='control' then 23 else 11 end+case when p.shot_rubber='grip' then 6 else 0 end;
   return jsonb_build_object('token',p.token,'cups',jsonb_build_array(p.mug),'hits',p.hits,'elapsed',greatest(0,extract(epoch from clock_timestamp()-p.started)),
   'maxPower',max_power,'guideCount',guide_count,'special',p.active_special,'remaining',p.remaining,'profile',arcade.snapshot(p));
 end if;
 return arcade.snapshot(p);
end $function$
;
create or replace function public.beerpong_play(action text, payload jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare
  e beerpong.editions;
  entry beerpong.entries;
  uid uuid := auth.uid();
  practice boolean := coalesce((payload->>'demo')::boolean,false);
  eligibility jsonb;
  moment timestamptz;
  previous int;
  target int;
  angle int;
  power int;
  amplitude float8;
  phase float8;
  flight jsonb;
  hits int;
  win int;
  winner text;
  profile_name text;
  public_name text;
  ap arcade.profiles%rowtype;
  gear arcade.competition_state%rowtype;
  item text;
  max_power int;
  guide_count int;
  score_delta int;
  reward text;
begin
  if uid is null then raise exception 'Autentifică-te pentru a participa.' using errcode='42501'; end if;
  if action is null or action not in ('join','cups','throw','voucher','activate') then raise exception 'Acțiune necunoscută.'; end if;
  select * into e from beerpong.editions where id=(payload->>'id')::uuid;
  if not found then raise exception 'Competiția nu a fost găsită.'; end if;
  if action='voucher' then
    select b.voucher,x.voucher_name into win,winner from beerpong.board(e,clock_timestamp()) b
      join beerpong.entries x on x.edition=e.id and x.player=b.player and not x.demo where b.player=uid;
    if win is null or practice then raise exception 'Voucher indisponibil.'; end if;
    return jsonb_build_object('number',win,'name',winner,'image',coalesce(
      (select x.image from beerpong.templates x where x.edition=e.id and x.number=win),
      (select x.image from beerpong.default_templates x where x.number=win)));
  end if;
  select * into entry from beerpong.entries b where b.edition=e.id and b.player=uid and b.demo=practice for update;
  moment:=clock_timestamp();
  if action='throw' and entry.last_throw->>'token'=payload->>'token' then return entry.last_throw; end if;
  if moment<e.starts or moment>=e.ends then raise exception 'Participarea este închisă pentru această ediție.'; end if;
  if action='join' then
    if entry.player is null then
      eligibility := beerpong.eligibility(e,uid);
      if not practice and not (eligibility->>'eligible')::boolean then
        raise exception '% Poți juca demo, în afara concursului.',eligibility->>'reason';
      end if;
      select coalesce(nullif(trim(p.full_name),''),nullif(trim(concat_ws(' ',p.first_name,p.last_name)),'')),
             nullif(trim(p.display_name),'') into profile_name,public_name from public.players p where p.id=uid;
      if position('@' in public_name)>0 then public_name:=null; end if;
      if position('@' in profile_name)>0 then profile_name:=null; end if;
      insert into beerpong.entries(edition,player,demo,name,voucher_name)
        values(e.id,uid,practice,coalesce(public_name,profile_name,'Jucător'),coalesce(profile_name,public_name,'Jucător'))
        on conflict do nothing;
    end if;
    return jsonb_build_object('joined',true);
  end if;
  if entry.player is null then raise exception 'Înscrie-te sau pornește jocul demo.'; end if;
  insert into arcade.profiles(player) values(uid) on conflict(player) do nothing;
  select * into ap from arcade.profiles where player=uid for update;
  insert into arcade.competition_state(edition,player,demo) values(e.id,uid,practice) on conflict do nothing;
  select * into gear from arcade.competition_state g where g.edition=e.id and g.player=uid and g.demo=practice for update;
  if action='activate' then
    item:=payload->>'special';
    if coalesce(item,'') not in ('freeze','sober','precision') then raise exception 'Specială necunoscută.';end if;
    if entry.token is null or moment<entry.next_throw then raise exception 'Pregătește mingea înainte de activare.';end if;
    if gear.remaining>0 then raise exception 'Așteaptă terminarea specialei active.';end if;
    if (ap.specials->>item)::int<=0 then raise exception 'Nu ai această specială.';end if;
    if not practice and gear.used>=3 then raise exception 'Ai folosit toate cele 3 speciale permise în această ediție.';end if;
    if not practice then
      ap.specials:=jsonb_set(ap.specials,array[item],to_jsonb((ap.specials->>item)::int-1));
      update arcade.profiles set specials=ap.specials,updated_at=now() where player=uid;
      gear.used:=gear.used+1;
    end if;
    gear.active_special:=item;gear.remaining:=3;
    update arcade.competition_state g set active_special=gear.active_special,remaining=gear.remaining,used=gear.used where g.edition=e.id and g.player=uid and g.demo=practice;
  end if;
  if action in ('cups','activate') then
    if entry.token is null then
      previous:=(entry.last_throw->>'mug')::int;
      if gear.active_special='freeze' and previous is not null then target:=previous;
      else select pos into target from generate_series(42,410) pos where previous is null or abs(pos-previous)>=48 order by random() limit 1;end if;
      gear.wood:=ap.wood;gear.rubber:=ap.rubber;
      update arcade.competition_state g set wood=gear.wood,rubber=gear.rubber where g.edition=e.id and g.player=uid and g.demo=practice;
      update beerpong.entries b set token=gen_random_uuid(),started=moment,mug=target
        where b.edition=e.id and b.player=uid and b.demo=practice returning * into entry;
    end if;
    max_power:=least(120,case when gear.wood='speed' then 120 else 100 end+case when gear.rubber='fast' then 10 else 0 end);
    guide_count:=case when gear.wood='control' then 23 else 11 end+case when gear.rubber='grip' then 6 else 0 end;
    return jsonb_build_object('cups',jsonb_build_array(entry.mug),'token',entry.token,'hits',entry.points,'elapsed',extract(epoch from clock_timestamp()-entry.started),'maxPower',max_power,'guideCount',guide_count,'special',gear.active_special,'remaining',gear.remaining,'used',gear.used,'profile',arcade.snapshot(ap)||jsonb_build_object('wood',gear.wood,'rubber',gear.rubber));
  end if;
  if entry.token is null or entry.token is distinct from (payload->>'token')::uuid then raise exception 'Pregătește o aruncare nouă.'; end if;
  if moment<entry.next_throw then raise exception 'Așteaptă ca mingea precedentă să își încheie traiectoria.'; end if;
  max_power:=least(120,case when gear.wood='speed' then 120 else 100 end+case when gear.rubber='fast' then 10 else 0 end);
  angle:=(payload->>'angle')::int; power:=(payload->>'power')::int;
  if angle is null or power is null or angle not between 15 and 75 or power not between 10 and max_power then raise exception 'Unghi sau intensitate invalidă.'; end if;
  amplitude:=case when gear.active_special='sober' then 0 else 14*entry.points::float8/(entry.points+5.0) end;
  phase:=extract(epoch from moment-entry.started)*(2.2+amplitude/8);
  angle:=greatest(15,least(75,round(angle+amplitude*sin(phase))::int));
  power:=greatest(10,least(max_power,round(power+0.65*amplitude*sin(phase*1.37))::int));
  flight:=arcade.cup_flight(jsonb_build_array(entry.mug),angle,power);
  score_delta:=(flight->>'score')::int;
  hits:=entry.points+score_delta;
  if gear.remaining>0 then gear.remaining:=gear.remaining-1;if gear.remaining=0 then gear.active_special:=null;end if;end if;
  update arcade.competition_state g set active_special=gear.active_special,remaining=gear.remaining where g.edition=e.id and g.player=uid and g.demo=practice;
  if practice then
    ap.coins:=ap.coins+score_delta;ap.earned:=ap.earned+score_delta;
    if score_delta=1 and random()<0.25 and ((ap.specials->>'freeze')::int+(ap.specials->>'sober')::int+(ap.specials->>'precision')::int)<3 then
      reward:=(array['freeze','sober','precision'])[1+floor(random()*3)::int];
      ap.specials:=jsonb_set(ap.specials,array[reward],to_jsonb((ap.specials->>reward)::int+1));
    end if;
    update arcade.profiles set coins=ap.coins,earned=ap.earned,specials=ap.specials,updated_at=now() where player=uid;
  end if;
  flight:=flight||jsonb_build_object('token',entry.token,'hits',hits,'mug',entry.mug,'profile',arcade.snapshot(ap),'special',gear.active_special,'remaining',gear.remaining,'used',gear.used,'drop',reward);
  update beerpong.entries b set points=hits,serves=b.serves+1,reached=case when hits>b.points then moment else b.reached end,
    next_throw=moment+make_interval(secs=>(jsonb_array_length(flight->'frames')-1)/60.0),
    mug=null,token=null,started=null,last_throw=flight where b.edition=e.id and b.player=uid and b.demo=practice;
  return flight;
end $$;
