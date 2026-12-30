create table public.team_trail_routes (
  team_id uuid primary key,
  event_id uuid not null,
  version integer not null default 1,
  waypoints jsonb not null,
  path jsonb not null,
  foreign key (team_id,event_id) references public.teams(id,event_id) on delete cascade
);
create index team_trail_routes_event_idx on public.team_trail_routes(event_id);
alter table public.team_trail_routes enable row level security;
revoke all on public.team_trail_routes from public,anon,authenticated;

create function public.mabit_trail_route(p_event uuid,p_team uuid)
returns jsonb language sql stable set search_path='' as $$
  select coalesce(
    (select jsonb_build_object('version',version,'waypoints',waypoints,'path',path)
      from public.team_trail_routes where event_id=p_event and team_id=p_team),
    (select jsonb_build_object('version',version,'waypoints',waypoints,'path',path)
      from public.trail_routes where event_id=p_event)
  );
$$;

create function public.require_editable_mabit_route(p_event uuid,p_team uuid)
returns void language plpgsql security definer set search_path='' as $$
begin
  if not public.is_event_admin(p_event) then raise exception 'FORBIDDEN'; end if;
  perform 1 from public.events where id=p_event and status in ('draft','live')
    and (ends_at is null or ends_at>clock_timestamp()) for update;
  if not found or not public.is_event_admin(p_event) then raise exception 'FORBIDDEN'; end if;
  if p_team is not null and not exists(select 1 from public.teams where id=p_team and event_id=p_event) then
    raise exception 'FORBIDDEN';
  end if;
  if exists(select 1 from public.game_sessions s join public.missions m on m.id=s.mission_id
    where s.event_id=p_event and m.activity='trail' and s.opened_at is not null) then
    raise exception 'TRAIL_ROUTE_LOCKED';
  end if;
end;
$$;

create function public.save_mabit_team_trail(p_event uuid,p_team uuid,p_version integer,p_waypoints jsonb,p_path jsonb)
returns integer language plpgsql security definer set search_path='' as $$
declare v_version integer; v_index integer; v_point jsonb; v_other jsonb; v_radius numeric;
begin
  perform public.require_editable_mabit_route(p_event,p_team);
  if p_team is null then
    select version into v_version from public.trail_routes where event_id=p_event;
  else
    select version into v_version from public.team_trail_routes where event_id=p_event and team_id=p_team;
  end if;
  if p_version is distinct from coalesce(v_version,0) then raise exception 'VERSION_CONFLICT'; end if;
  if jsonb_typeof(p_waypoints) is distinct from 'array' or jsonb_typeof(p_path) is distinct from 'array'
     or octet_length(p_waypoints::text)>9000 or octet_length(p_path::text)>18000 then raise exception 'TRAIL_INVALID_ROUTE'; end if;
  if jsonb_array_length(p_waypoints)<>5 or jsonb_array_length(p_path)>150 then raise exception 'TRAIL_INVALID_ROUTE'; end if;
  for v_point in select value from jsonb_array_elements(p_waypoints) loop
    if not public.trail_coordinate(v_point) or jsonb_typeof(v_point->'radius') is distinct from 'number'
      or jsonb_typeof(v_point->'name') is distinct from 'string' or length(trim(v_point->>'name')) not between 1 and 80
      or jsonb_typeof(v_point->'hint') is distinct from 'string' or length(v_point->>'hint')>240 then raise exception 'TRAIL_INVALID_ROUTE'; end if;
    v_radius := (v_point->>'radius')::numeric;
    if v_radius<>trunc(v_radius) or v_radius not between 15 and 60 then raise exception 'TRAIL_INVALID_ROUTE'; end if;
  end loop;
  for v_index in 0..4 loop
    v_point := p_waypoints->v_index;
    v_other := p_waypoints->((v_index+1)%5);
    if public.trail_distance(v_point,v_other)<(v_point->>'radius')::integer+(v_other->>'radius')::integer then
      raise exception 'TRAIL_POINTS_OVERLAP';
    end if;
  end loop;
  for v_point in select value from jsonb_array_elements(p_path) loop
    if not public.trail_coordinate(v_point) then raise exception 'TRAIL_INVALID_ROUTE'; end if;
  end loop;
  if p_team is null then
    insert into public.trail_routes(event_id,waypoints,path) values(p_event,p_waypoints,p_path)
      on conflict(event_id) do update set version=trail_routes.version+1,waypoints=excluded.waypoints,path=excluded.path
      returning version into v_version;
  else
    insert into public.team_trail_routes(event_id,team_id,waypoints,path) values(p_event,p_team,p_waypoints,p_path)
      on conflict(team_id) do update set version=team_trail_routes.version+1,waypoints=excluded.waypoints,path=excluded.path
      returning version into v_version;
  end if;
  return v_version;
end;
$$;

create or replace function public.save_mabit_trail(p_event uuid,p_version integer,p_waypoints jsonb,p_path jsonb)
returns integer language sql security definer set search_path='' as $$
  select public.save_mabit_team_trail(p_event,null,p_version,p_waypoints,p_path);
$$;

create function public.reset_mabit_team_trail(p_event uuid,p_team uuid,p_version integer)
returns void language plpgsql security definer set search_path='' as $$
begin
  if p_team is null then raise exception 'FORBIDDEN'; end if;
  perform public.require_editable_mabit_route(p_event,p_team);
  delete from public.team_trail_routes where event_id=p_event and team_id=p_team and version=p_version;
  if not found then raise exception 'VERSION_CONFLICT'; end if;
end;
$$;

create or replace function public.get_mabit_trail(p_event uuid,p_staff boolean default false)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare v_team uuid; v_route jsonb; v_locked boolean; v_groups jsonb; v_visited jsonb; v_routes jsonb; v_teams jsonb;
begin
  if p_staff then
    if not public.is_event_admin(p_event) then raise exception 'FORBIDDEN'; end if;
  else
    v_team := public.current_game_team(p_event);
    if v_team is null then raise exception 'FORBIDDEN'; end if;
  end if;
  v_route := public.mabit_trail_route(p_event,v_team);
  select exists(select 1 from public.game_sessions s join public.missions m on m.id=s.mission_id
    where s.event_id=p_event and m.activity='trail' and s.opened_at is not null) into v_locked;
  if p_staff then
    select jsonb_object_agg(team_id,jsonb_build_object('version',version,'waypoints',waypoints,'path',path)) into v_routes
      from public.team_trail_routes where event_id=p_event;
    select jsonb_agg(jsonb_build_object('id',id,'name',companion_name||case when label='' then '' else ' ? '||label end) order by companion_name,label) into v_teams
      from public.teams where event_id=p_event;
    select jsonb_agg(jsonb_build_object('teamId',a.team_id,'complete',a.state='completed','visited',
      (select count(*) from public.trail_visits v where v.assignment_id=a.id and position<5),'returned',
      exists(select 1 from public.trail_visits v where v.assignment_id=a.id and position=5))) into v_groups
      from public.mission_assignments a join public.missions m on m.id=a.mission_id
      where a.event_id=p_event and m.activity='trail';
  else
    select jsonb_agg(jsonb_build_object('position',v.position,'clue',public.trail_clue(v.position)) order by v.position)
      into v_visited from public.trail_visits v join public.mission_assignments a on a.id=v.assignment_id
      where v.event_id=p_event and a.team_id=v_team;
  end if;
  return jsonb_build_object('route',v_route,'locked',v_locked,'groups',coalesce(v_groups,'[]'),
    'visits',coalesce(v_visited,'[]'),'teamRoutes',coalesce(v_routes,'{}'),'routeTeams',coalesce(v_teams,'[]'));
end;
$$;

create or replace function public.record_mabit_trail_visit(p_event uuid,p_position integer,p_fixes jsonb,
  p_team uuid default null,p_note text default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare a public.mission_assignments; v_expected integer; v_point jsonb; v_fix jsonb;
  v_timestamp numeric; v_first numeric; v_now numeric; v_radius integer;
begin
  a:=public.require_mabit_trail_assignment(p_event,p_team);
  if p_position is null or p_position not between 1 and 5 then raise exception 'TRAIL_WRONG_POINT'; end if;
  if exists(select 1 from public.trail_visits where assignment_id=a.id and position=p_position) then
    return public.get_mabit_trail(p_event,p_team is not null);
  end if;
  if a.session_ended_at is not null or a.closes_at<=clock_timestamp() then raise exception 'MISSION_EXPIRED'; end if;
  if a.state<>'in_progress' or a.opens_at>clock_timestamp() then raise exception 'MISSION_NOT_OPEN'; end if;
  select coalesce(max(position),0)+1 into v_expected from public.trail_visits where assignment_id=a.id;
  if p_position<>v_expected then raise exception 'TRAIL_WRONG_POINT'; end if;
  v_point := public.mabit_trail_route(p_event,a.team_id)->'waypoints'->(p_position-1);
  if v_point is null then raise exception 'TRAIL_ROUTE_REQUIRED'; end if;
  if p_team is not null then
    if length(trim(coalesce(p_note,''))) not between 5 and 300 then raise exception 'TRAIL_REASON'; end if;
    insert into public.audit_logs(event_id,actor_id,action,target_id,safe_metadata)
      values(p_event,auth.uid(),'trail.staff_visit',a.id,jsonb_build_object('position',p_position,'reason',trim(p_note)));
  else
    if jsonb_typeof(p_fixes) is distinct from 'array' or octet_length(p_fixes::text)>2000 then raise exception 'TRAIL_GPS_ACCURACY'; end if;
    if jsonb_array_length(p_fixes)<>2 then raise exception 'TRAIL_GPS_ACCURACY'; end if;
    v_now := extract(epoch from clock_timestamp())*1000;
    v_radius := (v_point->>'radius')::integer;
    for v_fix in select value from jsonb_array_elements(p_fixes) loop
      if not public.trail_coordinate(v_fix) or jsonb_typeof(v_fix->'accuracy') is distinct from 'number'
        or jsonb_typeof(v_fix->'timestamp') is distinct from 'number' then raise exception 'TRAIL_GPS_ACCURACY'; end if;
      v_timestamp := (v_fix->>'timestamp')::numeric;
      if v_timestamp not between v_now-30000 and v_now+10000
        or (v_first is not null and v_timestamp-v_first not between 1000 and 20000)
        or (v_fix->>'accuracy')::numeric not between 0.1 and least(v_radius,30) then raise exception 'TRAIL_GPS_ACCURACY'; end if;
      if public.trail_distance(v_fix,v_point)>v_radius then raise exception 'TRAIL_GPS_DISTANCE'; end if;
      v_first := v_timestamp;
    end loop;
  end if;
  insert into public.trail_visits(assignment_id,event_id,position,method)
    values(a.id,p_event,p_position,case when p_team is null then 'gps' else 'staff' end);
  return public.get_mabit_trail(p_event,p_team is not null);
end;
$$;

revoke all on function public.mabit_trail_route(uuid,uuid),public.require_editable_mabit_route(uuid,uuid)
  from public,anon,authenticated;
revoke all on function public.save_mabit_team_trail(uuid,uuid,integer,jsonb,jsonb),
  public.reset_mabit_team_trail(uuid,uuid,integer) from public,anon;
grant execute on function public.save_mabit_team_trail(uuid,uuid,integer,jsonb,jsonb),
  public.reset_mabit_team_trail(uuid,uuid,integer) to authenticated;
