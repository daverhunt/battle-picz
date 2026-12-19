CREATE OR REPLACE FUNCTION public.set_round_config(p_match_id uuid, p_round_no integer, p_category text, p_difficulty text)
 RETURNS jsonb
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
  current_config jsonb;
  round_path text[] := array['rounds', p_round_no::text];
  round_config jsonb;
  selected_questions jsonb;
begin
  if caller is null then raise exception 'Authentication required'; end if;
  if p_round_no is null or p_round_no < 1 then raise exception 'Invalid round number'; end if;
  if p_category is null or not exists(select 1 from public.categories where id=upper(p_category)) then
    raise exception 'Invalid category';
  end if;
  if p_difficulty is null or lower(p_difficulty) not in ('easy', 'medium', 'hard') then
    raise exception 'Invalid difficulty';
  end if;

  select mp.player_no into caller_player_no
  from public.match_players mp
  where mp.match_id = p_match_id and mp.user_id = caller;
  if caller_player_no is null then raise exception 'Match not found'; end if;

  expected_player_no := case when p_round_no % 2 = 1 then 1 else 2 end;
  if caller_player_no <> expected_player_no then
    raise exception 'The other player chooses this round';
  end if;

  select m.status, m.week_start, coalesce(m.game_config, '{}'::jsonb)
  into match_status, match_week, current_config
  from public.matches m where m.id = p_match_id for update;

  if match_week <> private.tournament_week_start() then
    raise exception 'This weekly tournament has ended';
  end if;
  if match_status is distinct from 'active'
     and not (match_status = 'waiting' and p_round_no = 1 and caller_player_no = 1) then
    raise exception 'This match is not ready to play';
  end if;
  if p_round_no > 1 and (
    select count(distinct t.user_id)
    from public.match_turns t
    where t.match_id = p_match_id and t.round_no = p_round_no - 1
  ) <> 2 then
    raise exception 'Complete the previous round first';
  end if;

  if current_config #> round_path is not null then
    return current_config #> round_path;
  end if;

  -- Serialize selection across battles involving these players, in stable order.
  perform p.id from public.profiles p join public.match_players mp on mp.user_id=p.id
  where mp.match_id=p_match_id order by p.id for update of p;
  if exists(select 1 from public.categories where id=upper(p_category) and price>0)
     and not exists(select 1 from public.category_unlocks where user_id=caller and category_id=upper(p_category)) then
    raise exception 'Unlock this category before choosing it';
  end if;
  -- First select three different normalized answers, then select one image
  -- variant of each. An answer with ten variants has the same chance as one
  -- with one variant, and neither player repeats recent answers if avoidable.
  with image_candidates as (
    select q.id, q.question,
      regexp_replace(upper(trim(coalesce(q.question->>'a',''))),'[^A-Z0-9]','','g') as answer_key,
      max(h.last_used_at) as image_last_used,
      coalesce(sum(h.uses),0) as image_uses
    from public.category_pictures q
    left join public.picture_history h on h.picture_id=q.id and h.user_id in (
      select user_id from public.match_players where match_id=p_match_id)
    where q.category_id=upper(p_category) and q.active
    group by q.id
  ),
  answer_candidates as (
    select answer_key, max(image_last_used) as answer_last_used,
      sum(image_uses) as answer_uses
    from image_candidates where answer_key<>''
    group by answer_key
  ),
  chosen_answers as (
    select answer_key, answer_last_used, answer_uses, random() as shuffle
    from answer_candidates
    order by answer_last_used nulls first, answer_uses, shuffle
    limit 3
  ),
  chosen_images as (
    select a.answer_key,a.answer_last_used,a.answer_uses,a.shuffle,
      variant.id,variant.question
    from chosen_answers a
    cross join lateral (
      select i.id,i.question from image_candidates i
      where i.answer_key=a.answer_key
      order by i.image_last_used nulls first,i.image_uses,random()
      limit 1
    ) variant
  )
  select jsonb_agg(chosen.question || jsonb_build_object('id',chosen.id)
    order by chosen.answer_last_used nulls first,chosen.answer_uses,chosen.shuffle)
  into selected_questions from chosen_images chosen;
  if coalesce(jsonb_array_length(selected_questions),0)<>3 then raise exception 'This category needs three different answers'; end if;
  -- Reserve this deal for both players so another concurrent battle avoids it too.
  insert into public.picture_history(user_id,picture_id,last_used_at,uses)
  select mp.user_id,q->>'id',clock_timestamp(),1 from public.match_players mp,
    jsonb_array_elements(selected_questions) q where mp.match_id=p_match_id
  on conflict(user_id,picture_id) do update set last_used_at=excluded.last_used_at,uses=picture_history.uses+1;
  round_config := jsonb_build_object(
    'category',upper(p_category),'difficulty',lower(p_difficulty),'picture_ms',30000,'questions',selected_questions
  );
  current_config := jsonb_set(
    jsonb_set(current_config, '{rounds}', coalesce(current_config -> 'rounds', '{}'::jsonb), true),
    round_path,
    round_config,
    true
  );
  update public.matches set game_config = current_config where id = p_match_id;
  return round_config;
end;
$function$
;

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
  picture_ms integer;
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
  -- Use only the server-dealt round limit. Earlier rounds have no marker.
  picture_ms := case when match_config #>> array['rounds',p_round_no::text,'picture_ms'] = '30000'
    then 30000 else 120000 end;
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
      expected_time := round(1750 * greatest(0,1-elapsed/picture_ms));
      if elapsed > picture_ms + 1000 or abs((breakdown->>'time')::integer - expected_time) > 1 then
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
    'score',greatest(0,(a->>'score')::integer - boost_cost.cost),
    'elapsed_ms',(a->>'elapsed_ms')::numeric,
    'tiles_used',(a->>'tiles_used')::integer,
    'breakdown',jsonb_build_object('answer',(a#>>'{breakdown,answer}')::integer,
       'time',(a#>>'{breakdown,time}')::integer,'reveals',(a#>>'{breakdown,reveals}')::integer,
       'boost_penalty',least((a->>'score')::integer,boost_cost.cost))
  ) order by (a->>'question_index')::integer)
  into p_answers from jsonb_array_elements(p_answers) a
  cross join lateral (
    select coalesce(sum(case when boost = 'bomb' then 250 else 125 end), 0)::integer as cost
    from private.round_boost_uses
    where match_id = p_match_id and round_no = p_round_no and user_id = caller
      and picture_index = (a->>'question_index')::integer
  ) boost_cost;
  select sum((a->>'score')::integer) into p_score from jsonb_array_elements(p_answers) a;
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
$function$
;
