begin;

create table private.round_boost_uses (
  match_id uuid not null references public.matches(id) on delete cascade,
  round_no integer not null check (round_no > 0),
  user_id uuid not null references public.profiles(id) on delete cascade,
  request_id uuid not null,
  boost text not null check (boost in ('bomb', 'remove', 'reveal')),
  picture_index integer not null check (picture_index between 0 and 2),
  primary key (match_id, round_no, user_id, request_id)
);
revoke all on private.round_boost_uses from public, anon, authenticated;

create function public.round_boosts(p_match_id uuid, p_round_no integer)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  caller uuid := auth.uid();
begin
  if caller is null or not private.is_match_participant(p_match_id) then
    raise exception 'Match not found';
  end if;
  return (
    select jsonb_build_object(
      'bomb', 1 - count(*) filter (where boost = 'bomb'),
      'remove', 2 - count(*) filter (where boost = 'remove'),
      'reveal', 2 - count(*) filter (where boost = 'reveal'),
      'penalties', array[
        coalesce(sum(case when boost = 'bomb' then 250 else 125 end) filter (where picture_index = 0), 0),
        coalesce(sum(case when boost = 'bomb' then 250 else 125 end) filter (where picture_index = 1), 0),
        coalesce(sum(case when boost = 'bomb' then 250 else 125 end) filter (where picture_index = 2), 0)
      ])
    from private.round_boost_uses
    where match_id = p_match_id and round_no = p_round_no and user_id = caller
  );
end;
$$;

create function public.use_round_boost(
  p_match_id uuid, p_round_no integer, p_picture_index integer, p_boost text, p_request_id uuid
)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  caller uuid := auth.uid();
  battle public.matches%rowtype;
  player integer;
  previous_use private.round_boost_uses%rowtype;
begin
  if caller is null or not private.is_match_participant(p_match_id) then
    raise exception 'Match not found';
  end if;
  if p_boost is null or p_boost not in ('bomb', 'remove', 'reveal') or
     p_picture_index is null or p_picture_index not between 0 and 2 or
     p_round_no is null or p_round_no < 1 or p_request_id is null then
    raise exception 'Invalid boost request';
  end if;

  select * into battle from public.matches where id = p_match_id for update;
  select player_no into player from public.match_players
  where match_id = p_match_id and user_id = caller;
  select * into previous_use from private.round_boost_uses
  where match_id = p_match_id and round_no = p_round_no and user_id = caller and request_id = p_request_id;
  if found then
    if previous_use.boost <> p_boost or previous_use.picture_index <> p_picture_index then
      raise exception 'Boost request does not match the earlier use';
    end if;
    return public.round_boosts(p_match_id, p_round_no);
  end if;

  if player is null or battle.week_start is distinct from private.tournament_week_start()
     or (battle.status is distinct from 'active' and
         not (battle.status = 'waiting' and p_round_no = 1 and player = 1))
     or battle.game_config #> array['rounds', p_round_no::text] is null
     or exists (select 1 from public.match_turns where match_id = p_match_id and round_no = p_round_no and user_id = caller)
     or (p_round_no > 1 and (select count(*) from public.match_turns
          where match_id = p_match_id and round_no = p_round_no - 1) <> 2)
     or (player <> case when p_round_no % 2 = 1 then 1 else 2 end and
         not exists (select 1 from public.match_turns
          where match_id = p_match_id and round_no = p_round_no and user_id <> caller)) then
    raise exception 'This round is not ready for boosts';
  end if;

  if (public.round_boosts(p_match_id, p_round_no)->>p_boost)::integer < 1 then
    raise exception 'No more of that boost this round';
  end if;

  insert into private.round_boost_uses(match_id, round_no, user_id, request_id, boost, picture_index)
  values (p_match_id, p_round_no, caller, p_request_id, p_boost, p_picture_index);
  return public.round_boosts(p_match_id, p_round_no);
end;
$$;

revoke all on function public.round_boosts(uuid, integer) from public, anon;
revoke all on function public.use_round_boost(uuid, integer, integer, text, uuid) from public, anon;
grant execute on function public.round_boosts(uuid, integer) to authenticated;
grant execute on function public.use_round_boost(uuid, integer, integer, text, uuid) to authenticated;
revoke execute on function public.consume_power_up(text) from public, anon, authenticated;

-- Some live environments installed the legacy shop through scripts/power-up-shop.sql.
do $$
begin
  if to_regprocedure('public.purchase_power_up(text)') is not null then
    execute 'revoke execute on function public.purchase_power_up(text) from public, anon, authenticated';
  end if;
end;
$$;

-- Apply the recorded costs after validating the existing raw score wire format.
do $$
declare
  source text := pg_get_functiondef('public.submit_turn(uuid,integer,integer,jsonb,jsonb,boolean)'::regprocedure);
  score_line text := $anchor$    'score',(a->>'score')::integer,$anchor$;
  result_line text := $anchor$  into p_answers from jsonb_array_elements(p_answers) a;$anchor$;
  breakdown_line text := $anchor$       'time',(a#>>'{breakdown,time}')::integer,'reveals',(a#>>'{breakdown,reveals}')::integer)$anchor$;
begin
  if strpos(source,score_line) = 0 or strpos(source,result_line) = 0 or strpos(source,breakdown_line) = 0 then
    raise exception 'Unexpected submit_turn implementation';
  end if;

  source := replace(source,score_line,$replacement$    'score',greatest(0,(a->>'score')::integer - boost_cost.cost),$replacement$);
  source := replace(source,breakdown_line,$replacement$       'time',(a#>>'{breakdown,time}')::integer,'reveals',(a#>>'{breakdown,reveals}')::integer,
       'boost_penalty',least((a->>'score')::integer,boost_cost.cost))$replacement$);
  source := replace(source,result_line,$replacement$  into p_answers from jsonb_array_elements(p_answers) a
  cross join lateral (
    select coalesce(sum(case when boost = 'bomb' then 250 else 125 end), 0)::integer as cost
    from private.round_boost_uses
    where match_id = p_match_id and round_no = p_round_no and user_id = caller
      and picture_index = (a->>'question_index')::integer
  ) boost_cost;
  select sum((a->>'score')::integer) into p_score from jsonb_array_elements(p_answers) a;$replacement$);
  execute source;
end;
$$;

notify pgrst, 'reload schema';
commit;
