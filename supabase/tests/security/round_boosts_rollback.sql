-- Run against a development database with both test players and the FOOD catalogue available.
begin;
do $test$
declare
  one uuid := gen_random_uuid();
  two uuid := gen_random_uuid();
  outsider uuid := gen_random_uuid();
  request_id uuid := gen_random_uuid();
  battle_id uuid;
  cfg jsonb;
  answers jsonb;
  state jsonb;
  points integer := 4125;
begin
  insert into auth.users(id, raw_user_meta_data) values (one,'{}'), (two,'{}'), (outsider,'{}');
  perform set_config('request.jwt.claim.sub',one::text,true);
  perform set_config('request.jwt.claims',jsonb_build_object('sub',one)::text,true);
  select match_id into battle_id from public.create_challenge('{}',null);
  cfg := public.set_round_config(battle_id,1,'FOOD','easy');

  state := public.round_boosts(battle_id,1);
  if state <> '{"bomb":1,"remove":3,"reveal":2,"penalties":[0,0,0]}'::jsonb then
    raise exception 'Unexpected starting allowance';
  end if;
  state := public.use_round_boost(battle_id,1,0,'bomb',request_id);
  if state <> '{"bomb":0,"remove":3,"reveal":2,"penalties":[250,0,0]}'::jsonb
    or public.use_round_boost(battle_id,1,0,'bomb',request_id) <> state then
    raise exception 'Bomb was not charged exactly once';
  end if;
  begin
    perform public.use_round_boost(battle_id,1,1,'bomb',gen_random_uuid());
    raise exception 'A second Bomb was allowed';
  exception when raise_exception then
    if sqlerrm <> 'No more of that boost this round' then raise; end if;
  end;
  perform public.use_round_boost(battle_id,1,0,'reveal',gen_random_uuid());
  perform public.use_round_boost(battle_id,1,2,'reveal',gen_random_uuid());
  perform public.use_round_boost(battle_id,1,1,'remove',gen_random_uuid());
  perform public.use_round_boost(battle_id,1,1,'remove',gen_random_uuid());
  perform public.use_round_boost(battle_id,1,1,'remove',gen_random_uuid());
  begin
    perform public.use_round_boost(battle_id,1,1,'remove',gen_random_uuid());
    raise exception 'A fourth Remove was allowed';
  exception when raise_exception then
    if sqlerrm <> 'No more of that boost this round' then raise; end if;
  end;
  if public.round_boosts(battle_id,1) <> '{"bomb":0,"remove":0,"reveal":0,"penalties":[375,375,125]}'::jsonb then
    raise exception 'Boosts were not charged to the correct picture at their individual prices';
  end if;

  select jsonb_agg(jsonb_build_object('question_index',i-1,'answer',q->>'a','correct',true,
    'score',points,'elapsed_ms',60000,'tiles_used',1,
    'breakdown',jsonb_build_object('answer',1250,'time',875,'reveals',2000)) order by i)
  into answers from jsonb_array_elements(cfg->'questions') with ordinality x(q,i);
  perform public.submit_turn(battle_id,1,points * 3,answers,'[]',false);
  if not exists(select 1 from public.match_turns where match_id = battle_id and user_id = one
    and score = points * 3 - 875 and (match_turns.answers#>>'{0,breakdown,boost_penalty}')::integer = 375
    and (match_turns.answers#>>'{1,breakdown,boost_penalty}')::integer = 375
    and (match_turns.answers#>>'{2,breakdown,boost_penalty}')::integer = 125
    and (ghost_timeline#>>'{0,score}')::integer = points - 375
    and (ghost_timeline#>>'{1,score}')::integer = points - 375
    and (ghost_timeline#>>'{2,score}')::integer = points - 125) then
    raise exception 'Saved score or replay excluded the boost penalty';
  end if;

  insert into public.match_players(match_id,user_id,player_no) values (battle_id,two,2);
  perform set_config('request.jwt.claim.sub',two::text,true);
  perform set_config('request.jwt.claims',jsonb_build_object('sub',two)::text,true);
  if public.round_boosts(battle_id,1) <> '{"bomb":1,"remove":3,"reveal":2,"penalties":[0,0,0]}'::jsonb then
    raise exception 'The other player shared the depleted allowance';
  end if;

  perform set_config('request.jwt.claim.sub',outsider::text,true);
  perform set_config('request.jwt.claims',jsonb_build_object('sub',outsider)::text,true);
  begin
    perform public.round_boosts(battle_id,1);
    raise exception 'An outsider could read boost use';
  exception when raise_exception then
    if sqlerrm <> 'Match not found' then raise; end if;
  end;

  if has_function_privilege('authenticated','public.consume_power_up(text)','execute') then
    raise exception 'Legacy boosts remained accessible';
  end if;
  if to_regprocedure('public.purchase_power_up(text)') is not null then
    if has_function_privilege('authenticated','public.purchase_power_up(text)','execute') then
      raise exception 'Boost purchases remained accessible';
    end if;
  end if;
end;
$test$;
rollback;
