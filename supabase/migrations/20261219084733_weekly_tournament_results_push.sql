-- The tournament rolls over at Monday 00:00 UTC. Settlement remains on lobby open.
-- Replace per-reward pushes so late settlement cannot send a stale reminder.
drop trigger if exists notification_weekly_reward_updated on public.weekly_rewards;

create or replace function private.queue_weekly_tournament_results()
returns integer language plpgsql security invoker set search_path = '' as $$
declare
  finished_week date := private.tournament_week_start() - 7;
  queued integer;
begin
  insert into public.notification_outbox
    (recipient_user_id, event_type, dedupe_key, payload)
  select distinct s.user_id, 'weekly_summary',
    'week:' || finished_week || ':weekly_summary:' || s.user_id,
    jsonb_build_object('screen','weekly_summary','week_start',finished_week)
  from public.web_push_subscriptions s
  where s.enabled
  on conflict (dedupe_key) do nothing;
  get diagnostics queued = row_count;
  return queued;
end;
$$;
revoke all on function private.queue_weekly_tournament_results() from public, anon, authenticated, service_role;

select cron.schedule('pic-rivals-weekly-tournament-results','0 0 * * 1',
  'select private.queue_weekly_tournament_results()');
