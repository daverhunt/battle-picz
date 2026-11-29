-- Run on a test database containing a player and the seeded FOOD catalogue.
-- All writes, including the test match, are rolled back.
begin;
do $security_test$
declare
  caller uuid;
  mid uuid;
  cfg jsonb;
  good jsonb;
  bad jsonb;
  points integer;
  refused boolean;
begin
  select id into caller from public.profiles order by id limit 1;
  if caller is null then raise exception 'Test requires an existing test profile'; end if;
  perform set_config('request.jwt.claim.sub',caller::text,true);
  perform set_config('request.jwt.claims',jsonb_build_object('sub',caller,'role','authenticated')::text,true);
  refused := false;
  begin
    perform public.create_challenge('{"rounds":{"1":{"difficulty":"easy"}}}'::jsonb,null);
  exception when others then
    if sqlerrm <> 'Unsupported game configuration' then raise; end if; refused := true;
  end;
  if not refused then raise exception 'Client game configuration accepted'; end if;
  select match_id into mid from public.create_challenge('{"version":1}'::jsonb,null);
  cfg := public.set_round_config(mid,1,'FOOD','easy');
  select jsonb_agg(jsonb_build_object('question_index',i-1,'answer',q->>'a','correct',true,
     'score',1250+875+round(2000*exp(-1/10.5))::integer,'elapsed_ms',60000,'tiles_used',1,
     'breakdown',jsonb_build_object('answer',1250,'time',875,'reveals',round(2000*exp(-1/10.5))::integer)) order by i)
  into good from jsonb_array_elements(cfg->'questions') with ordinality x(q,i);
  select sum((a->>'score')::integer) into points from jsonb_array_elements(good) a;
  -- Inflated but internally consistent bonus, malformed correctness and impossible reveal allowance.
  bad := jsonb_set(jsonb_set(good,'{0,breakdown,time}','1000'::jsonb),'{0,score}',to_jsonb((good#>>'{0,score}')::integer+125));
  refused := false;
  begin perform public.submit_turn(mid,1,points+125,bad,'[]',false);
  exception when others then if sqlerrm <> 'Invalid time bonus' then raise; end if; refused := true; end;
  if not refused then raise exception 'Inflated time bonus accepted'; end if;
  bad := jsonb_set(good,'{0,correct}','null'::jsonb);
  refused := false;
  begin perform public.submit_turn(mid,1,points,bad,'[]',false);
  exception when others then if sqlerrm <> 'Invalid picture result types' then raise; end if; refused := true; end;
  if not refused then raise exception 'Invalid correctness accepted'; end if;
  bad := jsonb_set(good,'{0,tiles_used}','50'::jsonb);
  refused := false;
  begin perform public.submit_turn(mid,1,points,bad,'[]',false);
  exception when others then if sqlerrm <> 'Invalid picture metrics' then raise; end if; refused := true; end;
  if not refused then raise exception 'Impossible tile count accepted'; end if;
  perform public.submit_turn(mid,1,points,good,'[{"question_index":0,"score":999999,"elapsed_ms":0}]',false);
  if not exists(select 1 from public.match_turns t where t.match_id=mid and t.user_id=caller and t.score=points and jsonb_array_length(t.ghost_timeline)=3 and (t.ghost_timeline#>>'{0,score}')::integer=(good#>>'{0,score}')::integer) then
    raise exception 'Valid turn was not saved with canonical ghost'; end if;
  refused := false;
  begin perform public.submit_turn(mid,1,points,good,'[]',false);
  exception when others then if sqlerrm <> 'This round has already been submitted' then raise; end if; refused := true; end;
  if not refused then raise exception 'Duplicate turn accepted'; end if;
  if has_function_privilege('authenticated','public.reset_my_game_data()','execute') or has_function_privilege('anon','public.reset_my_game_data()','execute') then
    raise exception 'Debug reset is accessible'; end if;
end;
$security_test$;
rollback;
