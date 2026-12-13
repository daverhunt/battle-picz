begin;

create table private.studio_ad_reward_requests (
  id uuid primary key default gen_random_uuid(),
  player_id uuid not null references public.profiles(id) on delete cascade,
  platform text not null check (platform in ('android','ios')),
  ad_unit text not null,
  coins integer not null check (coins between 1 and 1000),
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '30 minutes',
  transaction_id text unique,
  credited_at timestamptz,
  resulting_balance bigint
);
create index studio_ad_reward_requests_player_idx on private.studio_ad_reward_requests(player_id,created_at desc);
revoke all on private.studio_ad_reward_requests from public, anon, authenticated;

create function public.request_pic_rivals_ad_reward(p_platform text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  player uuid := auth.uid();
  config jsonb;
  request uuid;
begin
  if player is null then raise insufficient_privilege; end if;
  config := public.studio_ad_config('pic-rivals',p_platform);
  if p_platform not in ('android','ios') or config->'ads_enabled' is distinct from 'true'::jsonb
    or config->'rewarded_ads_enabled' is distinct from 'true'::jsonb
    or config->'ads_test_mode' is distinct from 'false'::jsonb
    or config->>'rewarded_unit' is null then
    raise exception 'Live rewarded advertising is disabled';
  end if;
  perform 1 from public.profiles where id = player for update;
  if not found then raise insufficient_privilege; end if;
  if (select count(*) from private.studio_ad_reward_requests
      where player_id = player and created_at >= now() - interval '24 hours') >= 10 then
    raise exception 'Daily rewarded ad limit reached';
  end if;
  insert into private.studio_ad_reward_requests(player_id,platform,ad_unit,coins)
  values(player,p_platform,config->>'rewarded_unit',(config->>'rewarded_ad_coins')::integer)
  returning id into request;
  return request;
end;
$$;

-- Only the trusted callback function with a verified AdMob signature may call this.
create function public.credit_verified_admob_reward(
  p_request uuid,p_transaction text,p_ad_unit text,p_signed_at timestamptz
)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  request private.studio_ad_reward_requests%rowtype;
  balance bigint;
begin
  if p_transaction is null or p_transaction !~ '^[A-Za-z0-9._:-]{1,160}$' then
    raise exception 'Invalid AdMob transaction';
  end if;
  select * into request from private.studio_ad_reward_requests where id = p_request for update;
  if not found or p_ad_unit is null or p_ad_unit not in (request.ad_unit,split_part(request.ad_unit,'/',2)) then
    raise exception 'Invalid rewarded ad request';
  end if;
  if request.transaction_id is not null then
    if request.transaction_id <> p_transaction then raise exception 'Reward already verified'; end if;
    return jsonb_build_object('coins',request.coins,'balance',request.resulting_balance,'duplicate',true);
  end if;
  if p_signed_at is null or p_signed_at < request.created_at - interval '1 minute'
    or p_signed_at > least(request.expires_at,now() + interval '1 minute') then
    raise exception 'Expired rewarded ad request';
  end if;
  -- A valid pre-existing ticket remains redeemable after the ad kill switch is used.
  update public.profiles set coins = coins + request.coins
  where id = request.player_id returning coins into balance;
  if not found then raise exception 'Player no longer exists'; end if;
  update private.studio_ad_reward_requests
  set transaction_id = p_transaction, credited_at = now(), resulting_balance = balance
  where id = request.id;
  return jsonb_build_object('coins',request.coins,'balance',balance,'duplicate',false);
end;
$$;

revoke all on function public.request_pic_rivals_ad_reward(text),
 public.credit_verified_admob_reward(uuid,text,text,timestamptz) from public,anon,authenticated;
grant execute on function public.request_pic_rivals_ad_reward(text) to authenticated;
grant execute on function public.credit_verified_admob_reward(uuid,text,text,timestamptz) to service_role;
select cron.schedule('pic-rivals-prune-ad-rewards','41 4 * * *',
  'delete from private.studio_ad_reward_requests where expires_at < now() - interval ''180 days''');
notify pgrst, 'reload schema';
commit;
