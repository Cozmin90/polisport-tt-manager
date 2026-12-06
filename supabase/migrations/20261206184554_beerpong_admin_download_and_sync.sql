DO $patch$
DECLARE d text;
BEGIN
  d := pg_get_functiondef('public.training_voucher_download_info(text)'::regprocedure);
  IF strpos(d, $old$v.source in ('gift','admin')$old$)=0 THEN RAISE EXCEPTION 'Download source filter not found'; END IF;
  EXECUTE replace(d, $old$v.source in ('gift','admin')$old$, $new$v.source in ('gift','admin','beerpong')$new$);
  d := pg_get_functiondef('training.portal(text,jsonb)'::regprocedure);
  IF strpos(d, $old$from training.vouchers vv where vv.source in ('gift','admin')$old$)=0 THEN RAISE EXCEPTION 'Issued filter not found'; END IF;
  d := replace(d, $old$from training.vouchers vv where vv.source in ('gift','admin')$old$, $new$from training.vouchers vv left join public.players pl on pl.id=vv.owner where vv.source in ('gift','admin','beerpong')$new$);
  d := replace(d, $old$'source',vv.source,'claimed',vv.owner is not null,'state'$old$, $new$'source',vv.source,'recipient',coalesce(nullif(trim(pl.full_name),''),nullif(trim(pl.display_name),'')),'claimed',vv.owner is not null,'state'$new$);
  d := replace(d, $old$if uid is not null then perform training.sync_prizes(uid); end if;$old$, $new$if admin then
     perform pg_advisory_xact_lock(79268431::bigint);
     insert into training.vouchers(source,owner,serial,edition)
       select 'beerpong',win.player,lpad(win.voucher::text,greatest(3,length(win.voucher::text)),'0'),e.id
       from beerpong.editions e cross join lateral beerpong.board(e,statement_timestamp()) win
       where e.ends<=statement_timestamp() and win.voucher is not null
       on conflict(edition,owner) do nothing;
   elsif uid is not null then perform training.sync_prizes(uid); end if;$new$);
  EXECUTE d;
END $patch$;