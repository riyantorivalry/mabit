alter table public.mission_assignments add column session_ended_at timestamptz;
create or replace function public.game_command(p_event uuid,p_action text,p_request uuid,p_version integer,p_payload jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare e public.events;a public.mission_assignments;m public.missions;r public.game_requests;
 v_hash text;v_result jsonb;v_team uuid;v_now timestamptz;v_count integer:=0;v_note text;
begin
 if auth.uid() is null or p_request is null then raise exception 'FORBIDDEN';end if;
 if p_payload is null or jsonb_typeof(p_payload)<>'object' or octet_length(p_payload::text)>16384 then raise exception 'VALIDATION_ERROR';end if;
 select * into e from public.events where id=p_event for update;
 if not found then raise exception 'FORBIDDEN';end if;
 if p_action in ('open_session','finish_session') then
  if not public.is_event_admin(p_event) then raise exception 'FORBIDDEN';end if;
  select * into m from public.missions where id=(p_payload->>'missionId')::uuid and event_id=p_event;
  if not found then raise exception 'FORBIDDEN';end if;
  v_team:=nullif(p_payload->>'teamId','')::uuid;
  if v_team is not null and not exists(select 1 from public.teams where id=v_team and event_id=p_event) then raise exception 'FORBIDDEN';end if;
  v_hash:=md5(jsonb_build_object('event',p_event,'action',p_action,'version',p_version,'payload',p_payload)::text);
  select * into r from public.game_requests where actor_id=auth.uid() and request_id=p_request;
  if found then if r.payload_hash<>v_hash then raise exception 'IDEMPOTENCY_CONFLICT';end if;return r.response;end if;
  if e.status<>'live' then raise exception 'EVENT_CLOSED';end if;
  if e.game_started_at is null then raise exception 'PREPARE_REQUIRED';end if;
  if p_version is distinct from e.game_version then raise exception 'VERSION_CONFLICT';end if;
  v_note:=trim(coalesce(p_payload->>'note',''));
  if length(v_note) not between 3 and 300 then raise exception 'REASON_REQUIRED';end if;
  v_now:=clock_timestamp();
  if p_action='open_session' then
   if e.game_mode='quiet' then raise exception 'GAME_PAUSED';end if;
   if coalesce((p_payload->>'minutes')::integer,0) not between 1 and 120 then raise exception 'VALIDATION_ERROR';end if;
   for a in select aa.* from public.mission_assignments aa where aa.event_id=p_event and aa.mission_id=m.id
    and (v_team is null or aa.team_id=v_team) and aa.state not in ('completed','submitted')
    and aa.session_ended_at is null
    and (aa.closes_at is null or aa.closes_at<=v_now)
    and (select count(*) from public.mission_assignments prev join public.missions pm on pm.id=prev.mission_id
     where prev.event_id=p_event and prev.team_id=aa.team_id and pm.code<m.code and (prev.state='completed' or prev.session_ended_at is not null))=m.code-1
    order by aa.id for update
   loop
    perform public.game_command_before_sequence(p_event,case when a.state='locked' then 'open' else 'reopen' end,gen_random_uuid(),a.version,
     jsonb_build_object('assignmentId',a.id,'minutes',(p_payload->>'minutes')::integer,'location',coalesce(p_payload->>'location',''),'note',v_note));
    v_count:=v_count+1;
   end loop;
   if v_count=0 then raise exception 'NO_READY_GROUPS';end if;
  else
   update public.mission_assignments set session_ended_at=v_now,closes_at=case when opens_at is not null then greatest(opens_at+interval '1 microsecond',v_now) else closes_at end,paused_at=null,version=version+1
    where event_id=p_event and mission_id=m.id and (v_team is null or team_id=v_team)
    and state<>'locked' and session_ended_at is null;
   get diagnostics v_count=row_count;
   if v_count=0 then raise exception 'NO_READY_GROUPS';end if;
  end if;
  update public.events set game_version=game_version+1 where id=p_event;
  insert into public.audit_logs(event_id,actor_id,action,target_id,safe_metadata) values(p_event,auth.uid(),'game.'||p_action,m.id,jsonb_build_object('note',v_note,'groups',v_count));
  v_result:=jsonb_build_object('ok',true,'groups',v_count);
  insert into public.game_requests values(auth.uid(),p_request,p_event,v_hash,v_result);
  return v_result;
 end if;
 if p_action in ('open','reopen','start','submit','claim','review') then
  select * into a from public.mission_assignments where id=(p_payload->>'assignmentId')::uuid and event_id=p_event;
  if not found then raise exception 'FORBIDDEN';end if;
  if p_action<>'review' and a.session_ended_at is not null then raise exception 'SESSION_ENDED';end if;
  if p_action in ('start','submit','claim') then
   if a.team_id is distinct from public.current_game_team(p_event) or not exists(select 1 from public.team_operators o join public.participant_bindings b on b.participant_id=o.participant_id where o.team_id=a.team_id and o.event_id=p_event and b.auth_user_id=auth.uid()) then raise exception 'OPERATOR_REQUIRED';end if;
  elsif p_action='review' then
   if not public.can_review_team(p_event,a.team_id) then raise exception 'FORBIDDEN';end if;
  elsif not public.is_event_admin(p_event) then raise exception 'FORBIDDEN';end if;
  if not exists(select 1 from public.game_requests where actor_id=auth.uid() and request_id=p_request) then
   select * into m from public.missions where id=a.mission_id;
   if (select count(*) from public.mission_assignments prev join public.missions pm on pm.id=prev.mission_id
     where prev.event_id=p_event and prev.team_id=a.team_id and pm.code<m.code and (prev.state='completed' or prev.session_ended_at is not null))<>m.code-1 then raise exception 'PREVIOUS_MISSION_REQUIRED';end if;
  end if;
 end if;
 return public.game_command_before_sequence(p_event,p_action,p_request,p_version,p_payload);
end $$;
revoke all on function public.game_command(uuid,text,uuid,integer,jsonb) from public,anon;
grant execute on function public.game_command(uuid,text,uuid,integer,jsonb) to authenticated;


alter function public.get_game_snapshot(uuid,boolean) rename to game_snapshot_before_session_completion;
create function public.get_game_snapshot(p_event uuid,p_staff boolean default false) returns jsonb language plpgsql security definer set search_path='' as $$
declare result jsonb;begin
 result:=public.game_snapshot_before_session_completion(p_event,p_staff);
 return jsonb_set(result,'{assignments}',coalesce((select jsonb_agg(item||jsonb_build_object('sessionEndedAt',a.session_ended_at)) from jsonb_array_elements(result->'assignments')item join public.mission_assignments a on a.id=(item->>'id')::uuid),'[]'::jsonb));
end $$;
revoke all on function public.game_snapshot_before_session_completion(uuid,boolean),public.get_game_snapshot(uuid,boolean) from public,anon,authenticated;
grant execute on function public.get_game_snapshot(uuid,boolean) to authenticated;
