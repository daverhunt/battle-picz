begin;

alter table private.removed_match_notices add column opponent_display_name text;

-- Existing notices deliberately retain NULL because their source profiles are gone.
drop function public.removed_match_notices(uuid);
create function public.removed_match_notices(p_match_id uuid default null)
returns table(match_id uuid, opponent_display_name text)
language sql
stable
security definer
set search_path = ''
as $$
  select notice.match_id, notice.opponent_display_name
  from private.removed_match_notices notice
  where notice.user_id = auth.uid()
    and (p_match_id is null or notice.match_id = p_match_id)
  order by notice.created_at desc, notice.match_id
  limit 20;
$$;

revoke all on function public.removed_match_notices(uuid) from public, anon;
grant execute on function public.removed_match_notices(uuid) to authenticated;

create or replace function public.delete_my_account()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  caller uuid := auth.uid();
  deleted_display_name text;
begin
  if caller is null then
    raise exception 'Authentication required' using errcode = '28000';
  end if;

  perform 1 from auth.users where id = caller for update;
  if not found then return; end if;

  -- Lock the profile so concurrent inserts cannot create new references.
  select display_name into deleted_display_name from public.profiles where id = caller for update;
  -- Serialize with match joins, submissions and archival before recording notices.
  perform m.id from public.matches m
  where m.created_by = caller or exists (
    select 1 from public.match_players p where p.match_id = m.id and p.user_id = caller
  )
  order by m.id for update;
  insert into private.removed_match_notices(user_id, match_id, opponent_display_name)
  select opponent.user_id, m.id, deleted_display_name
  from public.matches m
  join public.match_players opponent on opponent.match_id = m.id and opponent.user_id <> caller
  where m.status in ('active','waiting') and (m.created_by = caller or exists (
    select 1 from public.match_players p where p.match_id = m.id and p.user_id = caller
  ))
  on conflict do nothing;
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

notify pgrst, 'reload schema';
commit;
