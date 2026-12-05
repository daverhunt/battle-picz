-- Transaction-only checks: all users, coins, games and outbox rows roll back.
BEGIN;
DO $$
DECLARE
 buyer uuid:=gen_random_uuid(); opponent uuid:=gen_random_uuid();
 match_id uuid; code text; config jsonb; repeated jsonb; listing jsonb;
 purchase jsonb; rejected boolean:=false; attempt integer;
BEGIN
 INSERT INTO auth.users(id,raw_user_meta_data) VALUES(buyer,'{}'),(opponent,'{}');
 INSERT INTO public.profiles(id) VALUES(buyer),(opponent) ON CONFLICT(id) DO NOTHING;
 PERFORM set_config('request.jwt.claim.sub',buyer::text,true);
 listing:=public.list_categories();
 IF jsonb_array_length(listing->'categories')<>10 THEN
   RAISE EXCEPTION 'Expected ten release categories';
 END IF;
 IF EXISTS(SELECT 1 FROM jsonb_array_elements(listing->'categories') c
   WHERE (c->>'price')::integer NOT IN (0,20)) THEN
   RAISE EXCEPTION 'Unexpected unlock price';
 END IF;
 IF NOT EXISTS(SELECT 1 FROM jsonb_array_elements(listing->'categories') c
   WHERE c->>'id'='TOOLS' AND (c->>'pictureCount')::integer=97 AND NOT (c->>'owned')::boolean) THEN
   RAISE EXCEPTION 'Tools listing is incorrect';
 END IF;
 UPDATE public.profiles SET coins=19 WHERE id=buyer;
 BEGIN PERFORM public.purchase_category('TOOLS');
 EXCEPTION WHEN raise_exception THEN rejected:=SQLERRM='Not enough coins'; END;
 IF NOT rejected THEN RAISE EXCEPTION 'Tools purchase undercharged'; END IF;
 UPDATE public.profiles SET coins=40 WHERE id=buyer;
 purchase:=public.purchase_category('TOOLS');
 IF (purchase->>'coinsPaid')::integer<>20 THEN RAISE EXCEPTION 'Incorrect first purchase price'; END IF;
 PERFORM public.purchase_category('TOOLS');
 IF (SELECT coins FROM public.profiles WHERE id=buyer)<>20 THEN RAISE EXCEPTION 'Duplicate purchase charged twice'; END IF;
 purchase:=public.purchase_category('FLAGS');
 IF (purchase->>'coinsPaid')::integer<>20 OR (purchase->>'coins')::integer<>0 THEN
   RAISE EXCEPTION 'Incorrect later purchase price';
 END IF;
 FOR attempt IN 1..12 LOOP
   SELECT c.match_id,c.invite_code INTO match_id,code FROM public.create_challenge('{}',null) c;
   config:=public.set_round_config(match_id,1,'TOOLS','easy');
   repeated:=public.set_round_config(match_id,1,'ANIMALS','easy');
   IF config<>repeated THEN RAISE EXCEPTION 'Existing round changed after retry'; END IF;
   IF jsonb_array_length(config->'questions')<>3 OR
     (SELECT count(DISTINCT q->>'a') FROM jsonb_array_elements(config->'questions') q)<>3 THEN
     RAISE EXCEPTION 'Tools deal repeated an answer';
   END IF;
   IF EXISTS(SELECT 1 FROM jsonb_array_elements(config->'questions') q
     WHERE q->>'image' NOT LIKE 'assets/images/categories/tools/ai-approved/%') THEN
     RAISE EXCEPTION 'Tools deal used an unapproved picture';
   END IF;
 END LOOP;
 PERFORM set_config('request.jwt.claim.sub',opponent::text,true);
 PERFORM public.join_challenge(code);
 IF (SELECT game_config #> '{rounds,1}' FROM public.matches WHERE id=match_id)<>config THEN
   RAISE EXCEPTION 'Opponent received a different deal';
 END IF;
 IF EXISTS(SELECT 1 FROM public.category_unlocks WHERE user_id=opponent) THEN
   RAISE EXCEPTION 'Opponent incorrectly charged';
 END IF;
 IF has_function_privilege('anon','public.purchase_category(text)','EXECUTE') THEN
   RAISE EXCEPTION 'Unauthenticated callers can purchase';
 END IF;
END $$;
ROLLBACK;
