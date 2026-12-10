-- Color choices belong to a purchased model, including models that are currently unequipped.
alter table tombola_test.bp_profiles add column item_colors jsonb not null default '{}'
  check (jsonb_typeof(item_colors) = 'object');

insert into tombola_test.bp_items (id, slot, price) values
  ('optic-rectangle', 'eyes', 7), ('optic-round', 'eyes', 7),
  ('optic-cat', 'eyes', 8), ('optic-hex', 'eyes', 8);

create or replace function tombola_test.bp_snapshot(p tombola_test.bp_profiles)
returns jsonb language sql stable set search_path = '' as $$
  select jsonb_build_object('coins',p.coins,'earned',p.earned,'inventory',p.inventory,'gear',p.gear,
    'itemColors',p.item_colors,'wood',p.wood,'rubber','standard','appearance',p.avatar,
    'specials',p.specials,'remaining',0,'active_special',null,'hits',p.hits)
$$;

create or replace function public.beerpong_lab_arcade(action text, payload jsonb default '{}')
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  chosen text := payload->>'color';
  model text := payload->>'item';
  result jsonb;
  saved jsonb;
begin
  if action not in ('buy','equip') or not coalesce(payload ? 'color',false) then
    return tombola_test.bp_portal(action,payload);
  end if;
  if chosen is null or chosen not in ('original','ocean','berry','pine','amber','graphite')
     or not exists(select from tombola_test.bp_items i where i.id=model and i.for_sale) then
    raise exception 'Culoarea sau modelul nu este disponibil.';
  end if;
  -- The existing operation validates the wallet, slot and ownership and locks the same player row.
  result := tombola_test.bp_portal(action,payload - 'color');
  update tombola_test.bp_profiles p
     set item_colors = case when chosen='original' then p.item_colors - model
                            else jsonb_set(p.item_colors,array[model],to_jsonb(chosen)) end
   where p.player=auth.uid() and model=any(p.inventory)
   returning p.item_colors into strict saved;
  return result || jsonb_build_object('itemColors',saved);
end $$;
