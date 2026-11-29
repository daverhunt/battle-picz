-- Apply only when the reviewed Technology rebuild is released.
-- Existing question IDs, paths and historical round configurations are retained.
BEGIN;
DO $$
DECLARE changed integer;
BEGIN
  UPDATE public.category_pictures p
  SET question = jsonb_set(jsonb_set(p.question, '{a}', to_jsonb(v.new_answer)), '{label}', to_jsonb(v.new_answer))
  FROM (VALUES
    ('technology:action-camera', 'ACTIONCAMERA', 'CAMERA'),
    ('technology:charging-station', 'CHARGINGSTATION', 'CHARGE'),
    ('technology:desktop-computer', 'DESKTOPCOMPUTER', 'COMPUTER'),
    ('technology:digital-clock', 'DIGITALCLOCK', 'CLOCK'),
    ('technology:digital-radio', 'DIGITALRADIO', 'RADIO'),
    ('technology:digital-thermometer', 'DIGITALTHERMOMETER', 'THERMOMETER')
  ) AS v(id, old_answer, new_answer)
  WHERE p.id = v.id AND p.category_id = 'TECHNOLOGY' AND p.question->>'a' = v.old_answer;
  GET DIAGNOSTICS changed = ROW_COUNT;
  IF changed <> 6 THEN RAISE EXCEPTION 'Expected six answer updates, got %', changed; END IF;
END $$;
COMMIT;
