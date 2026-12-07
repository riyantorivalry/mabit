-- Only the global final announcement opens feedback. Finishing one question,
-- finishing a theme, expiry, mission breaks and hidden rankings do not open it.
create or replace function public.get_quiz_snapshot(p_event uuid,p_staff boolean default false) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare v_participant uuid;v_seed uuid;e public.events;v_now timestamptz:=clock_timestamp();v_block text;v_review boolean;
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
 v_review:=p_staff or e.quiz_ranking_state='revealed';
 return jsonb_build_object('canPlay',v_block is null,'blockReason',v_block,'serverTime',v_now,
  'reviewOpen',e.quiz_ranking_state='revealed','rankingState',e.quiz_ranking_state,'rankingVersion',e.quiz_ranking_version,
  -- Personal total stays visible; per-question feedback remains private until the finale.
  'score',(select coalesce(sum(points),0) from public.quiz_answers where participant_id=v_participant and event_id=p_event),
  'themes',coalesce((select jsonb_agg(jsonb_build_object('id',t.id,'title',t.title,'description',t.description,
   'published',t.published,'version',t.version) order by t.title) from public.quiz_themes t
   where t.event_id=p_event and (p_staff or t.published)),'[]'::jsonb),
  'questions',coalesce((select jsonb_agg(jsonb_build_object(
   'id',q.id,'themeId',q.theme_id,
   'prompt',case when v_review or a.question_id is not null or x.question_id is not null then q.prompt else '' end,
   'options',case when v_review or a.question_id is not null or x.question_id is not null
    then (select jsonb_agg(q.options[o.canonical+1] order by o.position) from unnest(layout.permutation) with ordinality o(canonical,position)) else '[]'::jsonb end,
   'published',q.published,'version',q.version,
   'hasAnswers',case when p_staff then exists(select 1 from public.quiz_answers aa where aa.question_id=q.id)
     or exists(select 1 from public.quiz_attempts xx where xx.question_id=q.id) else null end,
   'correctIndex',case when v_review then array_position(layout.permutation,q.correct_index)-1 else null end,
   'explanation',case when v_review then q.explanation else null end,
   'source',case when v_review then q.source else null end,
   'attempt',case when x.question_id is not null then jsonb_build_object('startedAt',x.started_at,'expiresAt',x.expires_at,'expired',x.expires_at<=v_now) else null end,
   'answer',case when a.question_id is not null then jsonb_build_object('selectedIndex',array_position(layout.permutation,a.selected_index)-1,
     'correct',case when v_review then a.is_correct else null end,'points',case when v_review then a.points else null end) else null end)
   order by case when p_staff then q.id::text else md5(v_seed::text||':question:'||q.id::text) end,q.id)
   from public.quiz_questions q join public.quiz_themes t on t.id=q.theme_id
   left join public.quiz_answers a on a.question_id=q.id and a.participant_id=v_participant
   left join public.quiz_attempts x on x.question_id=q.id and x.participant_id=v_participant
   cross join lateral (select case when p_staff then array[0,1,2,3] else coalesce(x.option_order,array[0,1,2,3]) end as permutation) layout
   where q.event_id=p_event and (p_staff or (t.published and q.published))),'[]'::jsonb));
end $$;
