CREATE OR REPLACE FUNCTION training.max_reserved_serial() RETURNS numeric LANGUAGE sql STABLE SET search_path TO '' AS $$
 select greatest(
   coalesce((select max(case when serial ~ '^[0-9]+$' then serial::numeric end) from training.vouchers),0),
   coalesce((select max(case when cardinality(e.prizes)=0 then e.prize_count::numeric else (select max(n)::numeric from unnest(e.prizes) n) end) from beerpong.editions e),0)
 );
$$;
CREATE OR REPLACE FUNCTION training.serial_reserved(n numeric) RETURNS boolean LANGUAGE sql STABLE SET search_path TO '' AS $$
 select exists(select 1 from training.vouchers v where case when v.serial ~ '^[0-9]+$' then v.serial::numeric=n else false end)
 or exists(select 1 from beerpong.editions e where (cardinality(e.prizes)=0 and n between 1 and e.prize_count) or exists(select 1 from unnest(e.prizes) s where s::numeric=n));
$$;
REVOKE ALL ON FUNCTION training.max_reserved_serial() FROM PUBLIC;
REVOKE ALL ON FUNCTION training.serial_reserved(numeric) FROM PUBLIC;
DO $patch$
DECLARE d text;
BEGIN
  d := pg_get_functiondef('public.training_voucher_auto(text,jsonb)'::regprocedure);
  d := replace(d, $old$select coalesce(max(v.serial::numeric),0) + 1 into next_number
  from training.vouchers v
  where v.serial ~ '^[0-9]+$';$old$, $new$next_number := training.max_reserved_serial() + 1;$new$);
  IF strpos(d,'training.max_reserved_serial()')=0 THEN RAISE EXCEPTION 'Auto serial patch failed'; END IF;
  d := replace(d, $old$lpad(next_number::text,3,'0')$old$, $new$lpad(next_number::text,greatest(3,length(next_number::text)),'0')$new$);
  EXECUTE d;
  d := pg_get_functiondef('training.portal(text,jsonb)'::regprocedure);
  d := replace(d, $old$if length(label_v) not between 1 and 100 then raise exception 'Introdu numărul voucherului.'; end if;$old$, $new$if length(label_v) not between 1 and 100 then raise exception 'Introdu numărul voucherului.'; end if;
   if label_v ~ '^[0-9]+$' then
     if training.serial_reserved(label_v::numeric) then raise exception 'Seria este deja utilizată sau rezervată.'; end if;
     label_v:=lpad((label_v::numeric)::text,greatest(3,length((label_v::numeric)::text)),'0');
   end if;$new$);
  IF strpos(d,'training.serial_reserved(label_v::numeric)')=0 THEN RAISE EXCEPTION 'Manual issue patch failed'; END IF;
  EXECUTE d;
  d := pg_get_functiondef('public.beerpong_create(jsonb)'::regprocedure);
  d := replace(d, $old$  img text;$old$, $new$  img text;
  max_num numeric;$new$);
  d := replace(d, $old$  insert into beerpong.editions$old$, $new$  perform pg_advisory_xact_lock(79268431::bigint);
  if cardinality(nums)=0 then
    if coalesce(payload->'images','{}'::jsonb) <> '{}'::jsonb then
      raise exception 'Pentru imagini personalizate, introdu explicit seriile libere ale voucherelor.';
    end if;
    max_num := training.max_reserved_serial();
    if max_num+total > 2147483647 or total > 10000 then raise exception 'Limita seriilor voucherelor a fost atinsă.'; end if;
    select array_agg(g order by g) into nums from generate_series((max_num+1)::int,(max_num+total)::int) g;
  elsif exists(select 1 from unnest(nums) n0 where training.serial_reserved(n0::numeric)) then
    raise exception 'Una dintre seriile voucherelor este deja utilizată sau rezervată. Alege alte serii sau numerotare automată.';
  end if;
  insert into beerpong.editions$new$);
  IF strpos(d,'training.max_reserved_serial()')=0 THEN RAISE EXCEPTION 'BeerPong allocation patch failed'; END IF;
  EXECUTE d;
END $patch$;