-- The test shop has one paddle upgrade and independent shirt and outerwear slots.
alter table tombola_test.bp_items add column for_sale boolean not null default true;
update tombola_test.bp_items set for_sale = false where id = 'speed';
update tombola_test.bp_items set slot = 'shirt' where id = 'jersey';
insert into tombola_test.bp_items (id, slot, price) values
  ('wristband', 'wrist', 4),
  ('headband', 'head', 5);

-- Refund a retired purchase once when removing it. Preserve all other gear and balances.
update tombola_test.bp_profiles
set coins = case when 'speed' = any(inventory) then least(earned, coins + 12) else coins end,
    wood = case when wood = 'speed' then case when 'control' = any(inventory) then 'control' else 'classic' end else wood end,
    shot_wood = case when shot_wood = 'speed' then case when 'control' = any(inventory) then 'control' else 'classic' end else shot_wood end,
    inventory = array_remove(inventory, 'speed'),
    gear = case when gear->>'top' = 'jersey' then jsonb_set(gear - 'top', '{shirt}', '"jersey"') else gear end
where 'speed' = any(inventory) or wood = 'speed' or shot_wood = 'speed' or gear->>'top' = 'jersey';

-- Keep the targets and tokens of throws that were already prepared.
update tombola_test.bp_competition_state as s
set wood = case when exists (select from tombola_test.bp_profiles p where p.player = s.player and 'control' = any(p.inventory))
                then 'control' else 'classic' end
where s.wood = 'speed';
update tombola_test.bp_matches as m
set wood = case when exists (select from tombola_test.bp_profiles p
                  where p.player = case when m.ta = m.tb then m.a else m.b end and 'control' = any(p.inventory))
                then 'control' else 'classic' end
where m.wood = 'speed';

alter table tombola_test.bp_profiles
  add constraint bp_profiles_paddle check (wood in ('classic','control') and shot_wood in ('classic','control')),
  add constraint bp_inventory_retired_paddle check (not ('speed' = any(inventory)));
alter table tombola_test.bp_competition_state add constraint bp_competition_paddle check (wood in ('classic','control'));
alter table tombola_test.bp_matches add constraint bp_match_paddle check (wood in ('classic','control'));

-- Older accounts can first enter the test area after this migration has run.
create or replace function tombola_test.bp_init(uid uuid) returns void language plpgsql set search_path = '' as $$
begin
  if exists (select from tombola_test.bp_profiles p where p.player = uid) then return; end if;
  insert into tombola_test.bp_profiles (player, coins, earned, inventory, wood, specials)
  select uid, case when 'speed' = any(p.inventory) then least(p.earned, p.coins + 12) else p.coins end, p.earned,
         array(select distinct i.id from unnest(p.inventory) old(id)
               join tombola_test.bp_items i on i.id = case old.id when 'hoodie' then 'warmup' else old.id end and i.for_sale),
         case when p.wood in ('speed','control') and 'control' = any(p.inventory) then 'control' else 'classic' end,
         p.specials
  from arcade.profiles p where p.player = uid on conflict do nothing;
  insert into tombola_test.bp_profiles (player) values (uid) on conflict do nothing;
end $$;

create or replace function tombola_test.bp_aim_amplitude(hits int, wood text, special text) returns double precision
language sql immutable set search_path = '' as $$
  select 14.0*hits/(hits+5.0) * (case wood when 'control' then .70 else 1 end)
    * (case special when 'sober' then 0 when 'precision' then .20 else 1 end)
$$;
create function tombola_test.bp_guide_count(wood text) returns integer
language sql immutable set search_path = '' as $$
  select case wood when 'control' then 36 else 11 end
$$;
revoke all on function tombola_test.bp_guide_count(text) from public, anon, authenticated;

-- Apply the same equipment rules to the established RPCs without changing their flight or scoring logic.
do $$
declare
  mode record;
  source text;
  previous_power text;
  previous_guide text;
  old_unequip constant text := $old$k in ('socks','bottom','top','head','eyes','feet') and item='original'$old$;
  old_purchase constant text := $old$select i.price into cost from tombola_test.bp_items i where i.id=item;$old$;
  old_equipment constant text := $old$i.id=item and i.slot=k$old$;
  old_kind constant text := $old$k:=payload->>'kind';$old$;
begin
  for mode in select * from (values
    ('tombola_test.bp_portal(text,jsonb)'::regprocedure,'p.shot_wood','p.shot_rubber'),
    ('public.beerpong_lab_play(text,jsonb)'::regprocedure,'gear.wood','gear.rubber'),
    ('tombola_test.bp_multiplayer(text,jsonb)'::regprocedure,'m.wood',null)
  ) as modes(fn,wood,rubber) loop
    source := pg_get_functiondef(mode.fn);
    if mode.rubber is null then
      previous_power := $old$case when m.wood='speed' then 120 else 100 end$old$;
      previous_guide := $old$case m.wood when 'control' then 36 when 'speed' then 26 else 11 end$old$;
    else
      previous_power := format($old$least(120,case when %1$s='speed' then 120 else 100 end+case when %2$s='fast' then 10 else 0 end)$old$,mode.wood,mode.rubber);
      previous_guide := format($old$case when %1$s='control' then 36 when %1$s='speed' then 26 else 11 end+case when %2$s='grip' then 6 else 0 end$old$,mode.wood,mode.rubber);
    end if;
    if strpos(source,previous_power) = 0 or strpos(source,previous_guide) = 0 then
      raise exception 'Unexpected paddle rules in %',mode.fn;
    end if;
    source := replace(replace(source,previous_power,'100'),previous_guide,format('tombola_test.bp_guide_count(%s)',mode.wood));
    if mode.fn = 'tombola_test.bp_portal(text,jsonb)'::regprocedure then
      if strpos(source,old_unequip) = 0 or strpos(source,old_kind) = 0 or strpos(source,old_purchase) = 0 or strpos(source,old_equipment) = 0 then
        raise exception 'Unexpected shop rules';
      end if;
      source := replace(source,old_purchase,$new$select i.price into cost from tombola_test.bp_items i where i.id=item and i.for_sale;$new$);
      source := replace(source,old_equipment,old_equipment || ' and i.for_sale');
      source := replace(source,old_unequip,$new$k<>'wood' and item='original' and exists (select from tombola_test.bp_items i where i.slot=k and i.for_sale)$new$);
      -- A previous test client can still send the former slot for its purchased jersey.
      source := replace(source,old_kind,old_kind || $new$
   if k='top' and item='jersey' then k:='shirt'; end if;$new$);
    end if;
    execute source;
  end loop;
end $$;
