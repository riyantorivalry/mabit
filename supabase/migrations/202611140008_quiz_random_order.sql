-- Random seeds belong to the participant, not the auth session or browser.
create table public.quiz_participant_seeds (
 participant_id uuid primary key,event_id uuid not null,seed uuid not null default gen_random_uuid(),
 foreign key(participant_id,event_id) references public.participants(id,event_id)
);
alter table public.quiz_participant_seeds enable row level security;
revoke all on public.quiz_participant_seeds from anon,authenticated;
grant all on public.quiz_participant_seeds to service_role;
insert into public.quiz_participant_seeds(participant_id,event_id) select id,event_id from public.participants;
create function public.seed_participant_quiz_order() returns trigger language plpgsql security definer set search_path='' as $$
begin
 insert into public.quiz_participant_seeds(participant_id,event_id) values(new.id,new.event_id);
 return new;
end $$;
revoke all on function public.seed_participant_quiz_order() from public,anon,authenticated;
create trigger participant_quiz_order after insert on public.participants for each row execute function public.seed_participant_quiz_order();

-- Backfill identity order: never relabel an existing live attempt or historical answer.
alter table public.quiz_attempts add column option_order integer[] not null default array[0,1,2,3],
 add constraint quiz_option_permutation check(array_ndims(option_order)=1 and array_lower(option_order,1)=1
  and cardinality(option_order)=4 and option_order @> array[0,1,2,3]);
create function public.shuffle_quiz_attempt_options() returns trigger language plpgsql security definer set search_path='' as $$
declare v_seed uuid;
begin
 select seed into v_seed from public.quiz_participant_seeds where participant_id=new.participant_id and event_id=new.event_id;
 if v_seed is null then raise exception 'QUIZ_LAYOUT_UNAVAILABLE';end if;
 select array_agg(i order by md5(v_seed::text||':option:'||new.question_id::text||':'||i::text),i)
  into new.option_order from generate_series(0,3) i;
 return new;
end $$;
revoke all on function public.shuffle_quiz_attempt_options() from public,anon,authenticated;
create trigger quiz_attempt_option_order before insert on public.quiz_attempts for each row execute function public.shuffle_quiz_attempt_options();

create or replace function public.get_quiz_snapshot(p_event uuid,p_staff boolean default false) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare v_participant uuid;v_seed uuid;e public.events;v_now timestamptz:=clock_timestamp();v_block text;
begin
 select * into e from public.events where id=p_event;
 if not found then raise exception 'FORBIDDEN';end if;
 if p_staff then
  if not public.is_event_admin(p_event) then raise exception 'FORBIDDEN';end if;
 else
  select p.id into v_participant from public.participant_bindings b join public.participants p on p.id=b.participant_id
   where b.auth_user_id=auth.uid() and b.event_id=p_event and p.status<>'inactive';
  if v_participant is null or e.status in ('draft','archived') then raise exception 'REGISTRATION_REQUIRED';end if;
  select seed into v_seed from public.quiz_participant_seeds where participant_id=v_participant and event_id=p_event;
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
   'prompt',case when p_staff or a.question_id is not null or x.question_id is not null then q.prompt else '' end,
   'options',case when p_staff or a.question_id is not null or x.question_id is not null
    then (select jsonb_agg(q.options[o.canonical+1] order by o.position) from unnest(layout.permutation) with ordinality o(canonical,position)) else '[]'::jsonb end,
   'published',q.published,'version',q.version,
   'hasAnswers',case when p_staff then exists(select 1 from public.quiz_answers aa where aa.question_id=q.id)
     or exists(select 1 from public.quiz_attempts xx where xx.question_id=q.id) else null end,
   'correctIndex',case when p_staff or a.question_id is not null or x.expires_at<=v_now then array_position(layout.permutation,q.correct_index)-1 else null end,
   'explanation',case when p_staff or a.question_id is not null or x.expires_at<=v_now then q.explanation else null end,
   'source',case when p_staff or a.question_id is not null or x.expires_at<=v_now then q.source else null end,
   'attempt',case when x.question_id is not null then jsonb_build_object('startedAt',x.started_at,'expiresAt',x.expires_at,'expired',x.expires_at<=v_now) else null end,
   'answer',case when a.question_id is not null then jsonb_build_object('selectedIndex',array_position(layout.permutation,a.selected_index)-1,
     'correct',a.is_correct,'points',a.points) else null end)
   order by case when p_staff then q.id::text else md5(v_seed::text||':question:'||q.id::text) end,q.id)
   from public.quiz_questions q join public.quiz_themes t on t.id=q.theme_id
   left join public.quiz_answers a on a.question_id=q.id and a.participant_id=v_participant
   left join public.quiz_attempts x on x.question_id=q.id and x.participant_id=v_participant
   cross join lateral (select case when p_staff then array[0,1,2,3] else coalesce(x.option_order,array[0,1,2,3]) end as permutation) layout
   where q.event_id=p_event and (p_staff or (t.published and q.published))),'[]'::jsonb));
end $$;

-- RPC indices refer to the participant's A/B/C/D. Stored answers remain canonical,
-- preserving the old score ledger, retries and review history without exposing a mapping.
alter function public.answer_quiz(uuid,uuid,integer) rename to answer_quiz_canonical;
revoke all on function public.answer_quiz_canonical(uuid,uuid,integer) from public,anon,authenticated;
create function public.answer_quiz(p_event uuid,p_question uuid,p_selected integer) returns jsonb
language plpgsql security definer set search_path='' as $$
declare v_participant uuid;v_order integer[];
begin
 perform 1 from public.events where id=p_event for share;
 select p.id into v_participant from public.participant_bindings b join public.participants p on p.id=b.participant_id
  where b.auth_user_id=auth.uid() and b.event_id=p_event and p.status<>'inactive' for update of p;
 if v_participant is null then raise exception 'REGISTRATION_REQUIRED';end if;
 if p_selected is null or p_selected not between 0 and 3 then raise exception 'VALIDATION_ERROR';end if;
 select option_order into v_order from public.quiz_attempts where participant_id=v_participant and event_id=p_event and question_id=p_question;
 return public.answer_quiz_canonical(p_event,p_question,(coalesce(v_order,array[0,1,2,3]))[p_selected+1]);
end $$;
revoke all on function public.answer_quiz(uuid,uuid,integer) from public,anon;
grant execute on function public.answer_quiz(uuid,uuid,integer) to authenticated;
