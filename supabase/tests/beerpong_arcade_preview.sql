-- Pure regression checks for the test branch. No profiles, results or vouchers are written.
do $$
declare empty_stock jsonb:='{"freeze":0,"precision":0,"sober":0}';
begin
 if tombola_test.bp_reward(49,empty_stock) is not null or tombola_test.bp_reward(50,empty_stock) is distinct from 'freeze'
    or tombola_test.bp_reward(100,empty_stock) is distinct from 'precision'
    or tombola_test.bp_reward(150,empty_stock) is distinct from 'sober'
    or tombola_test.bp_reward(200,'{"freeze":1,"precision":1,"sober":1}') is not null
    or tombola_test.bp_reward(250,'{"freeze":0,"precision":1,"sober":1}') is distinct from 'freeze'
    then raise exception 'Regresie la acordarea specialelor';end if;
 if abs(tombola_test.bp_aim_amplitude(5,'control','precision')-.98)>0.00001
    or abs(tombola_test.bp_aim_amplitude(5,'classic',null)-7)>0.00001
    or tombola_test.bp_aim_amplitude(50,'classic','sober')<>0
    or tombola_test.bp_guide_count('classic')<>11 or tombola_test.bp_guide_count('control')<>36
    then raise exception 'Regresie la precizia paletei';end if;
 if (select array_agg(id order by id) from tombola_test.bp_items where slot='wood' and for_sale) is distinct from array['control']
    or (select count(*) from tombola_test.bp_items where for_sale and (id,slot,price) in
        (('control','wood',8),('jersey','shirt',8),('warmup','top',15),('headband','head',5),('wristband','wrist',4)))<>5
    then raise exception 'Regresie la categoriile magazinului';end if;
 if exists (select from (values ('feet',6),('socks',6),('bottom',6),('shirt',6),('top',6),
                                ('wrist',4),('head',7),('eyes',8)) required(slot,minimum)
            where (select count(*) from tombola_test.bp_items i where i.slot=required.slot and i.for_sale)<required.minimum)
    then raise exception 'Lipsesc modele din catalogul de probă';end if;
 if (select count(*) from tombola_test.bp_items where for_sale and slot='eyes'
      and id=any(array['optic-rectangle','optic-round','optic-cat','optic-hex'])) <> 4
    or not (tombola_test.bp_snapshot(null::tombola_test.bp_profiles) ? 'itemColors')
    then raise exception 'Lipsesc ramele de vedere sau preferințele de culoare'; end if;
 if has_function_privilege('anon','public.beerpong_lab_rooms(text,jsonb)','execute')
    or has_table_privilege('authenticated','tombola_test.bp_profiles','update')
    then raise exception 'Progresul trebuie modificat doar prin joc';end if;
end$$;
