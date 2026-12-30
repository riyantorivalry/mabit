create table public.trail_live_locations (
  assignment_id uuid primary key references public.mission_assignments(id) on delete cascade,
  operator_id uuid not null references public.participants(id) on delete cascade,
  latitude double precision not null check (latitude between -85 and 85),
  longitude double precision not null check (longitude between -180 and 180),
  captured_at timestamptz not null,
  received_at timestamptz not null
);

alter table public.trail_live_locations enable row level security;
revoke all on public.trail_live_locations from public, anon, authenticated;

create function public.publish_mabit_trail_location(p_event uuid, p_fix jsonb)
returns void language plpgsql security definer set search_path='' as $$
declare
  v_assignment uuid;
  v_operator uuid;
  v_now timestamptz := clock_timestamp();
  v_captured timestamptz;
begin
  if not public.trail_coordinate(p_fix)
    or octet_length(p_fix::text)>300
    or jsonb_typeof(p_fix->'timestamp') is distinct from 'number'
    or jsonb_typeof(p_fix->'accuracy') is distinct from 'number' then
    raise exception 'TRAIL_GPS_ACCURACY';
  end if;
  if (p_fix->>'timestamp')::numeric not between extract(epoch from v_now)*1000-30000 and extract(epoch from v_now)*1000+10000
    or (p_fix->>'accuracy')::numeric not between 0.1 and 100 then
    raise exception 'TRAIL_GPS_ACCURACY';
  end if;
  v_captured := to_timestamp((p_fix->>'timestamp')::double precision/1000);

  select a.id,o.participant_id into v_assignment,v_operator
  from public.mission_assignments a
  join public.missions m on m.id=a.mission_id and m.activity='trail'
  join public.events e on e.id=a.event_id
  join public.team_operators o on o.event_id=a.event_id and o.team_id=a.team_id
  join public.participant_bindings b on b.event_id=o.event_id and b.participant_id=o.participant_id
  where a.event_id=p_event and a.team_id=public.current_game_team(p_event) and b.auth_user_id=auth.uid()
    and e.status='live' and e.game_mode='active' and (e.ends_at is null or e.ends_at>v_now)
    and a.state='in_progress' and a.paused_at is null and a.session_ended_at is null
    and a.opens_at<=v_now and a.closes_at>v_now
  for share of a,o;
  if not found then raise exception 'FORBIDDEN'; end if;

  insert into public.trail_live_locations(assignment_id,operator_id,latitude,longitude,captured_at,received_at)
  values(v_assignment,v_operator,(p_fix->>'latitude')::double precision,(p_fix->>'longitude')::double precision,v_captured,v_now)
  on conflict(assignment_id) do update
    set operator_id=excluded.operator_id,latitude=excluded.latitude,longitude=excluded.longitude,
        captured_at=excluded.captured_at,received_at=excluded.received_at
    where trail_live_locations.operator_id<>excluded.operator_id
      or (trail_live_locations.captured_at<excluded.captured_at
        and trail_live_locations.received_at<=excluded.received_at-interval '4 seconds');
end;
$$;

create function public.get_mabit_trail_locations(p_event uuid)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare v_locations jsonb;
begin
  if not public.is_event_admin(p_event) then raise exception 'FORBIDDEN'; end if;
  select jsonb_object_agg(a.team_id,jsonb_build_object(
    'latitude',l.latitude,'longitude',l.longitude,'updatedAt',l.captured_at
  )) into v_locations
  from public.trail_live_locations l
  join public.mission_assignments a on a.id=l.assignment_id
  join public.events e on e.id=a.event_id
  join public.team_operators o on o.event_id=a.event_id and o.team_id=a.team_id and o.participant_id=l.operator_id
  join public.participants p on p.id=o.participant_id and p.status='checked_in'
  join public.team_members tm on tm.team_id=a.team_id and tm.participant_id=p.id and tm.active
  where a.event_id=p_event and e.status='live' and e.game_mode='active'
    and (e.ends_at is null or e.ends_at>statement_timestamp())
    and a.state='in_progress' and a.paused_at is null and a.session_ended_at is null
    and a.closes_at>statement_timestamp();
  return jsonb_build_object('locations',coalesce(v_locations,'{}'::jsonb),'serverTime',statement_timestamp());
end;
$$;

create function public.clear_finished_trail_location() returns trigger
language plpgsql security definer set search_path='' as $$
begin
  delete from public.trail_live_locations where assignment_id=new.id;
  return new;
end;
$$;

create trigger clear_finished_trail_location
after update of state,session_ended_at on public.mission_assignments for each row
when (new.state <> 'in_progress' or new.session_ended_at is not null)
execute function public.clear_finished_trail_location();

create function public.clear_closed_event_trail_locations() returns trigger
language plpgsql security definer set search_path='' as $$
begin
  delete from public.trail_live_locations l using public.mission_assignments a
    where l.assignment_id=a.id and a.event_id=new.id;
  return new;
end;
$$;

create trigger clear_closed_event_trail_locations
after update of status on public.events for each row
when (old.status is distinct from new.status and new.status in ('finished','archived'))
execute function public.clear_closed_event_trail_locations();

revoke all on function public.clear_finished_trail_location(), public.clear_closed_event_trail_locations()
  from public, anon, authenticated;
revoke all on function public.publish_mabit_trail_location(uuid,jsonb), public.get_mabit_trail_locations(uuid)
  from public, anon;
grant execute on function public.publish_mabit_trail_location(uuid,jsonb), public.get_mabit_trail_locations(uuid)
  to authenticated;
