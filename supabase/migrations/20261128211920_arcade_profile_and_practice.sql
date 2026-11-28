create schema arcade;
revoke all on schema arcade from public,anon,authenticated;
create table arcade.profiles (
 player uuid primary key references auth.users(id) on delete cascade,
 coins bigint not null default 0 check(coins>=0),
 earned bigint not null default 0 check(earned>=coins),
 avatar jsonb not null default '{"sex":"male","hair":"short","hairColor":"brown","beard":"none","skin":"medium"}',
 inventory text[] not null default '{}',
 wood text not null default 'classic', rubber text not null default 'standard',
 clothes text not null default 'shirt', glasses boolean not null default false, cap boolean not null default false,
 specials jsonb not null default '{"freeze":0,"sober":0,"precision":0}',
 active_special text check(active_special in ('freeze','sober','precision')),
 remaining int not null default 0 check(remaining between 0 and 3),
 hits int not null default 0 check(hits>=0), mug int check(mug between 42 and 410),
 token uuid, started timestamptz,
 shot_wood text not null default 'classic',shot_rubber text not null default 'standard',
 updated_at timestamptz not null default now(),
 check((remaining=0 and active_special is null) or (remaining>0 and active_special is not null))
);
alter table arcade.profiles enable row level security;
revoke all on all tables in schema arcade from public,anon,authenticated;
create function arcade.catalog() returns jsonb language sql immutable set search_path='' as $$
 select '{"control":8,"speed":12,"grip":6,"fast":8,"glasses":4,"cap":5,"hoodie":7,"jersey":6}'::jsonb
$$;
create function arcade.snapshot(p arcade.profiles) returns jsonb language sql stable set search_path='' as $$
 select jsonb_build_object('coins',p.coins,'earned',p.earned,'avatar',p.avatar,'inventory',p.inventory,
 'wood',p.wood,'rubber',p.rubber,'clothes',p.clothes,'glasses',p.glasses,'cap',p.cap,
 'specials',p.specials,'active_special',p.active_special,'remaining',p.remaining,'hits',p.hits)
$$;
create or replace function arcade.cup_flight(cups jsonb, angle int, power int)
returns jsonb
language plpgsql immutable strict set search_path = '' as $$
declare
  x float8 := 548;
  y float8 := 238;
  previous_x float8;
  previous_y float8;
  rim_x float8;
  vx float8 := -(180 + 3 * power) * cos(radians(angle::float8));
  vy float8 := -(180 + 3 * power) * sin(radians(angle::float8));
  -- Wall face at x=16 and tabletop at y=300, with a ball radius of 6.
  wall_limit constant float8 := 22;
  table_limit constant float8 := 294;
  rim_height constant float8 := 250;
  bounces int := 0;
  wall_bounces int := 0;
  mug float8;
  hit boolean := false;
  frames jsonb := '[[548,238]]';
begin
  if angle not between 15 and 75 or power not between 10 and 120 then
    raise exception 'Unghi sau intensitate invalidă.';
  end if;

  for step in 1..300 loop
    previous_x := x;
    previous_y := y;
    vy := vy + 580.0 / 60;
    x := x + vx / 60;
    y := y + vy / 60;

    if vx < 0 and x <= wall_limit then
      x := wall_limit + (wall_limit - x) * 0.84;
      vx := -vx * 0.84;
      wall_bounces := wall_bounces + 1;
    end if;

    for mug in select value::float8 from jsonb_array_elements_text(cups) loop
      if previous_y < rim_height and y >= rim_height then
        rim_x := previous_x + (x - previous_x) * (rim_height - previous_y) / (y - previous_y);
        if abs(rim_x - mug) <= 14 then
          x := mug;
          y := 275;
          hit := true;
          exit;
        elsif abs(rim_x - mug) <= 24 then
          vy := -abs(vy) * 0.55;
          y := rim_height - 1;
          vx := case when rim_x > mug then abs(vx) else -abs(vx) end * 0.55;
        end if;
      elsif y > rim_height and previous_y > rim_height and y < table_limit
        and (previous_x - mug) * (x - mug) > 0
        and abs(previous_x - mug) >= 22 and abs(x - mug) < 22 then
        x := mug + sign(previous_x - mug) * 22;
        vx := -vx * 0.55;
      end if;
    end loop;

    if y >= table_limit and vy > 0 then
      y := table_limit;
      vy := -vy * 0.76;
      vx := vx * 0.88;
      bounces := bounces + 1;
    end if;

    frames := frames || jsonb_build_array(jsonb_build_array(round(x::numeric, 1), round(y::numeric, 1)));
    exit when hit or x > 606 or bounces >= 5;
  end loop;
  return jsonb_build_object('frames', frames, 'score', hit::integer,
                            'bounces', bounces, 'wall_bounces', wall_bounces);
end $$;
create function arcade.portal(action text,payload jsonb default '{}'::jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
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
   p.specials:=jsonb_set(p.specials,array[item],to_jsonb((p.specials->>item)::int-1));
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
   if p.remaining>0 then p.remaining:=p.remaining-1;if p.remaining=0 then p.active_special:=null;end if;end if;
   if random()<0.14 then
     drop_item:=(array['freeze','sober','precision'])[1+floor(random()*3)::int];
     if (p.specials->>drop_item)::int<5 then
       p.specials:=jsonb_set(p.specials,array[drop_item],to_jsonb((p.specials->>drop_item)::int+1));
     else drop_item:=null;end if;
   end if;
 end if;
 update arcade.profiles set coins=p.coins,earned=p.earned,avatar=p.avatar,inventory=p.inventory,
 wood=p.wood,rubber=p.rubber,clothes=p.clothes,glasses=p.glasses,cap=p.cap,
 specials=p.specials,active_special=p.active_special,remaining=p.remaining,hits=p.hits,
 mug=p.mug,token=p.token,started=p.started,shot_wood=p.shot_wood,shot_rubber=p.shot_rubber,updated_at=now() where player=uid;
 if action='throw' then return flight||jsonb_build_object('hits',p.hits,'profile',arcade.snapshot(p),'drop',drop_item);
 elsif action in ('serve','activate') and p.token is not null then
   max_power:=least(120,case when p.shot_wood='speed' then 120 else 100 end+case when p.shot_rubber='fast' then 10 else 0 end);
   guide_count:=case when p.shot_wood='control' then 23 else 11 end+case when p.shot_rubber='grip' then 6 else 0 end;
   return jsonb_build_object('token',p.token,'cups',jsonb_build_array(p.mug),'hits',p.hits,'elapsed',greatest(0,extract(epoch from clock_timestamp()-p.started)),
   'maxPower',max_power,'guideCount',guide_count,'special',p.active_special,'remaining',p.remaining,'profile',arcade.snapshot(p));
 end if;
 return arcade.snapshot(p);
end $$;
revoke all on all functions in schema arcade from public,anon,authenticated;
grant usage on schema arcade to authenticated;
grant execute on function arcade.portal(text,jsonb) to authenticated;
create function public.arcade_play(action text,payload jsonb default '{}'::jsonb) returns jsonb
language sql security invoker set search_path='' as $$ select arcade.portal(action,payload); $$;
revoke all on function public.arcade_play(text,jsonb) from public,anon,authenticated;
grant execute on function public.arcade_play(text,jsonb) to authenticated;
