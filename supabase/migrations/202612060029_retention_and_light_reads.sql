create table public.retention_runs(event_id uuid primary key references public.events,completed_at timestamptz not null default now(),removed jsonb not null);
alter table public.retention_runs enable row level security;
revoke all on public.retention_runs from anon,authenticated;
grant all on public.retention_runs to service_role;
create function public.purge_expired_event(p_event uuid) returns jsonb language plpgsql security definer set search_path='' as $$
declare e public.events;t text;criteria text;n integer;counts jsonb:='{}';actors uuid[];begin
 select * into e from public.events where id=p_event for update;
 if not found or e.ends_at is null or e.ends_at>clock_timestamp()-interval '90 days' or e.status not in ('finished','archived') then raise exception 'RETENTION_NOT_DUE';end if;
 if exists(select 1 from public.retention_runs where event_id=p_event) then return jsonb_build_object('alreadyPurged',true);end if;
 select array_agg(auth_user_id) into actors from public.participant_bindings where event_id=p_event;
 -- Release only this expired event's roster lock before deleting its graph.
 update public.events set game_started_at=null where id=p_event;
 delete from public.push_deliveries where job_id in(select id from public.push_jobs where event_id=p_event) or subscription_id in(select id from public.push_subscriptions where event_id=p_event);
 delete from public.required_quiz_attempts where run_id in(select id from public.required_quiz_runs where event_id=p_event);
 delete from public.required_quiz_items where quiz_id in(select id from public.required_quizzes where event_id=p_event);
 delete from public.participant_tokens where participant_id in(select id from public.participants where event_id=p_event);
 delete from public.registration_requests where participant_id in(select id from public.participants where event_id=p_event);
 foreach t in array array['push_jobs','push_subscriptions','push_rank_members','required_quiz_runs','required_quizzes','quiz_final_rankings','quiz_participant_seeds','quiz_attempts','quiz_answers','quiz_questions','quiz_themes','acquaintances','friend_codes','friend_final_rankings','memory_photos','memory_ranks','memory_settings','capsule_awards','survey_responses','score_transactions','mission_completions','mission_reviews','mission_submissions','care_tasks','mission_assignments','team_operators','mission_reviewers','team_members','game_sessions','missions','finale_fragments','teams','registration_phone_claims','participant_bindings','participant_private','participants','event_finales','finale_requests','game_requests','audit_logs','event_staff'] loop
  execute format('delete from public.%I where event_id=$1',t) using p_event;
  get diagnostics n=row_count;counts:=counts||jsonb_build_object(t,n);
 end loop;
 -- Never delete a shared identity that still participates or staffs another event.
 delete from auth.users u where u.id=any(actors) and u.is_anonymous and not exists(select 1 from public.participant_bindings b where b.auth_user_id=u.id) and not exists(select 1 from public.event_staff s where s.auth_user_id=u.id);
 update public.events set status='archived',registration_open=false,created_by=null,description='Data acara telah dihapus sesuai masa retensi.',location='' where id=p_event;
 insert into public.retention_runs(event_id,removed) values(p_event,counts);
 return counts;
end $$;
create function public.purge_due_events() returns integer language plpgsql security definer set search_path='' as $$declare e record;n integer:=0;begin
 for e in select id from public.events where status in ('finished','archived') and ends_at<=clock_timestamp()-interval '90 days' and not exists(select 1 from public.retention_runs r where r.event_id=events.id) loop
  perform public.purge_expired_event(e.id);n:=n+1;
 end loop;return n;
end $$;
revoke all on function public.purge_expired_event(uuid),public.purge_due_events() from public,anon,authenticated;
grant execute on function public.purge_expired_event(uuid),public.purge_due_events() to service_role;

create function public.get_my_portrait(p_event uuid) returns jsonb language plpgsql stable security definer set search_path='' as $$declare p uuid;begin
 select b.participant_id into p from public.participant_bindings b join public.participants x on x.id=b.participant_id where b.event_id=p_event and b.auth_user_id=auth.uid() and (x.status='checked_in' or x.checked_in_at is not null);
 if p is null then raise exception 'CHECK_IN_REQUIRED';end if;
 if exists(select 1 from public.event_finales where event_id=p_event and capsule_expires_at<statement_timestamp()) then raise exception 'CAPSULE_EXPIRED';end if;
 return (select jsonb_build_object('image',image) from public.memory_photos where participant_id=p and event_id=p_event and kind='portrait');
end $$;
revoke all on function public.get_my_portrait(uuid) from public,anon;
grant execute on function public.get_my_portrait(uuid) to authenticated;
