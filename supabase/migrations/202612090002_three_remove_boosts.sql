begin;

create or replace function public.round_boosts(p_match_id uuid, p_round_no integer)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  caller uuid := auth.uid();
begin
  if caller is null or not private.is_match_participant(p_match_id) then
    raise exception 'Match not found';
  end if;
  return (
    select jsonb_build_object(
      'bomb', 1 - count(*) filter (where boost = 'bomb'),
      'remove', 3 - count(*) filter (where boost = 'remove'),
      'reveal', 2 - count(*) filter (where boost = 'reveal'),
      'penalties', array[
        coalesce(sum(case when boost = 'bomb' then 250 else 125 end) filter (where picture_index = 0), 0),
        coalesce(sum(case when boost = 'bomb' then 250 else 125 end) filter (where picture_index = 1), 0),
        coalesce(sum(case when boost = 'bomb' then 250 else 125 end) filter (where picture_index = 2), 0)
      ])
    from private.round_boost_uses
    where match_id = p_match_id and round_no = p_round_no and user_id = caller
  );
end;
$$;

notify pgrst, 'reload schema';
commit;
