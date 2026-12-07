-- Post-session understanding checks have their own attempts and scores.
create table public.required_quizzes(id uuid primary key default gen_random_uuid(),event_id uuid not null references public.events,
 title text not null check(length(title) between 3 and 100),note text not null default '' check(length(note)<=500),theme_id uuid not null,
 state text not null default 'draft' check(state in ('draft','open','closed')),version integer not null default 1,
 created_at timestamptz not null default now(),opened_at timestamptz,closed_at timestamptz,
 foreign key(theme_id,event_id) references public.quiz_themes(id,event_id),unique(id,event_id));
create table public.required_quiz_items(id uuid primary key default gen_random_uuid(),quiz_id uuid not null references public.required_quizzes,
 source_question_id uuid not null references public.quiz_questions,prompt text not null,options text[] not null,
 correct_index integer not null check(correct_index between 0 and 3),explanation text not null,source text not null,unique(quiz_id,source_question_id));
create table public.required_quiz_runs(id uuid primary key default gen_random_uuid(),event_id uuid not null,quiz_id uuid not null,
 participant_id uuid not null,seed uuid not null default gen_random_uuid(),
 foreign key(quiz_id,event_id) references public.required_quizzes(id,event_id),foreign key(participant_id,event_id) references public.participants(id,event_id),unique(quiz_id,participant_id));
create table public.required_quiz_attempts(run_id uuid not null references public.required_quiz_runs,item_id uuid not null references public.required_quiz_items,
 started_at timestamptz not null,expires_at timestamptz not null,option_order integer[] not null,selected_index integer check(selected_index between 0 and 3),
 answered_at timestamptz,points integer check(points in (0,10)),primary key(run_id,item_id));
create index required_quiz_event on public.required_quizzes(event_id,created_at);
create index required_run_participant on public.required_quiz_runs(event_id,participant_id);
do $$declare t text;begin foreach t in array array['required_quizzes','required_quiz_items','required_quiz_runs','required_quiz_attempts'] loop
 execute format('alter table public.%I enable row level security',t);execute format('revoke all on public.%I from anon,authenticated',t);execute format('grant all on public.%I to service_role',t);end loop;end $$;

create function public.get_required_quiz_snapshot(p_event uuid,p_staff boolean default false) returns jsonb language plpgsql security definer set search_path='' as $$
declare v_participant uuid;v_block text;v_review boolean;v_now timestamptz:=statement_timestamp();v_quizzes jsonb:='[]';q public.required_quizzes;r public.required_quiz_runs;v_items jsonb;v_count integer;v_done integer;v_score integer;v_results jsonb;begin
 if p_staff then if not public.is_event_admin(p_event) then raise exception 'FORBIDDEN';end if;
 else select p.id into v_participant from public.participant_bindings b join public.participants p on p.id=b.participant_id where b.event_id=p_event and b.auth_user_id=auth.uid() and p.status<>'inactive';
  if v_participant is null then raise exception 'REGISTRATION_REQUIRED';end if;end if;
 select quiz_ranking_state='revealed' into v_review from public.events where id=p_event and status in ('live','finished');
 if v_review is null then raise exception 'QUIZ_CLOSED';end if;
 v_block:=public.quiz_block_reason(p_event);
 for q in select * from public.required_quizzes where event_id=p_event and (p_staff or state<>'draft') order by created_at,id loop
  r:=null;v_items:='[]';v_results:='[]';v_score:=0;v_done:=0;
  select count(*) into v_count from public.required_quiz_items where quiz_id=q.id;
  if not p_staff then
   insert into public.required_quiz_runs(event_id,quiz_id,participant_id) values(p_event,q.id,v_participant) on conflict do nothing;
   select * into r from public.required_quiz_runs where quiz_id=q.id and participant_id=v_participant;
   select coalesce(sum(a.points),0),count(*) filter(where a.answered_at is not null or a.expires_at<=v_now) into v_score,v_done from public.required_quiz_attempts a where run_id=r.id;
  end if;
  select coalesce(jsonb_agg(jsonb_build_object('id',i.id,'themeId',q.theme_id,
   'prompt',case when p_staff or v_review or a.item_id is not null then i.prompt else '' end,
   'options',case when p_staff or v_review or a.item_id is not null then (select jsonb_agg(i.options[o.canonical+1] order by o.position) from unnest(coalesce(a.option_order,array[0,1,2,3])) with ordinality o(canonical,position)) else '[]'::jsonb end,
   'correctIndex',case when p_staff or v_review then array_position(coalesce(a.option_order,array[0,1,2,3]),i.correct_index)-1 else null end,
   'explanation',case when p_staff or v_review then i.explanation else null end,'source',case when p_staff or v_review then i.source else null end,
   'published',q.state='open','version',1,'hasAnswers',null,
   'attempt',case when a.item_id is not null then jsonb_build_object('startedAt',a.started_at,'expiresAt',a.expires_at,'expired',a.expires_at<=v_now) else null end,
   'answer',case when a.answered_at is not null then jsonb_build_object('selectedIndex',array_position(a.option_order,a.selected_index)-1,'correct',case when v_review then a.points=10 else null end,'points',case when v_review then a.points else null end) else null end)
   order by md5(coalesce(r.seed::text,'admin')||':item:'||i.id::text),i.id),'[]'::jsonb) into v_items
   from public.required_quiz_items i left join public.required_quiz_attempts a on a.item_id=i.id and a.run_id=r.id where i.quiz_id=q.id;
  if p_staff then
   select coalesce(jsonb_agg(jsonb_build_object('participantId',p.id,'nickname',p.nickname,'completed',coalesce(s.done,0),'answered',coalesce(s.answered,0),'score',coalesce(s.score,0)) order by p.nickname,p.id),'[]'::jsonb) into v_results
   from public.participants p left join public.required_quiz_runs rr on rr.participant_id=p.id and rr.quiz_id=q.id
   left join lateral(select count(*) filter(where a.answered_at is not null or a.expires_at<=v_now) done,count(a.answered_at) answered,coalesce(sum(a.points),0) score from public.required_quiz_attempts a where a.run_id=rr.id)s on true
   where p.event_id=p_event and p.status<>'inactive';
  end if;
  v_quizzes:=v_quizzes||jsonb_build_array(jsonb_build_object('id',q.id,'title',q.title,'note',q.note,'themeId',q.theme_id,'state',q.state,'version',q.version,
   'openedAt',q.opened_at,'questionCount',v_count,'completed',v_done,'score',v_score,'canPlay',q.state='open' and v_block is null,'questions',v_items,'results',v_results));
 end loop;
 return jsonb_build_object('serverTime',v_now,'reviewOpen',v_review,'blockReason',v_block,'quizzes',v_quizzes);
end $$;

create function public.manage_required_quiz(p_event uuid,p_action text,p_id uuid,p_version integer,p_payload jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
declare v_id uuid;v_theme uuid;v_count integer;v_available integer;q public.required_quizzes;begin
 if not public.is_event_admin(p_event) then raise exception 'FORBIDDEN';end if;
 perform 1 from public.events where id=p_event and status in ('live','finished') for update;if not found then raise exception 'QUIZ_CLOSED';end if;
 if p_action='create' then
  if exists(select 1 from public.events where id=p_event and quiz_ranking_state='revealed') then raise exception 'QUIZ_BLOCKED_FINAL';end if;
  if jsonb_typeof(p_payload)<>'object' or length(trim(coalesce(p_payload->>'title',''))) not between 3 and 100 or length(coalesce(p_payload->>'note',''))>500 or coalesce(p_payload->>'count','')!~'^[1-9][0-9]{0,8}$' then raise exception 'VALIDATION_ERROR';end if;
  v_theme:=(p_payload->>'themeId')::uuid;v_count:=(p_payload->>'count')::int;
  if not exists(select 1 from public.quiz_themes where id=v_theme and event_id=p_event and seed_code in ('adab','ukhuwah','amanah','digital','kebiasaan')) then raise exception 'THEME_FIXED';end if;
  select count(*) into v_available from public.quiz_questions where event_id=p_event and theme_id=v_theme and published and length(source)>0;
  if v_count>v_available then raise exception 'INSUFFICIENT_QUESTIONS';end if;
  insert into public.required_quizzes(event_id,title,note,theme_id) values(p_event,trim(p_payload->>'title'),coalesce(p_payload->>'note',''),v_theme) returning id into v_id;
  insert into public.required_quiz_items(quiz_id,source_question_id,prompt,options,correct_index,explanation,source)
  select v_id,id,prompt,options,correct_index,explanation,source from public.quiz_questions where event_id=p_event and theme_id=v_theme and published and length(source)>0 order by random() limit v_count;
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

create function public.play_required_quiz(p_event uuid,p_quiz uuid,p_item uuid,p_action text,p_selected integer default null) returns jsonb language plpgsql security definer set search_path='' as $$
declare v_participant uuid;v_block text;v_now timestamptz;r public.required_quiz_runs;q public.required_quizzes;i public.required_quiz_items;a public.required_quiz_attempts;v_order integer[];v_choice integer;begin
 perform 1 from public.events where id=p_event for share;
 select p.id into v_participant from public.participant_bindings b join public.participants p on p.id=b.participant_id where b.event_id=p_event and b.auth_user_id=auth.uid() and p.status<>'inactive' for update of p;
 if v_participant is null then raise exception 'REGISTRATION_REQUIRED';end if;
 select * into q from public.required_quizzes where id=p_quiz and event_id=p_event;
 if not found or q.state='draft' then raise exception 'ASSESSMENT_CLOSED';end if;
 select * into i from public.required_quiz_items where id=p_item and quiz_id=q.id;if not found then raise exception 'QUESTION_UNAVAILABLE';end if;
 insert into public.required_quiz_runs(event_id,quiz_id,participant_id) values(p_event,q.id,v_participant) on conflict do nothing;
 select * into r from public.required_quiz_runs where quiz_id=q.id and participant_id=v_participant;
 select * into a from public.required_quiz_attempts where run_id=r.id and item_id=i.id;
 -- Retry never restarts a deadline or adds points, including after the session closes.
 if (p_action='start' and a.item_id is not null) or (p_action='answer' and a.answered_at is not null) then return public.get_required_quiz_snapshot(p_event,false);end if;
 if q.state<>'open' then raise exception 'ASSESSMENT_CLOSED';end if;
 v_block:=public.quiz_block_reason(p_event);if v_block is not null then raise exception 'QUIZ_BLOCKED_%',upper(v_block);end if;
 v_now:=clock_timestamp();
 if p_action='start' then
  if exists(select 1 from public.quiz_attempts x where x.participant_id=v_participant and x.event_id=p_event and x.expires_at>v_now and not exists(select 1 from public.quiz_answers ans where ans.question_id=x.question_id and ans.participant_id=v_participant))
   or exists(select 1 from public.required_quiz_attempts x join public.required_quiz_runs rr on rr.id=x.run_id where rr.participant_id=v_participant and rr.event_id=p_event and x.expires_at>v_now and x.answered_at is null) then raise exception 'QUIZ_ATTEMPT_ACTIVE';end if;
  select array_agg(n order by md5(r.seed::text||':'||i.id::text||':'||n::text),n) into v_order from generate_series(0,3)n;
  insert into public.required_quiz_attempts(run_id,item_id,started_at,expires_at,option_order) values(r.id,i.id,v_now,v_now+interval '10 seconds',v_order);
 elsif p_action='answer' then
  if a.item_id is null then raise exception 'QUIZ_NOT_STARTED';end if;
  if v_now>=a.expires_at then raise exception 'QUIZ_TIME_UP';end if;
  if p_selected is null or p_selected not between 0 and 3 then raise exception 'VALIDATION_ERROR';end if;
  v_choice:=a.option_order[p_selected+1];
  update public.required_quiz_attempts set selected_index=v_choice,answered_at=v_now,points=case when v_choice=i.correct_index then 10 else 0 end where run_id=r.id and item_id=i.id;
 else raise exception 'VALIDATION_ERROR';end if;
 return public.get_required_quiz_snapshot(p_event,false);
end $$;

-- Serialize both quiz modes on the same participant row to prevent simultaneous timers.
alter function public.start_quiz_question(uuid,uuid) rename to start_quiz_before_required;
create function public.start_quiz_question(p_event uuid,p_question uuid) returns jsonb language plpgsql security definer set search_path='' as $$
declare v_participant uuid;begin
 perform 1 from public.events where id=p_event for share;
 select p.id into v_participant from public.participant_bindings b join public.participants p on p.id=b.participant_id where b.event_id=p_event and b.auth_user_id=auth.uid() and p.status<>'inactive' for update of p;
 if v_participant is null then raise exception 'REGISTRATION_REQUIRED';end if;
 if not exists(select 1 from public.quiz_attempts where participant_id=v_participant and question_id=p_question) and exists(select 1 from public.required_quiz_attempts a join public.required_quiz_runs r on r.id=a.run_id where r.event_id=p_event and r.participant_id=v_participant and a.answered_at is null and a.expires_at>clock_timestamp()) then raise exception 'QUIZ_ATTEMPT_ACTIVE';end if;
 return public.start_quiz_before_required(p_event,p_question);
end $$;
revoke all on function public.get_required_quiz_snapshot(uuid,boolean),public.manage_required_quiz(uuid,text,uuid,integer,jsonb),public.play_required_quiz(uuid,uuid,uuid,text,integer),public.start_quiz_before_required(uuid,uuid),public.start_quiz_question(uuid,uuid) from public,anon,authenticated;
grant execute on function public.get_required_quiz_snapshot(uuid,boolean),public.manage_required_quiz(uuid,text,uuid,integer,jsonb),public.play_required_quiz(uuid,uuid,uuid,text,integer),public.start_quiz_question(uuid,uuid) to authenticated;
