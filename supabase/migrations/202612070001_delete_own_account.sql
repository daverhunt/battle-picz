-- Account deletion is distinct from the disabled game-data reset RPC.
create function public.delete_my_account()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  caller uuid := auth.uid();
begin
  if caller is null then
    raise exception 'Authentication required' using errcode = '28000';
  end if;

  perform 1 from auth.users where id = caller for update;
  if not found then return; end if;

  -- Lock the profile so concurrent inserts cannot create new references.
  perform 1 from public.profiles where id = caller for update;
  delete from public.matches m
  where m.created_by = caller or exists (
    select 1 from public.match_players p where p.match_id = m.id and p.user_id = caller
  );
  delete from private.match_archive where participant_ids @> array[caller];
  delete from public.notification_outbox
  where recipient_user_id = caller or actor_user_id = caller;

  -- Session, identity, profile and dependent data are removed by foreign keys.
  delete from auth.users where id = caller;
end;
$$;

revoke all on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;
