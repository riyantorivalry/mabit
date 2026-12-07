-- Explicit, audited recovery for a session closed before participants submitted.
-- Never rewind a rundown after any later session has started.
alter function public.game_command(uuid,text,uuid,integer,jsonb) rename to game_command_before_session_resume;
create function public.game_command(p_event uuid,p_action text,p_request uuid,p_version integer,p_payload jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare e public.events;m public.missions;r public.game_requests;v_hash text;v_note text;v_minutes integer;v_now timestamptz;v_result jsonb;begin
 if p_action is distinct from 'resume_session' then return public.game_command_before_session_resume(p_event,p_action,p_request,p_version,p_payload);end if;
 if auth.uid() is null or p_request is null or not public.is_event_admin(p_event) then raise exception 'FORBIDDEN';end if;
 if p_payload is null or jsonb_typeof(p_payload)<>'object' or octet_length(p_payload::text)>16384 then raise exception 'VALIDATION_ERROR';end if;
 select * into e from public.events where id=p_event for update;
 perform public.require_live_event(p_event);
 v_hash:=md5(jsonb_build_object('event',p_event,'action',p_action,'version',p_version,'payload',p_payload)::text);
 select * into r from public.game_requests where actor_id=auth.uid() and request_id=p_request;
 if found then if r.payload_hash<>v_hash then raise exception 'IDEMPOTENCY_CONFLICT';end if;return r.response;end if;
 if p_version is distinct from e.game_version then raise exception 'VERSION_CONFLICT';end if;
 if e.game_mode='quiet' then raise exception 'GAME_PAUSED';end if;
 select * into m from public.missions where id=(p_payload->>'missionId')::uuid and event_id=p_event;
 if not found then raise exception 'FORBIDDEN';end if;
 if not exists(select 1 from public.game_sessions where event_id=p_event and mission_id=m.id and ended_at is not null) then raise exception 'SESSION_NOT_ENDED';end if;
 if exists(select 1 from public.game_sessions s join public.missions next on next.id=s.mission_id where s.event_id=p_event and next.code>m.code and s.opened_at is not null) then raise exception 'LATER_SESSION_STARTED';end if;
 v_note:=trim(coalesce(p_payload->>'note',''));v_minutes:=(p_payload->>'minutes')::integer;
 if length(v_note) not between 10 and 300 then raise exception 'REASON_REQUIRED';end if;
 if v_minutes is null or v_minutes not between 1 and 120 then raise exception 'VALIDATION_ERROR';end if;
 if not exists(select 1 from public.mission_assignments where event_id=p_event and mission_id=m.id and state<>'completed') then raise exception 'NO_READY_GROUPS';end if;
 v_now:=clock_timestamp();
 update public.game_sessions set ended_at=null where event_id=p_event and mission_id=m.id;
 update public.mission_assignments set session_ended_at=null,version=version+1,
  state=case when state in ('completed','submitted') then state else 'available' end,
  opens_at=case when state='completed' then opens_at else v_now end,
  closes_at=case when state='completed' then closes_at else v_now+make_interval(mins=>v_minutes) end,paused_at=null
 where event_id=p_event and mission_id=m.id;
 update public.events set game_version=game_version+1 where id=p_event;
 insert into public.audit_logs(event_id,actor_id,action,target_id,safe_metadata) values(p_event,auth.uid(),'game.resume_session',m.id,jsonb_build_object('reason',v_note,'minutes',v_minutes));
 v_result:=jsonb_build_object('ok',true);
 insert into public.game_requests values(auth.uid(),p_request,p_event,v_hash,v_result);
 return v_result;
end $$;
revoke all on function public.game_command_before_session_resume(uuid,text,uuid,integer,jsonb),public.game_command(uuid,text,uuid,integer,jsonb) from public,anon,authenticated;
grant execute on function public.game_command(uuid,text,uuid,integer,jsonb) to authenticated;
