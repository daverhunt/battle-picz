-- Apply only on release of the reviewed Technology rebuild.
-- Retain existing question IDs, paths and historical round configurations.
BEGIN;
DO $$
DECLARE changed integer;
BEGIN
  UPDATE public.category_pictures p
  SET question = jsonb_set(jsonb_set(p.question, '{a}', to_jsonb(v.new_answer)), '{label}', to_jsonb(v.new_answer))
  FROM (VALUES
    ('technology:action-camera', 'ACTIONCAMERA', 'CAMERA'),
    ('technology:charging-station', 'CHARGINGSTATION', 'CHARGER'),
    ('technology:desktop-computer', 'DESKTOPCOMPUTER', 'COMPUTER'),
    ('technology:digital-clock', 'DIGITALCLOCK', 'CLOCK'),
    ('technology:digital-radio', 'DIGITALRADIO', 'RADIO'),
    ('technology:digital-thermometer', 'DIGITALTHERMOMETER', 'THERMOMETER'),
    ('technology:electric-kettle', 'ELECTRICKETTLE', 'KETTLE'),
    ('technology:electric-shaver', 'ELECTRICSHAVER', 'SHAVER'),
    ('technology:electric-toothbrush', 'ELECTRICTOOTHBRUSH', 'TOOTHBRUSH'),
    ('technology:external-hard-drive', 'EXTERNALHARDDRIVE', 'HARDDRIVE'),
    ('technology:film-camera', 'FILMCAMERA', 'FILM'),
    ('technology:game-controller', 'GAMECONTROLLER', 'CONTROLLER'),
    ('technology:robot-vacuum', 'ROBOTVACUUM', 'HOOVER'),
    ('technology:smart-light-bulb', 'SMARTLIGHTBULB', 'BULB'),
    ('technology:smartphone', 'SMARTPHONE', 'PHONE')
  ) AS v(id, old_answer, new_answer)
  WHERE p.id = v.id AND p.category_id = 'TECHNOLOGY' AND p.question->>'a' = v.old_answer;
  GET DIAGNOSTICS changed = ROW_COUNT;
  IF changed <> 15 THEN RAISE EXCEPTION 'Expected 15 answer updates, got %', changed; END IF;
END $$;
COMMIT;
