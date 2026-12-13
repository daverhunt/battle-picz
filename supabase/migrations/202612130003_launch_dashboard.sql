begin;

create function public.pic_rivals_admin_metrics(p_range text)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  today date := (now() at time zone 'UTC')::date;
  start_day date;
  start_at timestamptz;
  result jsonb;
begin
  if not private.is_title_admin('pic-rivals') then raise insufficient_privilege; end if;
  start_day := case p_range
    when 'today' then today when '7d' then today - 6 when '30d' then today - 29
    when '90d' then today - 89 when 'all' then today - 179 else null end;
  if start_day is null then raise exception 'Unsupported date range'; end if;
  start_at := start_day::timestamp at time zone 'UTC';

  with activity as materialized (
    select distinct player_id, (occurred_at at time zone 'UTC')::date as active_day
    from private.pic_rivals_metrics
    where event in ('activity','turn_completed') and occurred_at >= start_at - interval '30 days'
  ), selected as materialized (
    select event,event_key,player_id,dimension,amount
    from private.pic_rivals_metrics where occurred_at >= start_at
  ), cohorts as materialized (
    select id, (created_at at time zone 'UTC')::date cohort_day
    from public.profiles where created_at >= start_at
  ), daily as (
    select cohort_day as "day",count(*) players from cohorts group by cohort_day
  ), retention as (
    select offsets.days,
      count(*) filter (where c.cohort_day + offsets.days < today) eligible,
      count(*) filter (where c.cohort_day + offsets.days < today and a.player_id is not null) returned
    from (values (1),(7),(30)) as offsets(days)
    left join cohorts c on true
    left join activity a on a.player_id = c.id and a.active_day = c.cohort_day + offsets.days
    group by offsets.days
  ), categories as (
    select dimension category, count(*) turns from selected
    where event = 'turn_completed' and dimension <> ''
    group by dimension order by turns desc, dimension limit 20
  ), extra as (
    select event,count(*) observations,coalesce(sum(amount),0) value from selected
    where event not in ('activity','turn_completed','game_created','game_completed')
    group by event
  )
  select jsonb_build_object(
    'total_players',(select count(*) from public.profiles),
    'dau',(select count(distinct player_id) from activity where active_day = today),
    'wau',(select count(distinct player_id) from activity where active_day >= today-6),
    'mau',(select count(distinct player_id) from activity where active_day >= today-29),
    'new_players',(select count(*) from cohorts),
    'new_by_day',(select coalesce(jsonb_agg(to_jsonb(daily) order by daily.day),'[]') from daily),
    'games_started',(select count(*) from selected where event = 'game_created'),
    'games_completed',(select count(distinct event_key) from selected where event = 'game_completed'),
    'first_game_players',(select count(distinct c.id) from cohorts c
      join selected s on s.player_id = c.id and s.event = 'game_completed'),
    'first_round_players',(select count(distinct c.id) from cohorts c
      join selected s on s.player_id = c.id and s.event = 'turn_completed'),
    'participations',(select count(*) from selected where event = 'game_completed'),
    'participating_players',(select count(distinct player_id) from selected where event = 'game_completed'),
    'retention',(select jsonb_agg(to_jsonb(retention) order by days) from retention),
    'categories',(select coalesce(jsonb_agg(to_jsonb(categories)),'[]') from categories),
    'events',(select coalesce(jsonb_agg(to_jsonb(extra) order by event),'[]') from extra),
    'revenue',null
  ) into result;
  return result;
end;
$$;

revoke all on function public.pic_rivals_admin_metrics(text) from public, anon, authenticated;
grant execute on function public.pic_rivals_admin_metrics(text) to authenticated;
notify pgrst, 'reload schema';
commit;
