create function tombola_test.bp_aim_amplitude(hits int, wood text, special text) returns double precision
language sql immutable set search_path='' as $$
 select 14.0*hits/(hits+5.0) * (case wood when 'control' then .70 when 'speed' then .90 else 1 end)
  * (case special when 'sober' then 0 when 'precision' then .20 else 1 end)
$$;
revoke all on function tombola_test.bp_aim_amplitude(int,text,text) from public,anon,authenticated;

-- Each mode already computes authoritative flight. Replace only its original sway formula.
do $$
declare spec record; source text;
begin
 for spec in select * from (values
 ('tombola_test.bp_portal(text,jsonb)'::regprocedure,
  $old$case when p.active_special='sober' then 0 else 14.0*p.hits/(p.hits+5.0) end$old$,
  'tombola_test.bp_aim_amplitude(p.hits,p.shot_wood,p.active_special)'),
 ('public.beerpong_lab_play(text,jsonb)'::regprocedure,
  $old$(case gear.active_special when 'sober' then 0 when 'precision' then 0.2 else 1 end)*14*entry.points::float8/(entry.points+5.0)$old$,
  'tombola_test.bp_aim_amplitude(entry.points,gear.wood,gear.active_special)'),
 ('tombola_test.bp_multiplayer(text,jsonb)'::regprocedure,
  $old$(case member.active when 'sober' then 0 when 'precision' then 0.2 else 1 end)*14.0*hits/(hits+5)$old$,
  'tombola_test.bp_aim_amplitude(hits,m.wood,member.active)')
 ) as modes(fn,previous,shared) loop
  source:=pg_get_functiondef(spec.fn);
  if strpos(source,spec.previous)=0 then raise exception 'Unexpected aim formula in %',spec.fn;end if;
  execute replace(source,spec.previous,spec.shared);
 end loop;
end$$;
