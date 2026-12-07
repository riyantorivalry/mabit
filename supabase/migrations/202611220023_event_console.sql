alter table public.events add column schedule_version integer not null default 0,add column created_by uuid,add column auto_finished_at timestamptz;
create index events_due on public.events(ends_at) where status='live';
create function public.finish_due_events() returns integer language plpgsql security definer set search_path='' as $$
declare n integer;begin
 with closed as(update public.events set status='finished',registration_open=false,auto_finished_at=clock_timestamp(),schedule_version=schedule_version+1 where status='live' and ends_at<=clock_timestamp() returning id,created_by)
 insert into public.audit_logs(event_id,actor_id,action,target_id) select id,coalesce(created_by,'00000000-0000-0000-0000-000000000000'::uuid),'event.auto_finished',id from closed;
 get diagnostics n=row_count;return n;
end $$;
create function public.get_managed_events() returns jsonb language plpgsql security definer set search_path='' as $$
begin
 if auth.uid() is null or not exists(select 1 from auth.users where id=auth.uid() and not coalesce(is_anonymous,false)) then raise exception 'FORBIDDEN';end if;
 perform public.finish_due_events();
 return jsonb_build_object('canCreate',exists(select 1 from public.event_staff where auth_user_id=auth.uid() and active and role='admin'),
 'events',coalesce((select jsonb_agg(jsonb_build_object('id',e.id,'slug',e.slug,'title',e.title,'description',e.description,'location',e.location,'startsAt',e.starts_at,'endsAt',e.ends_at,'status',e.status,'registrationOpen',e.registration_open,'capacity',e.capacity,'version',e.schedule_version,'canEdit',public.is_event_admin(e.id)) order by e.starts_at desc nulls last,e.id) from public.events e where exists(select 1 from public.event_staff s where s.event_id=e.id and s.auth_user_id=auth.uid() and s.active)),'[]'::jsonb));
end $$;
create function public.manage_event(p_id uuid,p_version integer,p_payload jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
declare e public.events;v_id uuid;v_slug text;v_start timestamptz;v_end timestamptz;v_capacity integer;begin
 if auth.uid() is null or not exists(select 1 from auth.users where id=auth.uid() and not coalesce(is_anonymous,false)) then raise exception 'FORBIDDEN';end if;
 if p_id is null then
  if not exists(select 1 from public.event_staff where auth_user_id=auth.uid() and active and role='admin') then raise exception 'FORBIDDEN';end if;
 else
  if not public.is_event_admin(p_id) then raise exception 'FORBIDDEN';end if;
  select * into e from public.events where id=p_id for update;
  if e.status in ('finished','archived') or e.ends_at<=clock_timestamp() then raise exception 'EVENT_FINISHED';end if;
  if p_version is distinct from e.schedule_version then raise exception 'VERSION_CONFLICT';end if;
 end if;
 if p_payload is null or jsonb_typeof(p_payload)<>'object' or octet_length(p_payload::text)>12000 then raise exception 'VALIDATION_ERROR';end if;
 v_slug:=lower(trim(p_payload->>'slug'));v_start:=(p_payload->>'startsAt')::timestamptz;v_end:=(p_payload->>'endsAt')::timestamptz;v_capacity:=(p_payload->>'capacity')::integer;
 if length(trim(coalesce(p_payload->>'title',''))) not between 3 and 120 or length(trim(coalesce(p_payload->>'description',''))) not between 3 and 3000 or length(trim(coalesce(p_payload->>'location',''))) not between 2 and 200 or v_start is null or v_end is null or v_end<=v_start or v_end<=clock_timestamp() or v_capacity is null or v_capacity not between 1 and 2000 or v_slug is null or v_slug!~'^[a-z0-9][a-z0-9-]{2,79}$' or jsonb_typeof(p_payload->'registrationOpen') is distinct from 'boolean' then raise exception 'VALIDATION_ERROR';end if;
 if p_id is null then
  if exists(select 1 from public.events where slug=v_slug) then raise exception 'EVENT_SLUG_TAKEN';end if;
  insert into public.events(slug,title,description,location,starts_at,ends_at,capacity,registration_open,status,created_by) values(v_slug,trim(p_payload->>'title'),trim(p_payload->>'description'),trim(p_payload->>'location'),v_start,v_end,v_capacity,(p_payload->>'registrationOpen')::boolean,'live',auth.uid()) returning id into v_id;
  insert into public.event_staff(event_id,auth_user_id,role,active) values(v_id,auth.uid(),'admin',true);
 else
  if v_slug<>e.slug then raise exception 'EVENT_SLUG_FIXED';end if;
  if v_capacity<(select count(*) from public.participants where event_id=p_id and status<>'inactive') then raise exception 'CAPACITY_TOO_SMALL';end if;
  update public.events set title=trim(p_payload->>'title'),description=trim(p_payload->>'description'),location=trim(p_payload->>'location'),starts_at=v_start,ends_at=v_end,capacity=v_capacity,registration_open=(p_payload->>'registrationOpen')::boolean,schedule_version=schedule_version+1 where id=p_id;v_id:=p_id;
 end if;
 insert into public.audit_logs(event_id,actor_id,action,target_id) values(v_id,auth.uid(),case when p_id is null then 'event.created' else 'event.updated' end,v_id);
 return jsonb_build_object('id',v_id,'slug',v_slug);
end $$;
-- Deadline gates are immediate even if the scheduler is temporarily offline.
create or replace function public.quiz_block_reason(p_event uuid) returns text language sql stable security definer set search_path='' as $$
 select case when e.status<>'live' or e.ends_at<=statement_timestamp() then 'closed' when e.quiz_ranking_state='revealed' then 'final' when e.game_mode='quiet' then 'quiet'
 when exists(select 1 from public.mission_assignments a where a.event_id=e.id and a.state in ('available','in_progress','revision_requested','submitted') and (a.closes_at>statement_timestamp() or a.paused_at is not null) and (public.is_event_admin(p_event) or a.team_id in(select tm.team_id from public.participant_bindings b join public.team_members tm on tm.participant_id=b.participant_id and tm.active where b.event_id=p_event and b.auth_user_id=auth.uid()))) then 'missions' else null end from public.events e where e.id=p_event
$$;
alter function public.game_command(uuid,text,uuid,integer,jsonb) rename to game_command_before_event_deadline;
create function public.game_command(p_event uuid,p_action text,p_request uuid,p_version integer,p_payload jsonb) returns jsonb language plpgsql security definer set search_path='' as $$begin
 perform 1 from public.events where id=p_event for update;
 if exists(select 1 from public.events where id=p_event and ends_at<=clock_timestamp()) then raise exception 'EVENT_CLOSED';end if;
 return public.game_command_before_event_deadline(p_event,p_action,p_request,p_version,p_payload);
end $$;
create function public.check_registration_deadline() returns trigger language plpgsql security definer set search_path='' as $$begin
 if exists(select 1 from public.events where id=new.event_id and ends_at<=clock_timestamp()) then raise exception 'REGISTRATION_UNAVAILABLE';end if;return new;end $$;
create trigger registration_event_deadline before insert on public.participants for each row execute function public.check_registration_deadline();
revoke all on function public.finish_due_events(),public.get_managed_events(),public.manage_event(uuid,integer,jsonb),public.game_command_before_event_deadline(uuid,text,uuid,integer,jsonb),public.game_command(uuid,text,uuid,integer,jsonb),public.check_registration_deadline() from public,anon,authenticated;
grant execute on function public.finish_due_events() to service_role;
grant execute on function public.get_managed_events(),public.manage_event(uuid,integer,jsonb),public.game_command(uuid,text,uuid,integer,jsonb) to authenticated;
