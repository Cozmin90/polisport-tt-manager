DO $$
DECLARE eid uuid; winner_count int;
BEGIN
  PERFORM pg_advisory_xact_lock(79268431::bigint);
  SELECT id INTO eid FROM beerpong.editions WHERE starts='2026-12-06 18:00:00+00'::timestamptz AND ends='2026-12-06 18:30:00+00'::timestamptz AND prizes=ARRAY[6,7] AND prize_count=2;
  IF NOT FOUND THEN RETURN; END IF;
  SELECT count(*) INTO winner_count FROM beerpong.editions e CROSS JOIN LATERAL beerpong.board(e,statement_timestamp()) b WHERE e.id=eid AND b.voucher IS NOT NULL;
  IF winner_count<>2 OR EXISTS(SELECT 1 FROM beerpong.templates t WHERE t.edition=eid) OR EXISTS(SELECT 1 FROM training.vouchers WHERE serial IN ('008','009')) OR EXISTS(SELECT 1 FROM beerpong.editions WHERE prizes && ARRAY[8,9]) THEN RAISE EXCEPTION 'Unexpected prize state; repair aborted'; END IF;
  UPDATE beerpong.editions SET prizes=ARRAY[8,9] WHERE id=eid;
  UPDATE training.vouchers v SET serial=lpad(b.voucher::text,3,'0') FROM beerpong.editions e CROSS JOIN LATERAL beerpong.board(e,statement_timestamp()) b WHERE e.id=eid AND v.edition=eid AND v.owner=b.player AND b.voucher IS NOT NULL AND v.source='beerpong';
  INSERT INTO training.vouchers(source,owner,serial,edition)
  SELECT 'beerpong',b.player,lpad(b.voucher::text,3,'0'),e.id FROM beerpong.editions e CROSS JOIN LATERAL beerpong.board(e,statement_timestamp()) b WHERE e.id=eid AND b.voucher IS NOT NULL
  ON CONFLICT(edition,owner) DO NOTHING;
END $$;
CREATE UNIQUE INDEX IF NOT EXISTS training_voucher_serial_all_unique ON training.vouchers(serial);
