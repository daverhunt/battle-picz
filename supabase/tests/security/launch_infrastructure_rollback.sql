-- Apply launch migrations 001 through 003 before running this test on a sandbox.
begin;

do $$
declare
  admin_id uuid := gen_random_uuid();
  test_player uuid := gen_random_uuid();
  settings jsonb;
  changed jsonb;
  metrics jsonb;
begin
  insert into auth.users(id,raw_user_meta_data) values (admin_id,'{}'),(test_player,'{}');
  insert into private.studio_title_admins(title,user_id) values ('pic-rivals',admin_id);
  perform set_config('request.jwt.claim.sub',test_player::text,true);
  perform set_config('request.jwt.claims',jsonb_build_object('sub',test_player,'role','authenticated')::text,true);

  if has_table_privilege('authenticated','private.studio_ad_settings','update')
    or has_table_privilege('authenticated','private.pic_rivals_metrics','select')
    or has_function_privilege('anon','public.pic_rivals_admin_metrics(text)','execute') then
    raise exception 'Unexpected public launch permissions';
  end if;
  begin
    perform public.pic_rivals_admin_metrics('today');
    raise exception 'Ordinary player could read administrative metrics';
  exception when insufficient_privilege then null;
  end;
  begin
    perform public.studio_admin_update_ads('pic-rivals','global',1,'{"ads_enabled":true}');
    raise exception 'Ordinary player could change advertising';
  exception when insufficient_privilege then null;
  end;
  begin
    perform public.record_pic_rivals_client_metric('coins_earned','');
    raise exception 'Client could forge coin earnings';
  exception when raise_exception then
    if sqlerrm <> 'Unsupported application metric' then raise; end if;
  end;
  perform public.record_pic_rivals_client_metric('activity','');
  perform public.record_pic_rivals_client_metric('activity','');
  if (select count(*) from private.pic_rivals_metrics m where m.player_id = test_player and event = 'activity') <> 1 then
    raise exception 'Daily activity was counted twice';
  end if;

  settings := public.studio_ad_config('pic-rivals','android');
  if settings->'ads_enabled' is distinct from 'false'::jsonb then
    raise exception 'Advertising did not default off';
  end if;
  perform set_config('request.jwt.claim.sub',admin_id::text,true);
  perform set_config('request.jwt.claims',jsonb_build_object('sub',admin_id,'role','authenticated')::text,true);
  select value into settings from jsonb_array_elements(public.studio_admin_ad_settings('pic-rivals'))
    where value->>'platform' = 'android';
  changed := public.studio_admin_update_ads('pic-rivals','android',(settings->>'revision')::bigint,'{"ads_enabled":true}');
  if (public.studio_ad_config('pic-rivals','android')->>'ads_enabled')::boolean then
    raise exception 'Android can override the global kill switch';
  end if;
  if not exists (select 1 from private.studio_ad_settings_audit
    where title = 'pic-rivals' and platform = 'android' and changed_by = admin_id and updated = changed) then
    raise exception 'Advertising update was not audited';
  end if;
  begin
    perform public.studio_admin_update_ads('pic-rivals','android',(changed->>'revision')::bigint,
      '{"ads_test_mode":false}');
    raise exception 'Administrator enabled live ads';
  exception when raise_exception then
    if sqlerrm <> 'Live advertising is not enabled for this release' then raise; end if;
  end;
  metrics := public.pic_rivals_admin_metrics('today');
  if (metrics->>'dau')::integer < 1 then
    raise exception 'Authenticated activity was not counted';
  end if;
end;
$$;
rollback;
