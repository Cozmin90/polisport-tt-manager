-- BeerPong preview. All game state is stored in the existing private test schema.
create table tombola_test.bp_editions (
  id uuid primary key default gen_random_uuid(),
  title text not null check (length(trim(title)) between 1 and 100),
  starts timestamptz not null,
  ends timestamptz not null check (isfinite(ends) and ends > starts),
  roles text[] not null,
  categories text[] not null,
  prize_count integer not null check (prize_count > 0),
  prizes integer[] not null default '{}' check (cardinality(prizes) in (0, prize_count))
);
create table tombola_test.bp_entries (
  edition uuid not null references tombola_test.bp_editions(id),
  player uuid not null,
  demo boolean not null,
  name text not null,
  voucher_name text not null,
  points integer not null default 0 check (points >= 0),
  serves integer not null default 0,
  reached timestamptz not null default clock_timestamp(),
  started timestamptz,
  token uuid,
  mug integer,
  next_throw timestamptz,
  last_throw jsonb,
  primary key (edition, player, demo)
);
create index bp_entries_official_rank on tombola_test.bp_entries
  (edition, points desc, (serves > 0) desc, reached, player) where not demo;
create table tombola_test.bp_templates (
  edition uuid not null references tombola_test.bp_editions(id),
  number integer not null,
  image text not null,
  primary key (edition, number)
);
create table tombola_test.bp_default_templates (
  number integer primary key check (number > 0),
  image text not null
);
alter table tombola_test.bp_editions enable row level security;
alter table tombola_test.bp_entries enable row level security;
alter table tombola_test.bp_templates enable row level security;
alter table tombola_test.bp_default_templates enable row level security;

create function tombola_test.bp_eligibility(e tombola_test.bp_editions, uid uuid) returns jsonb
language plpgsql stable set search_path='' as $$
declare
  p public.players;
  category text;
  reason text;
begin
  select * into p from public.players where id=uid;
  if found then
    category := case when coalesce(p.mp_max,p.mp,2)<20 then 'HOBBY'
                     when coalesce(p.mp_max,p.mp,2)<40 then 'ADVANCED' else 'ELITE' end;
  end if;
  reason := case
    when uid is null then 'Autentifică-te pentru a participa.'
    when p.id is null then 'Completează profilul de jucător în Contul meu.'
    when not category=any(e.categories) then
      format('Categoria ta este %s. Această ediție admite %s.',
        case category when 'HOBBY' then 'Hobby' when 'ADVANCED' then 'Avansați' else 'Elite' end,
        (select string_agg(case c when 'HOBBY' then 'Hobby' when 'ADVANCED' then 'Avansați' else 'Elite' end, ', ' order by i)
         from unnest(e.categories) with ordinality a(c,i)))
    when p.upb_role='guest' then 'Jucătorii invitați pot participa la această ediție în modul demo.'
    when coalesce(trim(p.upb_role),'') not in ('student','employee','alumni','partner')
      then 'Completează afilierea UPB în Contul meu pentru a te putea înscrie oficial.'
    when p.upb_role='partner' and nullif(trim(p.upb_partner_name),'') is null
      then 'Completează denumirea partenerului UPB în Contul meu.'
    when p.upb_role<>'partner' and (coalesce(p.upb_center,'') not in ('BUC','PIT') or nullif(trim(p.upb_faculty),'') is null)
      then 'Completează centrul universitar și facultatea în Contul meu.'
    when not p.upb_role=any(e.roles) then 'Afilierea ta UPB nu se află printre cele admise la această ediție.'
  end;
  return jsonb_build_object('eligible',reason is null,'reason',reason,'category',category);
end $$;

-- Only the fields appropriate for a public board leave the private schema.
create function tombola_test.bp_board(e tombola_test.bp_editions, moment timestamptz)
returns table(place bigint, player uuid, name text, points int, serves int, voucher int)
language sql stable set search_path='' as $$
  select r, b.player, b.name, b.points, b.serves,
         case when moment>=e.ends and b.serves>0 and r<=e.prize_count then coalesce(e.prizes[r::int],r::int) end
  from (select b.*,row_number() over(order by b.points desc,(b.serves>0) desc,b.reached,b.player) r
        from tombola_test.bp_entries b where b.edition=e.id and not b.demo) b
  order by r;
$$;

create function public.beerpong_lab_editions() returns jsonb
language sql stable security definer set search_path='' as $$
  select coalesce(jsonb_agg(to_jsonb(d) order by d.starts desc,d.id),'[]')
  from (select e.id,e.title,e.starts,e.ends,e.roles,e.categories,e.prize_count,
          case when statement_timestamp()>=e.ends then 'closed' when statement_timestamp()<e.starts then 'scheduled' else 'open' end as state,
          (select count(*) from tombola_test.bp_entries b where b.edition=e.id and not b.demo) participants
        from tombola_test.bp_editions e) d;
$$;

create function public.beerpong_lab_event(p_id uuid) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare
  e tombola_test.bp_editions;
  uid uuid := auth.uid();
  moment timestamptz := statement_timestamp();
  standings jsonb;
begin
  select * into e from tombola_test.bp_editions where id=p_id;
  if not found then raise exception 'Competiția nu a fost găsită.'; end if;
  select coalesce(jsonb_agg(jsonb_build_object('rank',b.place,'name',b.name,'points',b.points,
      'serves',b.serves,'mine',coalesce(b.player=uid,false),'voucher',b.voucher) order by b.place),'[]')
    into standings from tombola_test.bp_board(e,moment) b;
  return jsonb_build_object('event',to_jsonb(e)-'prizes','board',standings,'now',moment,
    'open',moment>=e.starts and moment<e.ends,'closed',moment>=e.ends,'eligibility',tombola_test.bp_eligibility(e,uid),
    'demo_points',(select points from tombola_test.bp_entries where edition=e.id and player=uid and demo));
end $$;

create function public.beerpong_lab_create(payload jsonb) returns uuid
language plpgsql security definer set search_path='' as $$
declare
  e tombola_test.bp_editions;
  allowed text[];
  cats text[];
  nums integer[];
  total int := (payload->>'prize_count')::int;
  n int;
  img text;
begin
  if auth.uid() is null or not public.is_admin() then
    raise exception 'Doar administratorii pot publica ediții.' using errcode='42501';
  end if;
  select coalesce(array_agg(value::int order by i),'{}') into nums
    from jsonb_array_elements_text(coalesce(payload->'prizes','[]')) with ordinality v(value,i);
  if total is null or total<1 or cardinality(nums) not in (0,total)
     or exists(select from unnest(nums) a(serial) where serial is null or serial<=0)
     or cardinality(nums)<>(select count(distinct s) from unnest(nums) s) then
    raise exception 'Verifică numărul de premii și seriile voucherelor.';
  end if;
  select array_agg(value order by i) into allowed from jsonb_array_elements_text(payload->'roles') with ordinality v(value,i);
  select array_agg(value order by i) into cats from jsonb_array_elements_text(payload->'categories') with ordinality v(value,i);
  if coalesce(cardinality(allowed),0)=0 or array_position(allowed,null) is not null
     or not allowed <@ array['student','employee','partner','alumni'] then raise exception 'Selectează afilierile UPB admise.'; end if;
  if coalesce(cardinality(cats),0)=0 or array_position(cats,null) is not null
     or not cats <@ array['HOBBY','ADVANCED','ELITE'] then raise exception 'Selectează categoriile de joc admise.'; end if;
  if (payload->>'ends')::timestamptz<=clock_timestamp() or (payload->>'ends')::timestamptz<=(payload->>'starts')::timestamptz then
    raise exception 'Închiderea trebuie să fie în viitor și după deschidere.';
  end if;
  insert into tombola_test.bp_editions(title,starts,ends,roles,categories,prizes,prize_count)
    values(trim(payload->>'title'),(payload->>'starts')::timestamptz,(payload->>'ends')::timestamptz,allowed,cats,nums,total) returning * into e;
  for n,img in select key::int,value from jsonb_each_text(coalesce(payload->'images','{}')) loop
    if (case when cardinality(nums)=0 then n not between 1 and total else not n=any(nums) end) then
      raise exception 'Modelul nu corespunde unui voucher premiat.';
    end if;
    if img is null or length(img)>1000000 or left(img,23)<>'data:image/jpeg;base64,' then raise exception 'Imagine neacceptată.'; end if;
    insert into tombola_test.bp_templates values(e.id,n,img);
  end loop;
  return e.id;
end $$;

create table tombola_test.bp_profiles (
 player uuid primary key references auth.users(id) on delete cascade,
 coins bigint not null default 0 check(coins>=0),
 earned bigint not null default 0 check(earned>=coins),
 avatar jsonb not null default '{}',
 inventory text[] not null default '{}',
 wood text not null default 'classic', rubber text not null default 'standard',
 gear jsonb not null default '{}', last_throw jsonb,
 specials jsonb not null default '{"freeze":0,"sober":0,"precision":0}',
 active_special text check(active_special in ('freeze','sober','precision')),
 remaining int not null default 0 check(remaining between 0 and 5),
 hits int not null default 0 check(hits>=0), mug int check(mug between 42 and 410),
 token uuid, started timestamptz,
 shot_wood text not null default 'classic',shot_rubber text not null default 'standard',
 updated_at timestamptz not null default now(),
 check((remaining=0 and active_special is null) or (remaining>0 and active_special is not null))
);
alter table tombola_test.bp_profiles enable row level security;
alter table tombola_test.bp_profiles add column next_throw timestamptz not null default '-infinity';
create table tombola_test.bp_competition_state (
 edition uuid not null, player uuid not null, demo boolean not null,
 wood text not null default 'classic', rubber text not null default 'standard',
 active_special text check(active_special in ('freeze','sober','precision')),
 remaining int not null default 0 check(remaining between 0 and 5),
 used int not null default 0 check(used between 0 and 3),
 primary key(edition,player,demo),
 foreign key(edition,player,demo) references tombola_test.bp_entries(edition,player,demo) on delete cascade,
 check((remaining=0 and active_special is null) or (remaining>0 and active_special is not null))
);
alter table tombola_test.bp_competition_state enable row level security;

alter table tombola_test.bp_competition_state add column used_types text[] not null default '{}';
alter table tombola_test.bp_competition_state add constraint arcade_used_types_limit check(cardinality(used_types)<=3);
alter table tombola_test.bp_profiles add constraint arcade_special_stock check(
 (specials->>'freeze')::int between 0 and 1 and (specials->>'sober')::int between 0 and 1 and (specials->>'precision')::int between 0 and 1
);
create or replace function tombola_test.bp_cup_flight(cups jsonb, angle int, power int)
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

create table tombola_test.bp_items (
 id text primary key, slot text not null, price integer not null check (price > 0)
);
alter table tombola_test.bp_items enable row level security;
insert into tombola_test.bp_items values
 ('control','wood',8),('speed','wood',12),('club-socks','socks',4),('track-pants','bottom',12),
 ('jersey','top',8),('warmup','top',15),('vest','top',14),('cap','head',8),('beanie','head',8),
 ('glasses','eyes',6),('court-shoes','feet',12);

create function tombola_test.bp_init(uid uuid) returns void language plpgsql set search_path='' as $$
begin
 if exists(select from tombola_test.bp_profiles p where p.player=uid) then return; end if;
 -- Carry earlier account balances and valid purchases forward once. Subsequent play is independent.
 insert into tombola_test.bp_profiles(player,coins,earned,inventory,wood,specials)
 select uid,p.coins,p.earned,array(select distinct i.id from unnest(p.inventory) old(id)
  join tombola_test.bp_items i on i.id=case old.id when 'hoodie' then 'warmup' else old.id end),
  p.wood,p.specials from arcade.profiles p where p.player=uid on conflict do nothing;
 insert into tombola_test.bp_profiles(player) values(uid) on conflict do nothing;
end $$;

create function tombola_test.bp_snapshot(p tombola_test.bp_profiles) returns jsonb language sql stable set search_path='' as $$
 select jsonb_build_object('coins',p.coins,'earned',p.earned,'inventory',p.inventory,'gear',p.gear,
 'wood',p.wood,'rubber','standard','appearance',p.avatar,'specials',p.specials,'remaining',0,'active_special',null,'hits',p.hits)
$$;

create function tombola_test.bp_reward(earned bigint, stock jsonb) returns text language sql immutable set search_path='' as $$
 select kind from unnest(array['freeze','precision','sober']) with ordinality item(kind,n)
 where earned>0 and earned%50=0 and coalesce((stock->>kind)::int,0)=0
 order by mod(n-1-(earned/50-1)%3+3,3) limit 1
$$;
CREATE OR REPLACE FUNCTION tombola_test.bp_portal(action text, payload jsonb DEFAULT '{}'::jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
 uid uuid:=auth.uid(); p tombola_test.bp_profiles%rowtype; a jsonb; item text; cost int; k text; drop_item text;
 max_power int; guide_count int; amplitude float8; phase float8; angle int; power int; actual_angle int;
 actual_power int; elapsed float8; flight jsonb; score int; choices int[];
begin
 if uid is null then raise exception 'Autentifică-te pentru progresul Arcade.' using errcode='42501';end if;
 if action is null or action not in ('view','avatar','buy','equip','reset','serve','activate','throw') then raise exception 'Acțiune necunoscută.';end if;
 payload:=coalesce(payload,'{}'::jsonb);
 if action='activate' then raise exception 'Specialele se folosesc doar în concurs.'; end if;
 perform tombola_test.bp_init(uid);
 select * into p from tombola_test.bp_profiles where player=uid for update;
 if action='view' then return tombola_test.bp_snapshot(p);
 elsif action='avatar' then
   a:=payload->'appearance';
   if payload->>'owner' is distinct from uid::text or jsonb_typeof(a) is distinct from 'object' or length(a::text)>900 or
      coalesce(a->>'selected','') not in ('male','female') or jsonb_typeof(a->'looks'->'male') is distinct from 'object' or
      jsonb_typeof(a->'looks'->'female') is distinct from 'object' then raise exception 'Aspect invalid.';end if;
   update tombola_test.bp_profiles set avatar=a where player=uid;
   return jsonb_build_object('saved',true);
 elsif action='buy' then
   item:=payload->>'item';select i.price into cost from tombola_test.bp_items i where i.id=item;
   if cost is null then raise exception 'Articol necunoscut.'; end if;
   if item=any(p.inventory) then return tombola_test.bp_snapshot(p); end if;
   if p.coins<cost then raise exception 'Nu ai suficiente puncte Arcade.';end if;
   p.coins:=p.coins-cost;p.inventory:=array_append(p.inventory,item);
 elsif action='equip' then
   item:=payload->>'item';k:=payload->>'kind';
   if k='outfit' and item='original' then p.gear:='{}';
   elsif k='wood' and item='classic' then p.wood:='classic';
   elsif k in ('socks','bottom','top','head','eyes','feet') and item='original' then p.gear:=p.gear-k;
   elsif item=any(p.inventory) and exists(select from tombola_test.bp_items i where i.id=item and i.slot=k) then
    if k='wood' then p.wood:=item;else p.gear:=jsonb_set(p.gear,array[k],to_jsonb(item));end if;
   else raise exception 'Articolul nu este deblocat pentru această categorie.';end if;
 elsif action='reset' then
   p.hits:=0;p.token:=null;p.mug:=null;
 elsif action='serve' then
   if p.token is null then
     if p.mug is null or p.active_special is distinct from 'freeze' then
       select array_agg(x) into choices from generate_series(42,410) x where p.mug is null or abs(x-p.mug)>=48;
       p.mug:=choices[1+floor(random()*cardinality(choices))::int];
     end if;
     p.token:=gen_random_uuid();p.started:=clock_timestamp();p.shot_wood:=p.wood;p.shot_rubber:=p.rubber;
   end if;
 elsif action='throw' then
   if p.last_throw->>'token'=payload->>'token' then return p.last_throw||jsonb_build_object('profile',tombola_test.bp_snapshot(p));end if;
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
   flight:=tombola_test.bp_cup_flight(jsonb_build_array(p.mug),actual_angle,actual_power);
   score:=(flight->>'score')::int;
   p.hits:=p.hits+score;p.coins:=p.coins+score;p.earned:=p.earned+score;p.token:=null;
   p.next_throw:=clock_timestamp()+make_interval(secs=>greatest(0.5,(jsonb_array_length(flight->'frames')-1)/60.0));
   if p.remaining>0 then p.remaining:=p.remaining-1;if p.remaining=0 then p.active_special:=null;end if;end if;
   if score=1 then
     drop_item:=tombola_test.bp_reward(p.earned,p.specials);
     if drop_item is not null then p.specials:=jsonb_set(p.specials,array[drop_item],'1');end if;
   end if;
   p.last_throw:=flight||jsonb_build_object('token',payload->>'token','hits',p.hits,'drop',drop_item);

 end if;
 update tombola_test.bp_profiles set coins=p.coins,earned=p.earned,avatar=p.avatar,inventory=p.inventory,
 wood=p.wood,rubber=p.rubber,gear=p.gear,last_throw=p.last_throw,
 specials=p.specials,active_special=p.active_special,remaining=p.remaining,hits=p.hits,
 mug=p.mug,token=p.token,started=p.started,shot_wood=p.shot_wood,shot_rubber=p.shot_rubber,next_throw=p.next_throw,updated_at=now() where player=uid;
 if action='throw' then return flight||jsonb_build_object('hits',p.hits,'profile',tombola_test.bp_snapshot(p),'drop',drop_item);
 elsif action in ('serve','activate') and p.token is not null then
   max_power:=least(120,case when p.shot_wood='speed' then 120 else 100 end+case when p.shot_rubber='fast' then 10 else 0 end);
   guide_count:=case when p.shot_wood='control' then 36 when p.shot_wood='speed' then 26 else 11 end+case when p.shot_rubber='grip' then 6 else 0 end;
   return jsonb_build_object('token',p.token,'cups',jsonb_build_array(p.mug),'hits',p.hits,'elapsed',greatest(0,extract(epoch from clock_timestamp()-p.started)),
   'maxPower',max_power,'guideCount',guide_count,'shotWood',p.shot_wood,'shotRubber',p.shot_rubber,'special',p.active_special,'remaining',p.remaining,'profile',tombola_test.bp_snapshot(p));
 end if;
 return tombola_test.bp_snapshot(p);
end $function$
;
CREATE OR REPLACE FUNCTION public.beerpong_lab_play(action text, payload jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  e tombola_test.bp_editions;
  entry tombola_test.bp_entries;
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
  ap tombola_test.bp_profiles%rowtype;
  gear tombola_test.bp_competition_state%rowtype;
  item text;
  max_power int;
  guide_count int;
  score_delta int;
  reward text;
begin
  if uid is null then raise exception 'Autentifică-te pentru a participa.' using errcode='42501'; end if;
  if action is null or action not in ('join','cups','throw','voucher','activate') then raise exception 'Acțiune necunoscută.'; end if;
  select * into e from tombola_test.bp_editions where id=(payload->>'id')::uuid;
  if not found then raise exception 'Competiția nu a fost găsită.'; end if;
  if action='voucher' then
    select b.voucher,x.voucher_name into win,winner from tombola_test.bp_board(e,clock_timestamp()) b
      join tombola_test.bp_entries x on x.edition=e.id and x.player=b.player and not x.demo where b.player=uid;
    if win is null or practice then raise exception 'Voucher indisponibil.'; end if;
    return jsonb_build_object('number',win,'name',winner,'image',coalesce(
      (select x.image from tombola_test.bp_templates x where x.edition=e.id and x.number=win),
      (select x.image from tombola_test.bp_default_templates x where x.number=win)));
  end if;
  select * into entry from tombola_test.bp_entries b where b.edition=e.id and b.player=uid and b.demo=practice for update;
  moment:=clock_timestamp();
  if action='throw' and entry.last_throw->>'token'=payload->>'token' then return entry.last_throw||jsonb_build_object('profile',(select tombola_test.bp_snapshot(p) from tombola_test.bp_profiles p where p.player=uid)); end if;
  if moment<e.starts or moment>=e.ends then raise exception 'Participarea este închisă pentru această ediție.'; end if;
  if action='join' then
    if entry.player is null then
      eligibility := tombola_test.bp_eligibility(e,uid);
      if not practice and not (eligibility->>'eligible')::boolean then
        raise exception '% Poți juca demo, în afara concursului.',eligibility->>'reason';
      end if;
      select coalesce(nullif(trim(p.full_name),''),nullif(trim(concat_ws(' ',p.first_name,p.last_name)),'')),
             nullif(trim(p.display_name),'') into profile_name,public_name from public.players p where p.id=uid;
      if position('@' in public_name)>0 then public_name:=null; end if;
      if position('@' in profile_name)>0 then profile_name:=null; end if;
      insert into tombola_test.bp_entries(edition,player,demo,name,voucher_name)
        values(e.id,uid,practice,coalesce(public_name,profile_name,'Jucător'),coalesce(profile_name,public_name,'Jucător'))
        on conflict do nothing;
    end if;
    return jsonb_build_object('joined',true);
  end if;
  if entry.player is null then raise exception 'Înscrie-te sau pornește jocul demo.'; end if;
  perform tombola_test.bp_init(uid);
  select * into ap from tombola_test.bp_profiles where player=uid for update;
  insert into tombola_test.bp_competition_state(edition,player,demo) values(e.id,uid,practice) on conflict do nothing;
  select * into gear from tombola_test.bp_competition_state g where g.edition=e.id and g.player=uid and g.demo=practice for update;
  if action='activate' then
    if practice then raise exception 'Specialele se folosesc doar în concurs.';end if;
    item:=payload->>'special';
    if coalesce(item,'') not in ('freeze','sober','precision') then raise exception 'Specială necunoscută.';end if;
    if entry.token is null or moment<entry.next_throw then raise exception 'Pregătește mingea înainte de activare.';end if;
    if gear.remaining>0 then raise exception 'Așteaptă terminarea specialei active.';end if;
    if (ap.specials->>item)::int<=0 then raise exception 'Nu ai această specială.';end if;
    if not practice and item=any(gear.used_types) then raise exception 'Ai folosit deja această specială în ediția curentă.';end if;
    if not practice and gear.used>=3 then raise exception 'Ai folosit toate cele 3 speciale permise în această ediție.';end if;
    if not practice then
      ap.specials:=jsonb_set(ap.specials,array[item],to_jsonb((ap.specials->>item)::int-1));
      update tombola_test.bp_profiles set specials=ap.specials,updated_at=now() where player=uid;
      gear.used:=gear.used+1;gear.used_types:=array_append(gear.used_types,item);
    end if;
    gear.active_special:=item;gear.remaining:=5;
    update tombola_test.bp_competition_state g set active_special=gear.active_special,remaining=gear.remaining,used=gear.used,used_types=gear.used_types where g.edition=e.id and g.player=uid and g.demo=practice;
  end if;
  if action in ('cups','activate') then
    if entry.token is null then
      previous:=(entry.last_throw->>'mug')::int;
      if gear.active_special='freeze' and previous is not null then target:=previous;
      else select pos into target from generate_series(42,410) pos where previous is null or abs(pos-previous)>=48 order by random() limit 1;end if;
      gear.wood:=ap.wood;gear.rubber:=ap.rubber;
      update tombola_test.bp_competition_state g set wood=gear.wood,rubber=gear.rubber where g.edition=e.id and g.player=uid and g.demo=practice;
      update tombola_test.bp_entries b set token=gen_random_uuid(),started=moment,mug=target
        where b.edition=e.id and b.player=uid and b.demo=practice returning * into entry;
    end if;
    max_power:=least(120,case when gear.wood='speed' then 120 else 100 end+case when gear.rubber='fast' then 10 else 0 end);
    guide_count:=case when gear.wood='control' then 36 when gear.wood='speed' then 26 else 11 end+case when gear.rubber='grip' then 6 else 0 end;
    return jsonb_build_object('cups',jsonb_build_array(entry.mug),'token',entry.token,'hits',entry.points,'elapsed',extract(epoch from clock_timestamp()-entry.started),'maxPower',max_power,'guideCount',guide_count,'special',gear.active_special,'remaining',gear.remaining,'used',gear.used,'usedTypes',gear.used_types,'shotWood',gear.wood,'shotRubber',gear.rubber,'profile',tombola_test.bp_snapshot(ap));
  end if;
  if entry.token is null or entry.token is distinct from (payload->>'token')::uuid then raise exception 'Pregătește o aruncare nouă.'; end if;
  if moment<entry.next_throw then raise exception 'Așteaptă ca mingea precedentă să își încheie traiectoria.'; end if;
  max_power:=least(120,case when gear.wood='speed' then 120 else 100 end+case when gear.rubber='fast' then 10 else 0 end);
  angle:=(payload->>'angle')::int; power:=(payload->>'power')::int;
  if angle is null or power is null or angle not between 15 and 75 or power not between 10 and max_power then raise exception 'Unghi sau intensitate invalidă.'; end if;
  amplitude:=(case gear.active_special when 'sober' then 0 when 'precision' then 0.2 else 1 end)*14*entry.points::float8/(entry.points+5.0);
  phase:=extract(epoch from moment-entry.started)*(2.2+amplitude/8);
  angle:=greatest(15,least(75,round(angle+amplitude*sin(phase))::int));
  power:=greatest(10,least(max_power,round(power+0.65*amplitude*sin(phase*1.37))::int));
  flight:=tombola_test.bp_cup_flight(jsonb_build_array(entry.mug),angle,power);
  score_delta:=(flight->>'score')::int;
  hits:=entry.points+score_delta;
  if gear.remaining>0 then gear.remaining:=gear.remaining-1;if gear.remaining=0 then gear.active_special:=null;end if;end if;
  update tombola_test.bp_competition_state g set active_special=gear.active_special,remaining=gear.remaining where g.edition=e.id and g.player=uid and g.demo=practice;
  if practice then
    ap.coins:=ap.coins+score_delta;ap.earned:=ap.earned+score_delta;
    if score_delta=1 then
      reward:=tombola_test.bp_reward(ap.earned,ap.specials);
      if reward is not null then ap.specials:=jsonb_set(ap.specials,array[reward],'1');end if;
    end if;
    update tombola_test.bp_profiles set coins=ap.coins,earned=ap.earned,specials=ap.specials,updated_at=now() where player=uid;
  end if;
  flight:=flight||jsonb_build_object('token',entry.token,'hits',hits,'mug',entry.mug,'profile',tombola_test.bp_snapshot(ap),'special',gear.active_special,'remaining',gear.remaining,'used',gear.used,'usedTypes',gear.used_types,'drop',reward);
  update tombola_test.bp_entries b set points=hits,serves=b.serves+1,reached=case when hits>b.points then moment else b.reached end,
    next_throw=moment+make_interval(secs=>(jsonb_array_length(flight->'frames')-1)/60.0),
    mug=null,token=null,started=null,last_throw=flight where b.edition=e.id and b.player=uid and b.demo=practice;
  return flight;
end $function$
;

create function public.beerpong_lab_arcade(action text,payload jsonb default '{}') returns jsonb
language sql security definer set search_path='' as $$select tombola_test.bp_portal(action,payload)$$;
revoke all on function public.beerpong_lab_editions(),public.beerpong_lab_event(uuid),public.beerpong_lab_create(jsonb),
 public.beerpong_lab_play(text,jsonb),public.beerpong_lab_arcade(text,jsonb) from public,anon,authenticated;
grant execute on function public.beerpong_lab_editions(),public.beerpong_lab_event(uuid) to anon,authenticated;
grant execute on function public.beerpong_lab_create(jsonb),public.beerpong_lab_play(text,jsonb),public.beerpong_lab_arcade(text,jsonb) to authenticated;

do $$declare f regprocedure;begin
 for f in select p.oid::regprocedure from pg_proc p where p.pronamespace='tombola_test'::regnamespace and left(p.proname,3)='bp_'
 loop execute format('revoke all on function %s from public,anon,authenticated',f);end loop;
end$$;
