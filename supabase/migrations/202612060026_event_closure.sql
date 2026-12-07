-- Read status from server time; persist automatic closure even without the clock worker.
create function public.get_public_event(p_slug text) returns jsonb language plpgsql security definer set search_path='' as $$begin
 perform public.finish_due_events();
 return (select jsonb_build_object('id',id,'slug',slug,'title',title,'description',description,'location',location,
 'starts_at',starts_at,'ends_at',ends_at,'capacity',capacity,'status',status,'registration_open',registration_open and status='live',
 'server_time',clock_timestamp()) from public.events where slug=p_slug);
end $$;
revoke all on function public.get_public_event(text) from public;
grant execute on function public.get_public_event(text) to anon,authenticated;

create function public.require_live_event(p_event uuid) returns void language plpgsql security definer set search_path='' as $$begin
 perform 1 from public.events where id=p_event and status='live' and (ends_at is null or ends_at>clock_timestamp()) for share;
 if not found then raise exception 'EVENT_CLOSED';end if;
end $$;
revoke all on function public.require_live_event(uuid) from public,anon,authenticated;

alter function public.start_quiz_question(uuid,uuid) rename to start_quiz_question_before_event_closed;
create function public.start_quiz_question(p_event uuid,p_question uuid) returns jsonb language plpgsql security definer set search_path='' as $$begin
 perform public.require_live_event(p_event);
 return public.start_quiz_question_before_event_closed(p_event,p_question);
end $$;
revoke all on function public.start_quiz_question_before_event_closed(uuid,uuid),public.start_quiz_question(uuid,uuid) from public,anon,authenticated;
grant execute on function public.start_quiz_question(uuid,uuid) to authenticated;

alter function public.answer_quiz(uuid,uuid,integer) rename to answer_quiz_before_event_closed;
create function public.answer_quiz(p_event uuid,p_question uuid,p_selected integer) returns jsonb language plpgsql security definer set search_path='' as $$begin
 perform public.require_live_event(p_event);
 return public.answer_quiz_before_event_closed(p_event,p_question,p_selected);
end $$;
revoke all on function public.answer_quiz_before_event_closed(uuid,uuid,integer),public.answer_quiz(uuid,uuid,integer) from public,anon,authenticated;
grant execute on function public.answer_quiz(uuid,uuid,integer) to authenticated;

alter function public.play_required_quiz(uuid,uuid,uuid,text,integer) rename to play_required_quiz_before_event_closed;
create function public.play_required_quiz(p_event uuid,p_quiz uuid,p_item uuid,p_action text,p_selected integer default null) returns jsonb language plpgsql security definer set search_path='' as $$begin
 perform public.require_live_event(p_event);
 return public.play_required_quiz_before_event_closed(p_event,p_quiz,p_item,p_action,p_selected);
end $$;
revoke all on function public.play_required_quiz_before_event_closed(uuid,uuid,uuid,text,integer),public.play_required_quiz(uuid,uuid,uuid,text,integer) from public,anon,authenticated;
grant execute on function public.play_required_quiz(uuid,uuid,uuid,text,integer) to authenticated;

alter function public.add_acquaintance(uuid,jsonb) rename to add_acquaintance_before_event_closed;
create function public.add_acquaintance(p_event uuid,p_payload jsonb) returns void language plpgsql security definer set search_path='' as $$begin
 perform public.require_live_event(p_event);
 perform public.add_acquaintance_before_event_closed(p_event,p_payload);
end $$;
revoke all on function public.add_acquaintance_before_event_closed(uuid,jsonb),public.add_acquaintance(uuid,jsonb) from public,anon,authenticated;
grant execute on function public.add_acquaintance(uuid,jsonb) to authenticated;

alter function public.manage_memory(uuid,text,jsonb) rename to manage_memory_before_event_closed;
create function public.manage_memory(p_event uuid,p_action text,p_payload jsonb) returns void language plpgsql security definer set search_path='' as $$begin
 if not public.is_event_admin(p_event) then perform public.require_live_event(p_event);end if;
 perform public.manage_memory_before_event_closed(p_event,p_action,p_payload);
end $$;
revoke all on function public.manage_memory_before_event_closed(uuid,text,jsonb),public.manage_memory(uuid,text,jsonb) from public,anon,authenticated;
grant execute on function public.manage_memory(uuid,text,jsonb) to authenticated;

alter function public.staff_check_in(uuid,uuid,text,boolean) rename to staff_check_in_before_event_closed;
create function public.staff_check_in(p_actor uuid,p_event uuid,p_ticket_hash text,p_confirm boolean) returns jsonb language plpgsql security definer set search_path='' as $$begin
 perform public.require_live_event(p_event);
 return public.staff_check_in_before_event_closed(p_actor,p_event,p_ticket_hash,p_confirm);
end $$;
revoke all on function public.staff_check_in_before_event_closed(uuid,uuid,text,boolean),public.staff_check_in(uuid,uuid,text,boolean) from public,anon,authenticated;
grant execute on function public.staff_check_in(uuid,uuid,text,boolean) to service_role;

-- Queue one closing notification per participant, including manual closure.
create function public.queue_event_finished_push() returns trigger language plpgsql security definer set search_path='' as $$begin
 if new.status='finished' and old.status<>'finished' then
  insert into public.push_jobs(event_id,participant_id,kind,reference_id)
  select new.id,p.id,'event_finished',new.id from public.participants p where p.event_id=new.id and p.status<>'inactive' on conflict do nothing;
 end if;
 return new;
end $$;
create trigger event_finished_push after update of status on public.events for each row execute function public.queue_event_finished_push();
revoke all on function public.queue_event_finished_push() from public,anon,authenticated;

alter function public.resolve_push(uuid,uuid) rename to resolve_push_before_event_closed;
create function public.resolve_push(p_delivery uuid,p_token uuid) returns jsonb language plpgsql security definer set search_path='' as $$
declare j public.push_jobs;e public.events;begin
 select job.* into j from public.push_deliveries d join public.push_jobs job on job.id=d.job_id
 join public.push_subscriptions s on s.id=d.subscription_id and s.active and s.event_id=job.event_id and s.participant_id=job.participant_id
 join public.participants p on p.id=job.participant_id and p.status<>'inactive'
 where d.id=p_delivery and d.token=p_token and job.created_at>clock_timestamp()-interval '5 minutes';
 if j.id is null then return null;end if;
 select * into e from public.events where id=j.event_id;
 if j.kind='event_finished' then
  if e.status<>'finished' then return null;end if;
  return jsonb_build_object('title','Acara sudah usai','body','Terima kasih sudah ikut mabit! Kuis dan tantangan sudah ditutup. Sampai ketemu lagi, sahabat.','path','/e/'||e.slug||'/ticket');
 end if;
 if e.status<>'live' or e.ends_at<=clock_timestamp() then return null;end if;
 return public.resolve_push_before_event_closed(p_delivery,p_token);
end $$;
revoke all on function public.resolve_push_before_event_closed(uuid,uuid),public.resolve_push(uuid,uuid) from public,anon,authenticated;
grant execute on function public.resolve_push(uuid,uuid) to service_role;

