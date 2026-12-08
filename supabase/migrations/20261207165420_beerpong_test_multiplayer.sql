-- Private rooms inside the established test area. Opponents get the same five targets.
create table tombola_test.bp_rooms (
 id uuid primary key default gen_random_uuid(), code text unique not null default upper(left(replace(gen_random_uuid()::text,'-',''),10)),
 host uuid not null references auth.users(id) on delete cascade, request uuid not null,
 title text not null check(length(trim(title)) between 1 and 70), kind text not null check(kind in ('duel','league')),
 state text not null default 'lobby' check(state in ('lobby','playing','finished','cancelled')),
 created timestamptz not null default now(), unique(host,request)
);
create table tombola_test.bp_members (
 room uuid references tombola_test.bp_rooms on delete cascade, player uuid references auth.users(id) on delete cascade,
 name text not null, joined timestamptz not null default clock_timestamp(), primary key(room,player),
 used text[] not null default '{}', active text, remaining int not null default 0 check(remaining between 0 and 5), frozen int
);
create index bp_members_player on tombola_test.bp_members(player,room);
create table tombola_test.bp_matches (
 id uuid primary key default gen_random_uuid(), room uuid not null references tombola_test.bp_rooms on delete cascade,
 a uuid not null, b uuid not null, targets integer[] not null check(cardinality(targets)=5),
 ta int not null default 0 check(ta between 0 and 5), tb int not null default 0 check(tb between 0 and 5),
 ga int not null default 0 check(ga between 0 and ta), gb int not null default 0 check(gb between 0 and tb),
 token uuid, started timestamptz, mug int, wood text,
 check(a<b and ta between tb and tb+1), unique(room,a,b),
 foreign key(room,a) references tombola_test.bp_members(room,player) on delete cascade,
 foreign key(room,b) references tombola_test.bp_members(room,player) on delete cascade
);
create table tombola_test.bp_turns (
 token uuid primary key, match_id uuid not null references tombola_test.bp_matches on delete cascade,
 player uuid not null, ordinal int not null check(ordinal between 1 and 5), result jsonb not null, unique(match_id,player,ordinal)
);
alter table tombola_test.bp_turns enable row level security;
revoke all on tombola_test.bp_turns from public,anon,authenticated;
alter table tombola_test.bp_rooms enable row level security;
alter table tombola_test.bp_members enable row level security;
alter table tombola_test.bp_matches enable row level security;
revoke all on tombola_test.bp_rooms,tombola_test.bp_members,tombola_test.bp_matches from public,anon,authenticated;

create function tombola_test.bp_room_view(r tombola_test.bp_rooms,uid uuid) returns jsonb language sql stable set search_path='' as $$
 with results as (
  select a p,ga goals,gb against from tombola_test.bp_matches where room=r.id and tb=5
  union all select b,gb,ga from tombola_test.bp_matches where room=r.id and tb=5
 ), board as (
  select m.player,m.name,m.joined,count(s.p) played,count(*) filter(where s.goals>s.against) wins,
    coalesce(sum(s.goals),0) goals,coalesce(sum(s.goals-s.against),0) difference,
    coalesce(sum(case when s.goals>s.against then 3 when s.goals=s.against then 1 else 0 end),0) points
  from tombola_test.bp_members m left join results s on s.p=m.player where m.room=r.id group by m.room,m.player
 ), ranked as (
  select *,dense_rank() over(order by points desc,difference desc,goals desc) place from board
 )
 select jsonb_build_object('id',r.id,'code',r.code,'title',r.title,'kind',r.kind,'state',r.state,'host',r.host=uid,
 'standings',(select coalesce(jsonb_agg(jsonb_build_object('name',name,'mine',player=uid,'played',played,'wins',wins,
   'goals',goals,'difference',difference,'points',points,'rank',place) order by place,name,joined),'[]') from ranked),
 'matches',(select coalesce(jsonb_agg(jsonb_build_object('id',m.id,'a',ma.name,'b',mb.name,'ga',m.ga,'gb',m.gb,'ta',m.ta,'tb',m.tb,
   'mine',uid in (m.a,m.b),'myTurn',m.tb<5 and uid=case when m.ta=m.tb then m.a else m.b end,
   'turnName',case when m.ta=m.tb then ma.name else mb.name end,'done',m.tb=5) order by ma.joined,mb.joined,m.id),'[]')
   from tombola_test.bp_matches m join tombola_test.bp_members ma on ma.room=m.room and ma.player=m.a
   join tombola_test.bp_members mb on mb.room=m.room and mb.player=m.b where m.room=r.id))
$$;

create function tombola_test.bp_room_start(r tombola_test.bp_rooms) returns void language plpgsql set search_path='' as $$
begin
 if r.state<>'lobby' then return;end if;
 if (select count(*) from tombola_test.bp_members where room=r.id)<(case when r.kind='duel' then 2 else 3 end) then
   raise exception 'Sunt necesari doi jucători pentru duel și minimum trei pentru turneu.';end if;
 insert into tombola_test.bp_matches(room,a,b,targets)
 select r.id,x.player,y.player,array(select 42+floor(random()*369)::int from generate_series(1,5) step where x.player<>y.player)
 from tombola_test.bp_members x join tombola_test.bp_members y on x.room=y.room and x.player<y.player where x.room=r.id;
 update tombola_test.bp_rooms set state='playing' where id=r.id;
end $$;

create function tombola_test.bp_multiplayer(action text,payload jsonb) returns jsonb language plpgsql set search_path='' as $$
declare
 uid uuid:=auth.uid(); r tombola_test.bp_rooms; m tombola_test.bp_matches; member tombola_test.bp_members;
 prof tombola_test.bp_profiles; who text; kind_arg text; stock text; playing_a boolean; hits int; target int;
 angle int; power int; maxpower int; elapsed float8; amp float8; phase float8; flight jsonb; pts int; matchid uuid;
begin
 if uid is null then raise exception 'Intră în cont pentru a juca.' using errcode='42501';end if;
 if action='list' then
  return (select coalesce(jsonb_agg(jsonb_build_object('id',q.id,'title',q.title,'kind',q.kind,'state',q.state) order by q.created desc),'[]')
   from tombola_test.bp_members mb join tombola_test.bp_rooms q on q.id=mb.room where mb.player=uid);
 end if;
 if action in ('create','join') then
  select coalesce(nullif(trim(display_name),''),nullif(trim(concat_ws(' ',first_name,last_name)),''),'Jucător') into who from public.players where id=uid;
  if who is null or position('@' in who)>0 then who:='Jucător';end if;
 end if;
 if action='create' then
  kind_arg:=payload->>'kind';
  if kind_arg not in ('duel','league') or kind_arg is null or nullif(trim(payload->>'title'),'') is null then raise exception 'Alege tipul și numele camerei.';end if;
  insert into tombola_test.bp_rooms(host,request,title,kind) values(uid,(payload->>'request')::uuid,trim(payload->>'title'),kind_arg)
  on conflict(host,request) do update set request=excluded.request returning * into r;
  insert into tombola_test.bp_members(room,player,name) values(r.id,uid,who) on conflict do nothing;
  return tombola_test.bp_room_view(r,uid);
 elsif action='join' then
  select * into r from tombola_test.bp_rooms where code=upper(trim(payload->>'code')) for update;
 else
  select * into r from tombola_test.bp_rooms where id=(payload->>'id')::uuid for update;
 end if;
 if r.id is null then raise exception 'Nu am găsit camera.';end if;
 select * into member from tombola_test.bp_members where room=r.id and player=uid;
 if action='join' and member.player is null then
  if r.state<>'lobby' or (select count(*) from tombola_test.bp_members where room=r.id)>=(case when r.kind='duel' then 2 else 16 end) then
   raise exception 'Înscrierile în această cameră s-au închis.';end if;
  insert into tombola_test.bp_members(room,player,name) values(r.id,uid,who);
  if r.kind='duel' then perform tombola_test.bp_room_start(r);end if;
 elsif member.player is null then raise exception 'Camera este rezervată participanților.' using errcode='42501';
 elsif action='start' then
  if r.host<>uid then raise exception 'Numai organizatorul poate da startul.';end if;
  perform tombola_test.bp_room_start(r);
 elsif action in ('serve','throw','activate') then
  matchid:=(payload->>'match')::uuid;
  select * into m from tombola_test.bp_matches where room=r.id and id=matchid for update;
  if m.id is null or uid not in (m.a,m.b) then raise exception 'Nu participi în acest meci.';end if;
  perform tombola_test.bp_init(uid);
  select * into prof from tombola_test.bp_profiles where player=uid for update;
  if action='throw' then
   select t.result into flight from tombola_test.bp_turns t where t.token=(payload->>'token')::uuid and t.match_id=m.id and t.player=uid;
   if found then return flight||jsonb_build_object('profile',tombola_test.bp_snapshot(prof));end if;
  end if;
  if r.state<>'playing' or m.tb=5 then raise exception 'Meciul s-a încheiat.';end if;
  playing_a:=m.ta=m.tb;
  if uid<>(case when playing_a then m.a else m.b end) then raise exception 'Este rândul adversarului.';end if;
  hits:=case when playing_a then m.ga else m.gb end;
  if action in ('serve','activate') then
   if m.token is null then
    -- A player has one prepared ball in this room, including across simultaneous pairings.
    update tombola_test.bp_matches other set token=null,started=null where other.room=r.id and other.id<>m.id
      and other.token is not null and uid=case when other.ta=other.tb then other.a else other.b end;
    m.token:=gen_random_uuid();m.started:=clock_timestamp();m.wood:=prof.wood;
    m.mug:=coalesce(case when member.active='freeze' then member.frozen end,m.targets[least(m.ta,m.tb)+1]);
    update tombola_test.bp_matches set token=m.token,started=m.started,wood=m.wood,mug=m.mug where id=m.id;
   end if;
   if action='activate' then
    stock:=payload->>'special';
    if r.kind<>'league' or stock is null or stock not in ('freeze','precision','sober') or member.remaining>0 or stock=any(member.used)
      or coalesce((prof.specials->>stock)::int,0)=0 then raise exception 'Speciala nu este disponibilă în acest concurs.';end if;
    member.active:=stock;member.remaining:=5;member.used:=array_append(member.used,stock);
    update tombola_test.bp_members set active=stock,remaining=5,used=member.used,frozen=m.mug where room=r.id and player=uid;
    update tombola_test.bp_profiles set specials=jsonb_set(specials,array[stock],'0') where player=uid returning * into prof;
   end if;
   return jsonb_build_object('token',m.token,'cups',jsonb_build_array(m.mug),'hits',hits,'elapsed',extract(epoch from clock_timestamp()-m.started),
    'maxPower',case when m.wood='speed' then 120 else 100 end,'guideCount',case m.wood when 'control' then 36 when 'speed' then 26 else 11 end,
    'shotWood',m.wood,'remaining',member.remaining,'special',member.active,'used',cardinality(member.used),'usedTypes',member.used,'profile',tombola_test.bp_snapshot(prof));
  end if;
  if m.token is null or m.token is distinct from (payload->>'token')::uuid then raise exception 'Pregătește mingea din nou.';end if;
  maxpower:=case when m.wood='speed' then 120 else 100 end;
  angle:=(payload->>'angle')::int;power:=(payload->>'power')::int;elapsed:=extract(epoch from clock_timestamp()-m.started);
  if angle is null or power is null or angle not between 15 and 75 or power not between 10 and maxpower or elapsed<0.25 then raise exception 'Aruncare invalidă.';end if;
  amp:=(case member.active when 'sober' then 0 when 'precision' then 0.2 else 1 end)*14.0*hits/(hits+5);phase:=elapsed*(2.2+amp/8);
  flight:=tombola_test.bp_cup_flight(jsonb_build_array(m.mug),greatest(15,least(75,round(angle+amp*sin(phase))::int)),
     greatest(10,least(maxpower,round(power+.65*amp*sin(phase*1.37))::int)));
  pts:=(flight->>'score')::int;
  flight:=flight||jsonb_build_object('hits',hits+pts,'token',m.token);
  insert into tombola_test.bp_turns(token,match_id,player,ordinal,result)
    values(m.token,m.id,uid,1+least(m.ta,m.tb),flight);
  update tombola_test.bp_matches set ta=ta+playing_a::int,tb=tb+(not playing_a)::int,ga=ga+pts*playing_a::int,gb=gb+pts*(not playing_a)::int,
   token=null,started=null where id=m.id;
  if member.remaining>0 then update tombola_test.bp_members set remaining=remaining-1,active=case when remaining>1 then active end,
   frozen=case when remaining>1 then frozen end where room=r.id and player=uid;end if;
  if not exists(select from tombola_test.bp_matches where room=r.id and tb<5) then update tombola_test.bp_rooms set state='finished' where id=r.id;end if;
  return flight||jsonb_build_object('profile',tombola_test.bp_snapshot(prof));
 elsif action='leave' then
  if r.state<>'lobby' then raise exception 'Meciurile au început.';end if;
  if r.host=uid then update tombola_test.bp_rooms set state='cancelled' where id=r.id;
  else delete from tombola_test.bp_members where room=r.id and player=uid;end if;
  return 'null';
 elsif action not in ('view','join') or action is null then raise exception 'Acțiune necunoscută.';end if;
 select * into r from tombola_test.bp_rooms where id=r.id;
 return tombola_test.bp_room_view(r,uid);
end $$;

create function public.beerpong_lab_rooms(action text,payload jsonb default '{}') returns jsonb language sql security definer set search_path=''
as $$select tombola_test.bp_multiplayer(action,payload)$$;
revoke all on function tombola_test.bp_room_view(tombola_test.bp_rooms,uuid),tombola_test.bp_room_start(tombola_test.bp_rooms),
 tombola_test.bp_multiplayer(text,jsonb),public.beerpong_lab_rooms(text,jsonb) from public,anon,authenticated;
grant execute on function public.beerpong_lab_rooms(text,jsonb) to authenticated;
