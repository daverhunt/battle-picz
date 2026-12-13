begin;

create table private.pic_rivals_metrics (
  player_id uuid not null references public.profiles(id) on delete cascade,
  event text not null,
  event_key text not null,
  occurred_at timestamptz not null default now(),
  dimension text not null default '',
  amount bigint,
  primary key (player_id, event, event_key)
);
create index pic_rivals_metrics_time_idx on private.pic_rivals_metrics (occurred_at);
create index pic_rivals_metrics_event_time_idx on private.pic_rivals_metrics (event, occurred_at);
revoke all on private.pic_rivals_metrics from public, anon, authenticated;

create function private.record_pic_rivals_match_metric()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    insert into private.pic_rivals_metrics(player_id,event,event_key,occurred_at,dimension)
    values (new.created_by,'game_created',new.id::text,new.created_at,new.mode)
    on conflict do nothing;
  elsif new.status is distinct from old.status then
    if new.status = 'active' and new.mode = 'random' then
      insert into private.pic_rivals_metrics(player_id,event,event_key,amount)
      values(new.created_by,'random_match_wait',new.id::text,
        greatest(0,extract(epoch from coalesce(new.started_at,now()) - new.created_at))::bigint)
      on conflict do nothing;
    elsif new.status in ('complete','cancelled') then
      insert into private.pic_rivals_metrics(player_id,event,event_key,occurred_at,dimension)
      select player.user_id,
        case when new.status = 'complete' then 'game_completed' else 'game_abandoned' end,
        new.id::text,coalesce(new.completed_at,now()),new.mode
      from public.match_players player where player.match_id = new.id
      on conflict do nothing;
    end if;
  end if;
  return new;
end;
$$;

create function private.record_pic_rivals_join_metric()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.player_no = 2 then
    insert into private.pic_rivals_metrics(player_id,event,event_key,occurred_at,dimension)
    select new.user_id,'game_joined',m.id::text,new.joined_at,m.mode
    from public.matches m where m.id = new.match_id on conflict do nothing;
  end if;
  return new;
end;
$$;

create function private.record_pic_rivals_turn_metric()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into private.pic_rivals_metrics(player_id,event,event_key,occurred_at,dimension)
  select new.user_id,'turn_completed',new.match_id::text || ':' || new.round_no,
    new.completed_at,left(coalesce(m.game_config #>> array['rounds',new.round_no::text,'category'],''),28)
  from public.matches m where m.id = new.match_id on conflict do nothing;
  return new;
end;
$$;

create function private.record_pic_rivals_boost_metric()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into private.pic_rivals_metrics(player_id,event,event_key,dimension)
  values(new.user_id,'boost_used',new.match_id::text || ':' || new.round_no || ':' || new.request_id,new.boost)
  on conflict do nothing;
  return new;
end;
$$;

create function private.record_pic_rivals_coin_metric()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into private.pic_rivals_metrics(player_id,event,event_key,amount)
  values(new.id,case when new.coins > old.coins then 'coins_earned' else 'coins_spent' end,
    gen_random_uuid()::text,abs(new.coins - old.coins));
  return new;
end;
$$;

create trigger pic_rivals_metric_match after insert or update of status on public.matches
for each row execute function private.record_pic_rivals_match_metric();
create trigger pic_rivals_metric_join after insert on public.match_players
for each row execute function private.record_pic_rivals_join_metric();
create trigger pic_rivals_metric_turn after insert on public.match_turns
for each row execute function private.record_pic_rivals_turn_metric();
create trigger pic_rivals_metric_boost after insert on private.round_boost_uses
for each row execute function private.record_pic_rivals_boost_metric();
create trigger pic_rivals_metric_coins after update of coins on public.profiles
for each row when (old.coins is distinct from new.coins) execute function private.record_pic_rivals_coin_metric();

create function public.record_pic_rivals_client_metric(p_event text, p_dimension text default '')
returns void language plpgsql security definer set search_path = '' as $$
declare
  player uuid := auth.uid();
begin
  if player is null then raise insufficient_privilege; end if;
  if not coalesce(case p_event
    when 'activity' then p_dimension = ''
    when 'auth_return' then p_dimension in ('google','email','guest','account')
    when 'auth_failure' then p_dimension in ('google','email','guest','account')
    when 'app_error' then p_dimension in ('script','promise')
    when 'ad_request' then p_dimension in ('rewarded','interstitial','banner')
    when 'ad_impression' then p_dimension in ('rewarded','interstitial','banner')
    when 'ad_failure' then p_dimension in ('rewarded','interstitial','banner')
    else false end,false) then raise exception 'Unsupported application metric'; end if;
  insert into private.pic_rivals_metrics(player_id,event,event_key,dimension)
  select player,p_event,(now() at time zone 'UTC')::date::text || ':' || p_dimension,p_dimension
  where exists (select 1 from public.profiles where id = player)
  on conflict do nothing;
end;
$$;

create function private.prune_pic_rivals_metrics()
returns void language sql set search_path = '' as $$
  delete from private.pic_rivals_metrics where occurred_at < now() - interval '180 days';
$$;

select cron.schedule('pic-rivals-prune-metrics','23 4 * * *','select private.prune_pic_rivals_metrics()');

revoke all on function private.record_pic_rivals_match_metric(),private.record_pic_rivals_join_metric(),
 private.record_pic_rivals_turn_metric(),private.record_pic_rivals_boost_metric(),
 private.record_pic_rivals_coin_metric(),private.prune_pic_rivals_metrics()
 from public, anon, authenticated;
revoke all on function public.record_pic_rivals_client_metric(text,text) from public, anon, authenticated;
grant execute on function public.record_pic_rivals_client_metric(text,text) to authenticated;
notify pgrst, 'reload schema';
commit;
