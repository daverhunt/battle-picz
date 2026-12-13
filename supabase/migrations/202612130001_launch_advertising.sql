begin;

create table private.studio_title_admins (
  title text not null,
  user_id uuid not null references auth.users(id) on delete cascade,
  primary key (title, user_id)
);

create function private.is_title_admin(p_title text)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from private.studio_title_admins
    where title = p_title and user_id = auth.uid());
$$;

create table private.studio_ad_settings (
  title text not null,
  platform text not null check (platform in ('global','android','ios','web')),
  revision bigint not null default 1,
  ads_enabled boolean not null default false,
  rewarded_ads_enabled boolean not null default false,
  interstitial_ads_enabled boolean not null default false,
  banner_ads_enabled boolean not null default false,
  ads_test_mode boolean not null default true,
  rewarded_ad_coins integer not null default 20 check (rewarded_ad_coins between 1 and 1000),
  interstitial_every_n_games integer not null default 3 check (interstitial_every_n_games between 1 and 100),
  interstitial_cooldown_seconds integer not null default 300 check (interstitial_cooldown_seconds between 60 and 86400),
  max_interstitials_per_day integer not null default 5 check (max_interstitials_per_day between 0 and 30),
  rewarded_unit text check (rewarded_unit ~ '^ca-app-pub-[0-9]{16}/[0-9]{10}$'),
  interstitial_unit text check (interstitial_unit ~ '^ca-app-pub-[0-9]{16}/[0-9]{10}$'),
  banner_unit text check (banner_unit ~ '^ca-app-pub-[0-9]{16}/[0-9]{10}$'),
  primary key (title, platform)
);

insert into private.studio_ad_settings(title, platform)
select 'pic-rivals', value from unnest(array['global','android','ios','web']) as t(value);

create table private.studio_ad_settings_audit (
  id bigint generated always as identity primary key,
  title text not null,
  platform text not null,
  changed_by uuid references auth.users(id) on delete set null,
  changed_at timestamptz not null default now(),
  previous jsonb not null,
  updated jsonb not null
);

create function public.studio_ad_config(p_title text, p_platform text)
returns jsonb language sql stable security definer set search_path = '' as $$
  select (to_jsonb(platform) - 'revision') || jsonb_build_object(
    'ads_enabled', master.ads_enabled and platform.ads_enabled,
    'rewarded_ads_enabled', master.rewarded_ads_enabled and platform.rewarded_ads_enabled,
    'interstitial_ads_enabled', master.interstitial_ads_enabled and platform.interstitial_ads_enabled,
    'banner_ads_enabled', master.banner_ads_enabled and platform.banner_ads_enabled,
    'ads_test_mode', master.ads_test_mode or platform.ads_test_mode
  )
  from private.studio_ad_settings master
  join private.studio_ad_settings platform on platform.title = master.title
  where master.title = p_title and master.platform = 'global'
    and platform.platform = p_platform and p_platform in ('android','ios','web');
$$;

create function public.studio_admin_ad_settings(p_title text)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if not private.is_title_admin(p_title) then raise insufficient_privilege; end if;
  return (select coalesce(jsonb_agg(to_jsonb(s) order by platform), '[]'::jsonb)
    from private.studio_ad_settings s where title = p_title);
end;
$$;

create function public.studio_admin_update_ads(p_title text, p_platform text, p_revision bigint, p_settings jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  previous private.studio_ad_settings%rowtype;
  desired private.studio_ad_settings%rowtype;
begin
  if not private.is_title_admin(p_title) then raise insufficient_privilege; end if;
  select * into previous from private.studio_ad_settings
  where title = p_title and platform = p_platform for update;
  if not found or p_revision is distinct from previous.revision then
    raise exception 'Advertising settings changed. Reload them and try again.';
  end if;
  if jsonb_typeof(p_settings) is distinct from 'object' or octet_length(p_settings::text) > 4000
     or p_settings ?| array['title','platform','revision']
     or exists (select 1 from jsonb_object_keys(p_settings) k where not to_jsonb(previous) ? k) then
    raise exception 'Invalid advertising settings';
  end if;
  desired := jsonb_populate_record(previous, p_settings);
  -- Live providers and consent are outside this first migration.
  if not desired.ads_test_mode then raise exception 'Live advertising is not enabled for this release'; end if;
  update private.studio_ad_settings set
    revision = previous.revision + 1,
    ads_enabled = desired.ads_enabled,
    rewarded_ads_enabled = desired.rewarded_ads_enabled,
    interstitial_ads_enabled = desired.interstitial_ads_enabled,
    banner_ads_enabled = desired.banner_ads_enabled,
    ads_test_mode = desired.ads_test_mode,
    rewarded_ad_coins = desired.rewarded_ad_coins,
    interstitial_every_n_games = desired.interstitial_every_n_games,
    interstitial_cooldown_seconds = desired.interstitial_cooldown_seconds,
    max_interstitials_per_day = desired.max_interstitials_per_day,
    rewarded_unit = desired.rewarded_unit,
    interstitial_unit = desired.interstitial_unit,
    banner_unit = desired.banner_unit
  where title = p_title and platform = p_platform returning * into desired;
  insert into private.studio_ad_settings_audit(title, platform, changed_by, previous, updated)
  values (p_title, p_platform, auth.uid(), to_jsonb(previous), to_jsonb(desired));
  return to_jsonb(desired);
end;
$$;

revoke all on private.studio_title_admins, private.studio_ad_settings, private.studio_ad_settings_audit from public, anon, authenticated;
revoke all on function private.is_title_admin(text) from public, anon, authenticated;
revoke all on function public.studio_ad_config(text,text), public.studio_admin_ad_settings(text),
  public.studio_admin_update_ads(text,text,bigint,jsonb) from public, anon, authenticated;
grant execute on function public.studio_ad_config(text,text) to anon, authenticated;
grant execute on function public.studio_admin_ad_settings(text), public.studio_admin_update_ads(text,text,bigint,jsonb) to authenticated;
notify pgrst, 'reload schema';
commit;
