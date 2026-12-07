-- Run against a test database after applying the account deletion migration.
begin;
do $test$
declare
  caller uuid := gen_random_uuid();
  other_player uuid := gen_random_uuid();
  shared_match uuid;
  unrelated_match uuid;
  archived_match uuid := gen_random_uuid();
begin
  if has_function_privilege('anon','public.delete_my_account()','execute')
      or not has_function_privilege('authenticated','public.delete_my_account()','execute') then
    raise exception 'Unexpected account deletion grants';
  end if;

  insert into auth.users(id,raw_user_meta_data) values (caller,'{}'),(other_player,'{}');
  perform set_config('request.jwt.claim.sub',other_player::text,true);
  perform set_config('request.jwt.claims',jsonb_build_object('sub',other_player)::text,true);
  select match_id into unrelated_match from public.create_challenge('{}',null);
  perform set_config('request.jwt.claim.sub',caller::text,true);
  perform set_config('request.jwt.claims',jsonb_build_object('sub',caller)::text,true);
  select match_id into shared_match from public.create_challenge('{}',null);
  insert into public.match_players(match_id,user_id,player_no) values (shared_match,other_player,2);
  insert into private.match_archive(match_id,completed_at,participant_ids,snapshot)
  values (archived_match,now(),array[caller,other_player],'{}');

  perform public.delete_my_account();
  perform public.delete_my_account();
  if exists(select 1 from auth.users where id = caller)
      or exists(select 1 from public.profiles where id = caller)
      or exists(select 1 from public.matches where id = shared_match)
      or exists(select 1 from private.match_archive where match_id = archived_match) then
    raise exception 'Deleted account data still exists';
  end if;
  if not exists(select 1 from auth.users where id = other_player)
      or not exists(select 1 from public.matches where id = unrelated_match) then
    raise exception 'Deletion removed unrelated data';
  end if;
end;
$test$;
rollback;
