-- Participant activities unlock only after check-in for this event.
-- Keep all existing staff authorization, timing, scoring and ownership checks.
create function public.require_participant_check_in(p_event uuid) returns void
language plpgsql security definer set search_path='' as $$begin
 if not exists(select 1 from public.participant_bindings b join public.participants p on p.id=b.participant_id and p.event_id=b.event_id
  where b.event_id=p_event and b.auth_user_id=auth.uid() and p.status='checked_in') then
  raise exception 'CHECK_IN_REQUIRED';
 end if;
end $$;
revoke all on function public.require_participant_check_in(uuid) from public,anon,authenticated;

alter function public.get_quiz_snapshot(uuid,boolean) rename to get_quiz_snapshot_before_check_in;
create function public.get_quiz_snapshot(p_event uuid,p_staff boolean default false) returns jsonb
language plpgsql security definer set search_path='' as $$begin
 if not coalesce(p_staff,false) then perform public.require_participant_check_in(p_event);end if;
 return public.get_quiz_snapshot_before_check_in(p_event,p_staff);
end $$;
revoke all on function public.get_quiz_snapshot_before_check_in(uuid,boolean),public.get_quiz_snapshot(uuid,boolean) from public,anon,authenticated;
grant execute on function public.get_quiz_snapshot(uuid,boolean) to authenticated;

alter function public.start_quiz_question(uuid,uuid) rename to start_quiz_question_before_check_in;
create function public.start_quiz_question(p_event uuid,p_question uuid) returns jsonb
language plpgsql security definer set search_path='' as $$begin
 perform public.require_participant_check_in(p_event);
 return public.start_quiz_question_before_check_in(p_event,p_question);
end $$;
revoke all on function public.start_quiz_question_before_check_in(uuid,uuid),public.start_quiz_question(uuid,uuid) from public,anon,authenticated;
grant execute on function public.start_quiz_question(uuid,uuid) to authenticated;

alter function public.answer_quiz(uuid,uuid,integer) rename to answer_quiz_before_check_in;
create function public.answer_quiz(p_event uuid,p_question uuid,p_selected integer) returns jsonb
language plpgsql security definer set search_path='' as $$begin
 perform public.require_participant_check_in(p_event);
 return public.answer_quiz_before_check_in(p_event,p_question,p_selected);
end $$;
revoke all on function public.answer_quiz_before_check_in(uuid,uuid,integer),public.answer_quiz(uuid,uuid,integer) from public,anon,authenticated;
grant execute on function public.answer_quiz(uuid,uuid,integer) to authenticated;

alter function public.get_required_quiz_snapshot(uuid,boolean) rename to get_required_quiz_snapshot_before_check_in;
create function public.get_required_quiz_snapshot(p_event uuid,p_staff boolean default false) returns jsonb
language plpgsql security definer set search_path='' as $$begin
 if not coalesce(p_staff,false) then perform public.require_participant_check_in(p_event);end if;
 return public.get_required_quiz_snapshot_before_check_in(p_event,p_staff);
end $$;
revoke all on function public.get_required_quiz_snapshot_before_check_in(uuid,boolean),public.get_required_quiz_snapshot(uuid,boolean) from public,anon,authenticated;
grant execute on function public.get_required_quiz_snapshot(uuid,boolean) to authenticated;

alter function public.play_required_quiz(uuid,uuid,uuid,text,integer) rename to play_required_quiz_before_check_in;
create function public.play_required_quiz(p_event uuid,p_quiz uuid,p_item uuid,p_action text,p_selected integer default null) returns jsonb
language plpgsql security definer set search_path='' as $$begin
 perform public.require_participant_check_in(p_event);
 return public.play_required_quiz_before_check_in(p_event,p_quiz,p_item,p_action,p_selected);
end $$;
revoke all on function public.play_required_quiz_before_check_in(uuid,uuid,uuid,text,integer),public.play_required_quiz(uuid,uuid,uuid,text,integer) from public,anon,authenticated;
grant execute on function public.play_required_quiz(uuid,uuid,uuid,text,integer) to authenticated;

alter function public.get_friend_snapshot(uuid,boolean) rename to get_friend_snapshot_before_check_in;
create function public.get_friend_snapshot(p_event uuid,p_staff boolean default false) returns jsonb
language plpgsql security definer set search_path='' as $$begin
 if not coalesce(p_staff,false) then perform public.require_participant_check_in(p_event);end if;
 return public.get_friend_snapshot_before_check_in(p_event,p_staff);
end $$;
revoke all on function public.get_friend_snapshot_before_check_in(uuid,boolean),public.get_friend_snapshot(uuid,boolean) from public,anon,authenticated;
grant execute on function public.get_friend_snapshot(uuid,boolean) to authenticated;

alter function public.add_acquaintance(uuid,jsonb) rename to add_acquaintance_before_check_in;
create function public.add_acquaintance(p_event uuid,p_payload jsonb) returns void
language plpgsql security definer set search_path='' as $$begin
 perform public.require_participant_check_in(p_event);
 perform public.add_acquaintance_before_check_in(p_event,p_payload);
end $$;
revoke all on function public.add_acquaintance_before_check_in(uuid,jsonb),public.add_acquaintance(uuid,jsonb) from public,anon,authenticated;
grant execute on function public.add_acquaintance(uuid,jsonb) to authenticated;

alter function public.get_memory_snapshot(uuid,boolean) rename to get_memory_snapshot_before_check_in;
create function public.get_memory_snapshot(p_event uuid,p_staff boolean default false) returns jsonb
language plpgsql security definer set search_path='' as $$begin
 if not coalesce(p_staff,false) then perform public.require_participant_check_in(p_event);end if;
 return public.get_memory_snapshot_before_check_in(p_event,p_staff);
end $$;
revoke all on function public.get_memory_snapshot_before_check_in(uuid,boolean),public.get_memory_snapshot(uuid,boolean) from public,anon,authenticated;
grant execute on function public.get_memory_snapshot(uuid,boolean) to authenticated;

alter function public.manage_memory(uuid,text,jsonb) rename to manage_memory_before_check_in;
create function public.manage_memory(p_event uuid,p_action text,p_payload jsonb) returns void
language plpgsql security definer set search_path='' as $$begin
 if not public.is_event_admin(p_event) then perform public.require_participant_check_in(p_event);end if;
 perform public.manage_memory_before_check_in(p_event,p_action,p_payload);
end $$;
revoke all on function public.manage_memory_before_check_in(uuid,text,jsonb),public.manage_memory(uuid,text,jsonb) from public,anon,authenticated;
grant execute on function public.manage_memory(uuid,text,jsonb) to authenticated;


