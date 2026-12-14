create function public.delete_event(p_event uuid, p_confirm_slug text)
returns void language plpgsql security definer set search_path = '' as $$
declare
  event_slug text;
  event_table text;
begin
  if not public.is_event_admin(p_event) then
    raise exception 'FORBIDDEN';
  end if;

  select slug into event_slug from public.events where id = p_event for update;
  if not found then
    raise exception 'FORBIDDEN';
  end if;
  perform 1 from public.event_staff
    where event_id = p_event and auth_user_id = auth.uid() and active and role = 'admin'
    for update;
  if not found then raise exception 'FORBIDDEN'; end if;
  if p_confirm_slug is distinct from event_slug then
    raise exception 'CONFIRMATION_MISMATCH';
  end if;

  -- Release the roster guard inside the same transaction as the deletion.
  update public.events set game_started_at = null where id = p_event;

  delete from public.push_deliveries
    where job_id in (select id from public.push_jobs where event_id = p_event)
       or subscription_id in (select id from public.push_subscriptions where event_id = p_event);
  delete from public.required_quiz_attempts
    where run_id in (select id from public.required_quiz_runs where event_id = p_event);
  delete from public.required_quiz_items
    where quiz_id in (select id from public.required_quizzes where event_id = p_event);
  delete from public.participant_tokens
    where participant_id in (select id from public.participants where event_id = p_event);
  delete from public.registration_requests
    where participant_id in (select id from public.participants where event_id = p_event);

  -- Remove dependent rows before their foreign key targets.
  foreach event_table in array array[
    'push_jobs', 'push_subscriptions', 'push_rank_members',
    'required_quiz_runs', 'required_quizzes', 'quiz_final_rankings',
    'quiz_participant_seeds', 'quiz_attempts', 'quiz_answers', 'quiz_questions', 'quiz_themes',
    'acquaintances', 'friend_codes', 'friend_final_rankings',
    'memory_photos', 'memory_ranks', 'memory_settings', 'capsule_awards', 'survey_responses',
    'score_transactions', 'mission_completions', 'mission_reviews', 'mission_submissions',
    'care_tasks', 'mission_assignments', 'team_operators', 'mission_reviewers', 'team_members',
    'game_sessions', 'missions', 'finale_fragments', 'teams', 'registration_phone_claims',
    'participant_bindings', 'participant_private', 'participants', 'event_finales',
    'finale_requests', 'game_requests', 'audit_logs', 'event_staff', 'retention_runs'
  ] loop
    execute format('delete from public.%I where event_id = $1', event_table) using p_event;
  end loop;

  -- The agenda uses ON DELETE CASCADE. Auth accounts are shared across events.
  delete from public.events where id = p_event;
end;
$$;

revoke all on function public.delete_event(uuid, text) from public, anon;
grant execute on function public.delete_event(uuid, text) to authenticated;
