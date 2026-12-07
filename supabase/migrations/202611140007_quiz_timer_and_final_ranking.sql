alter table public.events add column quiz_ranking_state text not null default 'live' check(quiz_ranking_state in ('live','hidden','revealed')),
 add column quiz_ranking_version integer not null default 0;
create table public.quiz_attempts (
 participant_id uuid not null,event_id uuid not null,question_id uuid not null,
 started_at timestamptz not null,expires_at timestamptz not null,
 primary key(participant_id,question_id),
 foreign key(participant_id,event_id) references public.participants(id,event_id),
 foreign key(question_id,event_id) references public.quiz_questions(id,event_id),
 check(expires_at=started_at+interval '10 seconds')
);
alter table public.quiz_attempts enable row level security;
revoke all on public.quiz_attempts from anon,authenticated;
grant all on public.quiz_attempts to service_role;
create index quiz_attempts_event on public.quiz_attempts(event_id,participant_id,expires_at);
create table public.quiz_final_rankings(event_id uuid primary key references public.events,rankings jsonb not null,published_at timestamptz not null default clock_timestamp());
alter table public.quiz_final_rankings enable row level security;
revoke all on public.quiz_final_rankings from anon,authenticated;
grant all on public.quiz_final_rankings to service_role;

create function public.quiz_block_reason(p_event uuid) returns text
language sql stable security definer set search_path='' as $$
 select case when e.status<>'live' then 'closed'
  when e.quiz_ranking_state='revealed' then 'final'
  when e.game_mode='quiet' then 'quiet'
  when e.game_started_at is not null and exists(select 1 from public.mission_assignments a where a.event_id=e.id and a.state<>'completed') then 'missions'
  else null end from public.events e where e.id=p_event
$$;
revoke all on function public.quiz_block_reason(uuid) from public,anon,authenticated;

create or replace function public.get_quiz_snapshot(p_event uuid,p_staff boolean default false) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare v_participant uuid;e public.events;v_now timestamptz:=clock_timestamp();v_block text;
begin
 select * into e from public.events where id=p_event;
 if not found then raise exception 'FORBIDDEN';end if;
 if p_staff then
  if not public.is_event_admin(p_event) then raise exception 'FORBIDDEN';end if;
 else
  select p.id into v_participant from public.participant_bindings b join public.participants p on p.id=b.participant_id
   where b.auth_user_id=auth.uid() and b.event_id=p_event and p.status<>'inactive';
  if v_participant is null or e.status in ('draft','archived') then raise exception 'REGISTRATION_REQUIRED';end if;
 end if;
 v_block:=public.quiz_block_reason(p_event);
 return jsonb_build_object('canPlay',v_block is null,'blockReason',v_block,'serverTime',v_now,
  'rankingState',e.quiz_ranking_state,'rankingVersion',e.quiz_ranking_version,
  'score',(select coalesce(sum(points),0) from public.quiz_answers where participant_id=v_participant and event_id=p_event),
  'themes',coalesce((select jsonb_agg(jsonb_build_object('id',t.id,'title',t.title,'description',t.description,
   'published',t.published,'version',t.version) order by t.title) from public.quiz_themes t
   where t.event_id=p_event and (p_staff or t.published)),'[]'::jsonb),
  'questions',coalesce((select jsonb_agg(jsonb_build_object(
   'id',q.id,'themeId',q.theme_id,
   -- Before the server starts a question, even its text/options are withheld.
   'prompt',case when p_staff or a.question_id is not null or x.question_id is not null then q.prompt else '' end,
   'options',case when p_staff or a.question_id is not null or x.question_id is not null then to_jsonb(q.options) else '[]'::jsonb end,
   'published',q.published,'version',q.version,
   'hasAnswers',case when p_staff then exists(select 1 from public.quiz_answers aa where aa.question_id=q.id)
     or exists(select 1 from public.quiz_attempts xx where xx.question_id=q.id) else null end,
   'correctIndex',case when p_staff or a.question_id is not null or x.expires_at<=v_now then q.correct_index else null end,
   'explanation',case when p_staff or a.question_id is not null or x.expires_at<=v_now then q.explanation else null end,
   'source',case when p_staff or a.question_id is not null or x.expires_at<=v_now then q.source else null end,
   'attempt',case when x.question_id is not null then jsonb_build_object('startedAt',x.started_at,'expiresAt',x.expires_at,'expired',x.expires_at<=v_now) else null end,
   'answer',case when a.question_id is not null then jsonb_build_object('selectedIndex',a.selected_index,'correct',a.is_correct,'points',a.points) else null end) order by q.id)
   from public.quiz_questions q join public.quiz_themes t on t.id=q.theme_id
   left join public.quiz_answers a on a.question_id=q.id and a.participant_id=v_participant
   left join public.quiz_attempts x on x.question_id=q.id and x.participant_id=v_participant
   where q.event_id=p_event and (p_staff or (t.published and q.published))),'[]'::jsonb));
end $$;

create function public.start_quiz_question(p_event uuid,p_question uuid) returns jsonb
language plpgsql security definer set search_path='' as $$
declare v_participant uuid;q public.quiz_questions;v_now timestamptz;v_block text;
begin
 perform 1 from public.events where id=p_event for share;
 select p.id into v_participant from public.participant_bindings b join public.participants p on p.id=b.participant_id
  where b.auth_user_id=auth.uid() and b.event_id=p_event and p.status<>'inactive' for update of p;
 if v_participant is null then raise exception 'REGISTRATION_REQUIRED';end if;
 v_block:=public.quiz_block_reason(p_event);
 if v_block is not null then raise exception 'QUIZ_BLOCKED_%',upper(v_block);end if;
 select * into q from public.quiz_questions where id=p_question and event_id=p_event for update;
 if not found or not q.published or not exists(select 1 from public.quiz_themes where id=q.theme_id and published) then raise exception 'QUESTION_UNAVAILABLE';end if;
 if exists(select 1 from public.quiz_answers where participant_id=v_participant and question_id=p_question)
  or exists(select 1 from public.quiz_attempts where participant_id=v_participant and question_id=p_question) then
  return public.get_quiz_snapshot(p_event,false); -- Never restart, even after expiry or on another tab/device.
 end if;
 v_now:=clock_timestamp();
 if exists(select 1 from public.quiz_attempts x where x.participant_id=v_participant and x.expires_at>v_now
   and not exists(select 1 from public.quiz_answers a where a.participant_id=v_participant and a.question_id=x.question_id)) then raise exception 'QUIZ_ATTEMPT_ACTIVE';end if;
 insert into public.quiz_attempts values(v_participant,p_event,p_question,v_now,v_now+interval '10 seconds');
 return public.get_quiz_snapshot(p_event,false);
end $$;

create or replace function public.answer_quiz(p_event uuid,p_question uuid,p_selected integer) returns jsonb
language plpgsql security definer set search_path='' as $$
declare v_participant uuid;q public.quiz_questions;a public.quiz_answers;x public.quiz_attempts;v_status text;v_block text;
begin
 select status into v_status from public.events where id=p_event for share;
 select p.id into v_participant from public.participant_bindings b join public.participants p on p.id=b.participant_id
  where b.auth_user_id=auth.uid() and b.event_id=p_event and p.status<>'inactive' for update of p;
 if v_participant is null then raise exception 'REGISTRATION_REQUIRED';end if;
 if p_selected is null or p_selected not between 0 and 3 then raise exception 'VALIDATION_ERROR';end if;
 select * into q from public.quiz_questions where id=p_question and event_id=p_event for update;
 if not found then raise exception 'QUESTION_UNAVAILABLE';end if;
 if v_status in ('draft','archived') then raise exception 'QUIZ_CLOSED';end if;
 select * into a from public.quiz_answers where participant_id=v_participant and question_id=p_question;
 if found then
  if a.selected_index<>p_selected then raise exception 'ALREADY_ANSWERED';end if;
  return jsonb_build_object('saved',true);
 end if;
 v_block:=public.quiz_block_reason(p_event);
 if v_block is not null then raise exception 'QUIZ_BLOCKED_%',upper(v_block);end if;
 if not q.published or not exists(select 1 from public.quiz_themes where id=q.theme_id and published) then raise exception 'QUESTION_UNAVAILABLE';end if;
 select * into x from public.quiz_attempts where participant_id=v_participant and question_id=p_question;
 if not found then raise exception 'QUIZ_START_REQUIRED';end if;
 if clock_timestamp()>=x.expires_at then raise exception 'QUIZ_TIME_UP';end if;
 insert into public.quiz_answers(participant_id,event_id,question_id,selected_index,is_correct,points)
 values(v_participant,p_event,p_question,p_selected,p_selected=q.correct_index,case when p_selected=q.correct_index then 10 else 0 end);
 return jsonb_build_object('saved',true);
end $$;

-- Extend the existing editor without allowing an admin to change a running question's key.
alter function public.manage_quiz(uuid,text,uuid,integer,jsonb) rename to manage_quiz_before_timer;
revoke all on function public.manage_quiz_before_timer(uuid,text,uuid,integer,jsonb) from public,anon,authenticated;
create function public.manage_quiz(p_event uuid,p_action text,p_id uuid,p_version integer,p_payload jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare q public.quiz_questions;
begin
 if not public.is_event_admin(p_event) then raise exception 'FORBIDDEN';end if;
 perform 1 from public.events where id=p_event for update;
 if p_action='question' and p_id is not null and exists(select 1 from public.quiz_attempts where question_id=p_id and event_id=p_event) then
  select * into q from public.quiz_questions where id=p_id and event_id=p_event;
  if q.theme_id is distinct from (p_payload->>'themeId')::uuid or q.prompt is distinct from trim(p_payload->>'prompt')
   or to_jsonb(q.options) is distinct from (select jsonb_agg(trim(value) order by ord) from jsonb_array_elements_text(p_payload->'options') with ordinality x(value,ord))
   or q.correct_index::text is distinct from p_payload->>'correctIndex' or q.explanation is distinct from trim(p_payload->>'explanation')
   or q.source is distinct from trim(p_payload->>'source') then raise exception 'QUESTION_FROZEN';end if;
 end if;
 return public.manage_quiz_before_timer(p_event,p_action,p_id,p_version,p_payload);
end $$;

create function public.set_quiz_ranking(p_event uuid,p_action text,p_version integer) returns void
language plpgsql security definer set search_path='' as $$
declare e public.events;
begin
 if not public.is_event_admin(p_event) then raise exception 'FORBIDDEN';end if;
 select * into e from public.events where id=p_event for update;
 if p_version is distinct from e.quiz_ranking_version then raise exception 'VERSION_CONFLICT';end if;
 if e.status not in ('live','finished') then raise exception 'QUIZ_CLOSED';end if;
 if p_action not in ('hide','reveal') or p_action is null then raise exception 'VALIDATION_ERROR';end if;
 if e.quiz_ranking_state='revealed' then raise exception 'QUIZ_FINAL';end if;
 if p_action='reveal' then
  if e.game_mode='quiet' then raise exception 'QUIZ_BLOCKED_QUIET';end if;
  insert into public.quiz_final_rankings(event_id,rankings) values(p_event,public.quiz_leaderboard_before_final(p_event));
 end if;
 update public.events set quiz_ranking_state=case when p_action='hide' then 'hidden' else 'revealed' end,
  quiz_ranking_version=quiz_ranking_version+1 where id=p_event;
 insert into public.audit_logs(event_id,actor_id,action,target_id) values(p_event,auth.uid(),'quiz_ranking_'||p_action,p_event);
end $$;

create function public.hide_quiz_ranking_for_finale() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if new.puzzle_started_at is not null or new.capsule_unlocked_at is not null then
  update public.events set quiz_ranking_state='hidden',quiz_ranking_version=quiz_ranking_version+1 where id=new.event_id and quiz_ranking_state='live';
 end if;
 return new;
end $$;
revoke all on function public.hide_quiz_ranking_for_finale() from public,anon,authenticated;
create trigger finale_hides_quiz_ranking after insert or update of puzzle_started_at,capsule_unlocked_at on public.event_finales
 for each row execute function public.hide_quiz_ranking_for_finale();
update public.events e set quiz_ranking_state='hidden',quiz_ranking_version=quiz_ranking_version+1
 where exists(select 1 from public.event_finales f where f.event_id=e.id and (f.puzzle_started_at is not null or f.capsule_unlocked_at is not null));

alter function public.get_quiz_leaderboard(uuid) rename to quiz_leaderboard_before_final;
revoke all on function public.quiz_leaderboard_before_final(uuid) from public,anon,authenticated;
create function public.get_quiz_leaderboard(p_event uuid) returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
 if not exists(select 1 from public.event_staff where event_id=p_event and auth_user_id=auth.uid() and active and role in ('admin','display')) then raise exception 'FORBIDDEN';end if;
 if exists(select 1 from public.events where id=p_event and game_mode='quiet') then return '[]'::jsonb;end if;
 if exists(select 1 from public.events where id=p_event and quiz_ranking_state='hidden') then return '[]'::jsonb;end if;
 if exists(select 1 from public.events where id=p_event and quiz_ranking_state='revealed') then
  return coalesce((select rankings from public.quiz_final_rankings where event_id=p_event),'[]'::jsonb);
 end if;
 return public.quiz_leaderboard_before_final(p_event);
end $$;
alter function public.get_display_snapshot(uuid) rename to display_snapshot_before_quiz_final;
revoke all on function public.display_snapshot_before_quiz_final(uuid) from public,anon,authenticated;
create function public.get_display_snapshot(p_event uuid) returns jsonb language plpgsql stable security definer set search_path='' as $$
declare v_result jsonb;
begin
 v_result:=public.display_snapshot_before_quiz_final(p_event);
 return v_result||jsonb_build_object('quizRankingState',(select quiz_ranking_state from public.events where id=p_event));
end $$;

revoke all on function public.start_quiz_question(uuid,uuid),public.manage_quiz(uuid,text,uuid,integer,jsonb),public.set_quiz_ranking(uuid,text,integer),public.get_quiz_leaderboard(uuid),public.get_display_snapshot(uuid) from public,anon;
grant execute on function public.start_quiz_question(uuid,uuid),public.manage_quiz(uuid,text,uuid,integer,jsonb),public.set_quiz_ranking(uuid,text,integer),public.get_quiz_leaderboard(uuid),public.get_display_snapshot(uuid) to authenticated;
