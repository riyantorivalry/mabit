-- One rundown per event. Approval and scoring remain per team.
create table public.game_sessions (
 event_id uuid not null references public.events,
 mission_id uuid not null,
 opened_at timestamptz,
 ended_at timestamptz,
 primary key(event_id,mission_id),
 foreign key(mission_id,event_id) references public.missions(id,event_id)
);
alter table public.game_sessions enable row level security;
revoke all on public.game_sessions from anon,authenticated;
grant all on public.game_sessions to service_role;
insert into public.game_sessions(event_id,mission_id,opened_at,ended_at)
 select m.event_id,m.id,min(a.opens_at),case when bool_and(a.session_ended_at is not null) then max(a.session_ended_at) end
 from public.missions m left join public.mission_assignments a on a.mission_id=m.id group by m.event_id,m.id;
-- Preserve an existing advanced rundown; earlier stages cannot remain active.
update public.game_sessions s set ended_at=later.opened_at
from public.missions m, lateral(select min(ss.opened_at) opened_at from public.game_sessions ss join public.missions mm on mm.id=ss.mission_id where mm.event_id=m.event_id and mm.code>m.code) later
where m.id=s.mission_id and later.opened_at is not null and s.ended_at is null;
update public.mission_assignments a set session_ended_at=s.ended_at,paused_at=null
from public.game_sessions s where s.mission_id=a.mission_id and s.ended_at is not null and a.session_ended_at is null;

alter function public.game_command(uuid,text,uuid,integer,jsonb) rename to game_command_before_shared_sessions;
create function public.game_command(p_event uuid,p_action text,p_request uuid,p_version integer,p_payload jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare m public.missions;a public.mission_assignments;v_result jsonb;s public.game_sessions;begin
 perform 1 from public.events where id=p_event for update;
 if auth.uid() is null then raise exception 'FORBIDDEN';end if;
 -- Delegate identical retries to the original transaction/idempotency checks.
 if exists(select 1 from public.game_requests where actor_id=auth.uid() and request_id=p_request) then
  return public.game_command_before_shared_sessions(p_event,p_action,p_request,p_version,p_payload);
 end if;
 if p_action in ('open_session','finish_session') then
  if not public.is_event_admin(p_event) then raise exception 'FORBIDDEN';end if;
  if nullif(p_payload->>'teamId','') is not null then raise exception 'GLOBAL_SESSION_REQUIRED';end if;
  select * into m from public.missions where id=(p_payload->>'missionId')::uuid and event_id=p_event;
 elsif p_action in ('open','reopen','review') then
  select * into a from public.mission_assignments where id=(p_payload->>'assignmentId')::uuid and event_id=p_event;
  if not found then raise exception 'FORBIDDEN';end if;
  select * into m from public.missions where id=a.mission_id;
 end if;
 if p_action in ('open_session','open','reopen') then
  if not public.is_event_admin(p_event) or m.id is null then raise exception 'FORBIDDEN';end if;
  if exists(select 1 from public.missions prev left join public.game_sessions gs on gs.mission_id=prev.id
   where prev.event_id=p_event and prev.code<m.code and gs.ended_at is null) then raise exception 'PREVIOUS_SESSION_REQUIRED';end if;
  if exists(select 1 from public.game_sessions where mission_id=m.id and ended_at is not null) then raise exception 'SESSION_ENDED';end if;
 elsif p_action='review' and p_payload->>'decision'='revise' and (a.session_ended_at is not null or exists(select 1 from public.game_sessions where mission_id=m.id and ended_at is not null)) then
  raise exception 'SESSION_REVIEW_CLOSED';
 end if;
 v_result:=public.game_command_before_shared_sessions(p_event,p_action,p_request,p_version,p_payload);
 insert into public.game_sessions(event_id,mission_id) select event_id,id from public.missions where event_id=p_event on conflict do nothing;
 if p_action in ('open_session','open','reopen') then
  update public.game_sessions set opened_at=coalesce(opened_at,clock_timestamp()) where mission_id=m.id;
 elsif p_action='finish_session' then
  update public.game_sessions set ended_at=clock_timestamp() where mission_id=m.id returning * into s;
  update public.mission_assignments set session_ended_at=s.ended_at,paused_at=null where mission_id=m.id and event_id=p_event and session_ended_at is null;
 end if;
 return v_result;
end $$;
revoke all on function public.game_command_before_shared_sessions(uuid,text,uuid,integer,jsonb),public.game_command(uuid,text,uuid,integer,jsonb) from public,anon,authenticated;
grant execute on function public.game_command(uuid,text,uuid,integer,jsonb) to authenticated;

alter function public.get_game_snapshot(uuid,boolean) rename to get_game_before_shared_sessions;
create function public.get_game_snapshot(p_event uuid,p_staff boolean default false) returns jsonb
language plpgsql security definer set search_path='' as $$declare result jsonb;begin
 result:=public.get_game_before_shared_sessions(p_event,p_staff);
 return result||jsonb_build_object('eventTitle',(select title from public.events where id=p_event),'sessions',coalesce((select jsonb_agg(jsonb_build_object('missionId',m.id,'openedAt',s.opened_at,'endedAt',s.ended_at) order by m.code)
 from public.missions m left join public.game_sessions s on s.mission_id=m.id where m.event_id=p_event),'[]'::jsonb));
end $$;
revoke all on function public.get_game_before_shared_sessions(uuid,boolean),public.get_game_snapshot(uuid,boolean) from public,anon,authenticated;
grant execute on function public.get_game_snapshot(uuid,boolean) to authenticated;
