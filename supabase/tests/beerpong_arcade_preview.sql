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
    or abs(tombola_test.bp_aim_amplitude(5,'speed',null)-6.3)>0.00001
    or tombola_test.bp_aim_amplitude(50,'classic','sober')<>0
    then raise exception 'Regresie la precizia paletei';end if;
 if has_function_privilege('anon','public.beerpong_lab_rooms(text,jsonb)','execute')
    or has_table_privilege('authenticated','tombola_test.bp_profiles','update')
    then raise exception 'Progresul trebuie modificat doar prin joc';end if;
end$$;
