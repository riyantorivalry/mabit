-- Allow the teacher to select exactly the questions covered in the session.
create or replace function public.manage_required_quiz(p_event uuid,p_action text,p_id uuid,p_version integer,p_payload jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
declare v_id uuid;v_theme uuid;v_count integer;v_available integer;v_ids uuid[];q public.required_quizzes;begin
 if not public.is_event_admin(p_event) then raise exception 'FORBIDDEN';end if;
 perform 1 from public.events where id=p_event and status in ('live','finished') for update;if not found then raise exception 'QUIZ_CLOSED';end if;
 if p_action='create' then
  if exists(select 1 from public.events where id=p_event and quiz_ranking_state='revealed') then raise exception 'QUIZ_BLOCKED_FINAL';end if;
  if jsonb_typeof(p_payload)<>'object' or length(trim(coalesce(p_payload->>'title',''))) not between 3 and 100 or length(coalesce(p_payload->>'note',''))>500 or coalesce(p_payload->>'count','')!~'^[1-9][0-9]{0,8}$' then raise exception 'VALIDATION_ERROR';end if;
  v_theme:=(p_payload->>'themeId')::uuid;v_count:=(p_payload->>'count')::int;
  if p_payload ? 'questionIds' then
   if jsonb_typeof(p_payload->'questionIds') is distinct from 'array' then raise exception 'VALIDATION_ERROR';end if;
   v_ids:=array(select value::uuid from jsonb_array_elements_text(p_payload->'questionIds'));
   if cardinality(v_ids)=0 or cardinality(v_ids)<>(select count(distinct id) from unnest(v_ids)id) then raise exception 'VALIDATION_ERROR';end if;
   if v_count<>cardinality(v_ids) then raise exception 'VALIDATION_ERROR';end if;
  end if;
  if not exists(select 1 from public.quiz_themes where id=v_theme and event_id=p_event and seed_code in ('adab','ukhuwah','amanah','digital','kebiasaan')) then raise exception 'THEME_FIXED';end if;
  select count(*) into v_available from public.quiz_questions where event_id=p_event and theme_id=v_theme and published and length(source)>0 and (v_ids is null or id=any(v_ids));
  if v_count>v_available then raise exception 'INSUFFICIENT_QUESTIONS';end if;
  insert into public.required_quizzes(event_id,title,note,theme_id) values(p_event,trim(p_payload->>'title'),coalesce(p_payload->>'note',''),v_theme) returning id into v_id;
  insert into public.required_quiz_items(quiz_id,source_question_id,prompt,options,correct_index,explanation,source)
  select v_id,id,prompt,options,correct_index,explanation,source from public.quiz_questions where event_id=p_event and theme_id=v_theme and published and length(source)>0 and (v_ids is null or id=any(v_ids)) order by random() limit v_count;
 elsif p_action in ('open','close') then
  select * into q from public.required_quizzes where id=p_id and event_id=p_event for update;
  if not found then raise exception 'FORBIDDEN';end if;if p_version is distinct from q.version then raise exception 'VERSION_CONFLICT';end if;
  if p_action='open' then
   if q.state<>'draft' then raise exception 'ASSESSMENT_CLOSED';end if;
   if exists(select 1 from public.events where id=p_event and quiz_ranking_state='revealed') then raise exception 'QUIZ_BLOCKED_FINAL';end if;
   update public.required_quizzes set state='open',opened_at=clock_timestamp(),version=version+1 where id=q.id;
  else
   if q.state<>'open' then raise exception 'ASSESSMENT_CLOSED';end if;
   update public.required_quizzes set state='closed',closed_at=clock_timestamp(),version=version+1 where id=q.id;
  end if;v_id:=q.id;
 else raise exception 'VALIDATION_ERROR';end if;
 insert into public.audit_logs(event_id,actor_id,action,target_id) values(p_event,auth.uid(),'required_quiz.'||p_action,v_id);
 return jsonb_build_object('id',v_id);
end $$;

