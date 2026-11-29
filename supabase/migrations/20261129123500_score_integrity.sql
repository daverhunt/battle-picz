-- Server-side score consistency and challenge integrity. Existing matches are not rewritten.
CREATE OR REPLACE FUNCTION public.create_challenge(p_game_config jsonb DEFAULT '{}'::jsonb, p_invited_user_id uuid DEFAULT NULL::uuid)
 RETURNS TABLE(match_id uuid, invite_code text)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  caller uuid := auth.uid();
  created_match uuid;
  code text;
begin
  if caller is null then
    raise exception 'Authentication required';
  end if;
  if p_invited_user_id = caller then
    raise exception 'You cannot challenge yourself';
  end if;

  -- The client may identify its protocol version, never supply a dealt round.
  if p_game_config is not null and (
    jsonb_typeof(p_game_config) is distinct from 'object'
    or p_game_config - 'version' <> '{}'::jsonb
    or (p_game_config ? 'version' and p_game_config->'version' <> '1'::jsonb)
  ) then raise exception 'Unsupported game configuration'; end if;

  insert into public.profiles(id) values (caller) on conflict (id) do nothing;

  loop
    code := private.new_invite_code();
    begin
      insert into public.matches (
        mode, status, invite_code, game_config, created_by,
        invited_user_id, expires_at
      ) values (
        case when p_invited_user_id is null then 'challenge' else 'rematch' end,
        'waiting', code, jsonb_build_object('version',1), caller,
        p_invited_user_id, now() + interval '7 days'
      ) returning id into created_match;
      exit;
    exception when unique_violation then
      -- Extremely unlikely; generate another human-friendly code.
    end;
  end loop;

  insert into public.match_players(match_id, user_id, player_no, accepted_at)
  values (created_match, caller, 1, now());

  if p_invited_user_id is not null then
    insert into public.match_players(match_id, user_id, player_no)
    values (created_match, p_invited_user_id, 2);
  end if;

  return query select created_match, code;
end;
$function$;

CREATE OR REPLACE FUNCTION public.submit_turn(p_match_id uuid, p_round_no integer, p_score integer, p_answers jsonb, p_ghost_timeline jsonb, p_is_final boolean DEFAULT false)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  caller uuid := auth.uid();
  caller_player_no smallint;
  expected_player_no smallint;
  match_status text;
  match_week date;
  match_config jsonb;
  player_one uuid;
  player_two uuid;
  player_one_score integer;
  player_two_score integer;
  item jsonb;
  idx integer;
  points integer;
  sum_points integer := 0;
  canonical_answer text;
  breakdown jsonb;
  target integer;
  grid_limit integer;
  elapsed numeric;
  tiles integer;
  expected_time integer;
  seen boolean[] := array[false,false,false];
begin
  if caller is null or not private.is_match_participant(p_match_id) then
    raise exception 'Match not found';
  end if;
  if p_round_no is null or p_score is null
     or p_round_no < 1 or p_score not between 0 and 1000000 then
    raise exception 'Invalid turn values';
  end if;
  if p_answers is null or p_ghost_timeline is null
     or jsonb_typeof(p_answers) <> 'array' or jsonb_typeof(p_ghost_timeline) <> 'array' then
    raise exception 'Turn details must be arrays';
  end if;

  select mp.player_no into caller_player_no
  from public.match_players mp
  where mp.match_id = p_match_id and mp.user_id = caller;

  select m.status, m.week_start, m.game_config
  into match_status, match_week, match_config
  from public.matches m where m.id = p_match_id for update;

  if match_week <> private.tournament_week_start() then
    raise exception 'This weekly tournament has ended';
  end if;
  if match_status is distinct from 'active'
     and not (match_status = 'waiting' and p_round_no = 1 and caller_player_no = 1) then
    raise exception 'This match is not ready to play';
  end if;
  if match_config #> array['rounds', p_round_no::text] is null then
    raise exception 'Choose the round category and difficulty first';
  end if;
  if p_round_no > 1 and (
    select count(distinct t.user_id)
    from public.match_turns t
    where t.match_id = p_match_id and t.round_no = p_round_no - 1
  ) <> 2 then
    raise exception 'Complete the previous round first';
  end if;
  if exists (
    select 1 from public.match_turns t
    where t.match_id = p_match_id and t.user_id = caller and t.round_no = p_round_no
  ) then
    raise exception 'This round has already been submitted';
  end if;

  expected_player_no := case when p_round_no % 2 = 1 then 1 else 2 end;
  if caller_player_no <> expected_player_no and not exists (
    select 1
    from public.match_turns t
    join public.match_players starter
      on starter.match_id = t.match_id and starter.user_id = t.user_id
    where t.match_id = p_match_id
      and t.round_no = p_round_no
      and starter.player_no = expected_player_no
  ) then
    raise exception 'Wait for the round starter to finish first';
  end if;


  -- Bound untrusted input before inspecting individual results.
  if octet_length(p_answers::text) > 16384 or octet_length(p_ghost_timeline::text) > 4096 then
    raise exception 'Turn payload too large';
  end if;
  target := case match_config #>> array['rounds',p_round_no::text,'difficulty']
    when 'easy' then 7 when 'medium' then 9 when 'hard' then 11 end;
  if target is null then raise exception 'Invalid round difficulty'; end if;
  grid_limit := target * target;
  -- Reject scores and question results that cannot occur in an ordinary round.
  if p_score > 15000 or jsonb_array_length(p_answers) <> 3 then
    raise exception 'Invalid round score or answer count';
  end if;
  for item in select value from jsonb_array_elements(p_answers) loop
    if jsonb_typeof(item) <> 'object' then
      raise exception 'Invalid picture result';
    end if;
    if jsonb_typeof(item->'correct') is distinct from 'boolean'
       or jsonb_typeof(item->'question_index') is distinct from 'number'
       or jsonb_typeof(item->'score') is distinct from 'number'
       or jsonb_typeof(item->'elapsed_ms') is distinct from 'number'
       or jsonb_typeof(item->'tiles_used') is distinct from 'number'
       or jsonb_typeof(item->'breakdown') is distinct from 'object' then
      raise exception 'Invalid picture result types';
    end if;
    idx := (item ->> 'question_index')::integer;
    points := (item ->> 'score')::integer;
    if idx is null or idx not between 0 and 2 then
      raise exception 'Invalid picture index';
    end if;
    if seen[idx+1] then raise exception 'Duplicate picture result'; end if;
    seen[idx+1] := true;
    canonical_answer := match_config #>> array['rounds',p_round_no::text,'questions',idx::text,'a'];
    if canonical_answer is null or upper(coalesce(item ->> 'answer','')) <> upper(canonical_answer) then
      raise exception 'Picture answer does not match dealt round';
    end if;
    if points is null or points not between 0 and 5000 or
       (item ->> 'correct') not in ('true','false') or
       coalesce((item ->> 'elapsed_ms')::numeric,-1) < 0 or
       coalesce((item ->> 'tiles_used')::integer,-1) not between 0 and 121 then
      raise exception 'Invalid picture score details';
    end if;
    elapsed := (item->>'elapsed_ms')::numeric;
    tiles := (item->>'tiles_used')::integer;
    if elapsed <> trunc(elapsed) or tiles > grid_limit then raise exception 'Invalid picture metrics'; end if;
    breakdown := item -> 'breakdown';
    if item ->> 'correct' = 'false' then
      if points <> 0 or breakdown->'answer' is distinct from '0'::jsonb
         or breakdown->'time' is distinct from '0'::jsonb
         or breakdown->'reveals' is distinct from '0'::jsonb then
        raise exception 'Incorrect answer cannot earn points';
      end if;
    else
      if (item ->> 'tiles_used')::integer < 1 or
         coalesce((breakdown ->> 'answer')::integer,-1) not in (750,1000,1250) or
         coalesce((breakdown ->> 'time')::integer,-1) not between 0 and 1750 or
         coalesce((breakdown ->> 'reveals')::integer,-1) not between 0 and 2000 or
         points is distinct from
           (breakdown ->> 'answer')::integer +
           (breakdown ->> 'time')::integer +
           (breakdown ->> 'reveals')::integer then
        raise exception 'Invalid picture scoring breakdown';
      end if;
      -- Milliseconds are rounded by the existing client, so allow one point
      -- of rounding tolerance, but not an arbitrary time bonus.
      expected_time := round(1750 * greatest(0,1-elapsed/120000));
      if elapsed > 121000 or abs((breakdown->>'time')::integer - expected_time) > 1 then
        raise exception 'Invalid time bonus';
      end if;
      -- The current wire format does not include independently recorded Bomb
      -- uses. Require a feasible paid-reveal count; do not assume all tiles
      -- were paid reveals. Independent action verification is a separate step.
      if not exists (
        select 1 from generate_series(0,least(tiles,target)) as paid(n)
        where round(2000*exp(-paid.n/(target*1.5))) = (breakdown->>'reveals')::integer
      ) then raise exception 'Invalid reveal bonus'; end if;
    end if;
    sum_points := sum_points + points;
  end loop;
  if sum_points <> p_score then raise exception 'Round score does not match pictures'; end if;
  if jsonb_array_length(p_ghost_timeline) > 3 then raise exception 'Invalid ghost timeline'; end if;

  -- Discard client-supplied replay scores; reconstruct from validated results.
  select jsonb_agg(jsonb_build_object(
    'question_index',(a->>'question_index')::integer,
    'answer',match_config #>> array['rounds',p_round_no::text,'questions',a->>'question_index','a'],
    'correct',(a->>'correct')::boolean,
    'score',(a->>'score')::integer,
    'elapsed_ms',(a->>'elapsed_ms')::numeric,
    'tiles_used',(a->>'tiles_used')::integer,
    'breakdown',jsonb_build_object('answer',(a#>>'{breakdown,answer}')::integer,
       'time',(a#>>'{breakdown,time}')::integer,'reveals',(a#>>'{breakdown,reveals}')::integer)
  ) order by (a->>'question_index')::integer)
  into p_answers from jsonb_array_elements(p_answers) a;
  select coalesce(jsonb_agg(jsonb_build_object('question_index',a->'question_index',
    'elapsed_ms',a->'elapsed_ms','score',a->'score') order by (a->>'question_index')::integer),'[]'::jsonb)
  into p_ghost_timeline from jsonb_array_elements(p_answers) a where (a->>'score')::integer>0;

  insert into public.match_turns(
    match_id, user_id, round_no, score, answers, ghost_timeline, is_final
  ) values (
    p_match_id, caller, p_round_no, p_score, p_answers, p_ghost_timeline, false
  );

  update public.match_players
  set total_score = (
    select coalesce(sum(t.score), 0)::integer
    from public.match_turns t
    where t.match_id = p_match_id and t.user_id = caller
  )
  where match_id = p_match_id and user_id = caller;

  if (
    select count(distinct t.user_id)
    from public.match_turns t
    where t.match_id = p_match_id and t.round_no = p_round_no
  ) = 2 then
    select mp.user_id into player_one
    from public.match_players mp
    where mp.match_id = p_match_id and mp.player_no = 1;
    select mp.user_id into player_two
    from public.match_players mp
    where mp.match_id = p_match_id and mp.player_no = 2;
    select t.score into player_one_score
    from public.match_turns t
    where t.match_id = p_match_id and t.round_no = p_round_no and t.user_id = player_one;
    select t.score into player_two_score
    from public.match_turns t
    where t.match_id = p_match_id and t.round_no = p_round_no and t.user_id = player_two;

    with awarded as (
      insert into public.match_round_rewards(match_id, round_no, user_id, result, coins)
      values
        (p_match_id, p_round_no, player_one,
          case when player_one_score = player_two_score then 'draw'
               when player_one_score > player_two_score then 'won' else 'lost' end,
          case when player_one_score = player_two_score then 2
               when player_one_score > player_two_score then 3 else 1 end),
        (p_match_id, p_round_no, player_two,
          case when player_one_score = player_two_score then 'draw'
               when player_two_score > player_one_score then 'won' else 'lost' end,
          case when player_one_score = player_two_score then 2
               when player_two_score > player_one_score then 3 else 1 end)
      on conflict (match_id, round_no, user_id) do nothing
      returning user_id, coins
    )
    update public.profiles p
    set coins = p.coins + awarded.coins
    from awarded
    where p.id = awarded.user_id;
  end if;
end;
$function$;

-- Debug reset is not a public game operation: it deletes shared match history.
revoke execute on function public.reset_my_game_data() from public, anon, authenticated;
