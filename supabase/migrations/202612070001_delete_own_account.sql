-- A private receipt lets surviving players distinguish deletion from a failed load.
create table private.removed_match_notices (
  user_id uuid not null references public.profiles(id) on delete cascade,
  match_id uuid not null,
  created_at timestamptz not null default now(),
  primary key (user_id, match_id)
);

create function public.removed_match_notices(p_match_id uuid default null)
returns table(match_id uuid)
language sql
stable
security definer
set search_path = ''
as $$
  select notice.match_id
  from private.removed_match_notices notice
  where notice.user_id = auth.uid()
    and (p_match_id is null or notice.match_id = p_match_id)
  order by notice.created_at desc, notice.match_id
  limit 20;
$$;

create function public.remove_ended_match(p_match_id uuid)
returns void
language sql
security definer
set search_path = ''
as $$
  delete from private.removed_match_notices notice
  where notice.user_id = auth.uid() and notice.match_id = p_match_id;
$$;

revoke all on table private.removed_match_notices from public, anon, authenticated;
revoke all on function public.removed_match_notices(uuid) from public, anon;
revoke all on function public.remove_ended_match(uuid) from public, anon;
grant execute on function public.removed_match_notices(uuid) to authenticated;
grant execute on function public.remove_ended_match(uuid) to authenticated;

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
  -- Serialize with match joins, submissions and archival before recording notices.
  perform m.id from public.matches m
  where m.created_by = caller or exists (
    select 1 from public.match_players p where p.match_id = m.id and p.user_id = caller
  )
  order by m.id for update;
  insert into private.removed_match_notices(user_id, match_id)
  select opponent.user_id, m.id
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

revoke all on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;
