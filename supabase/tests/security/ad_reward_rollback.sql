-- Run only against a local test database. All reward and config changes roll back.
begin;
do $$
declare
  player uuid := gen_random_uuid();
  request_id uuid;
  start_balance bigint;
  award jsonb;
  unit text := 'ca-app-pub-3940256099942544/5224354917';
begin
  if has_function_privilege('authenticated','public.credit_verified_admob_reward(uuid,text,text,timestamptz)','execute') then
    raise exception 'Players can call the ad credit RPC';
  end if;
  insert into auth.users(id,raw_user_meta_data) values(player,'{}');
  select coins into start_balance from public.profiles where id=player;
  perform set_config('request.jwt.claim.sub',player::text,true);
  perform set_config('request.jwt.claims',jsonb_build_object('sub',player,'role','authenticated')::text,true);
  begin
    perform public.request_pic_rivals_ad_reward('android');
    raise exception 'The default configuration offered a real reward';
  exception when raise_exception then
    if sqlerrm <> 'Live rewarded advertising is disabled' then raise; end if;
  end;

  update private.studio_ad_settings
  set ads_enabled=true,rewarded_ads_enabled=true,ads_test_mode=false,rewarded_unit=unit
  where title='pic-rivals' and platform in ('global','android');
  request_id := public.request_pic_rivals_ad_reward('android');
  award := public.credit_verified_admob_reward(request_id,'verified-test-1',unit,now());
  if award->'coins' is distinct from '20'::jsonb or award->'duplicate' is distinct from 'false'::jsonb then
    raise exception 'First reward not recorded';
  end if;
  award := public.credit_verified_admob_reward(request_id,'verified-test-1',unit,now());
  if award->'duplicate' is distinct from 'true'::jsonb
    or (select coins from public.profiles where id=player) <> start_balance + 20 then
    raise exception 'A repeated callback credited twice';
  end if;
end;
$$;
rollback;
