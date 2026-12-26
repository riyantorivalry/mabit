create table public.trail_routes (
  event_id uuid primary key references public.events(id) on delete cascade,
  version integer not null default 1,
  waypoints jsonb not null,
  path jsonb not null
);
create table public.trail_visits (
  assignment_id uuid not null,
  event_id uuid not null,
  position integer not null check (position between 1 and 5),
  reached_at timestamptz not null default clock_timestamp(),
  method text not null check (method in ('gps','staff')),
  primary key (assignment_id,position),
  foreign key (assignment_id,event_id) references public.mission_assignments(id,event_id) on delete cascade
);
alter table public.trail_routes enable row level security;
alter table public.trail_visits enable row level security;
revoke all on public.trail_routes,public.trail_visits from public,anon,authenticated;

create function public.trail_coordinate(p jsonb) returns boolean
language sql immutable set search_path='' as $$
  select case when jsonb_typeof(p->'latitude')='number' and jsonb_typeof(p->'longitude')='number'
    then (p->>'latitude')::numeric between -85 and 85 and (p->>'longitude')::numeric between -180 and 180
    else false end;
$$;

create function public.trail_distance(p_from jsonb,p_to jsonb) returns double precision
language sql immutable set search_path='' as $$
  select 12742000 * asin(least(1.0,sqrt(
    power(sin(radians(((p_to->>'latitude')::double precision-(p_from->>'latitude')::double precision)/2)),2)
    + cos(radians((p_from->>'latitude')::double precision))*cos(radians((p_to->>'latitude')::double precision))
    * power(sin(radians(((p_to->>'longitude')::double precision-(p_from->>'longitude')::double precision)/2)),2)
  )));
$$;

create function public.trail_clue(p_position integer) returns jsonb
language sql immutable set search_path='' as $$
  select case p_position
    when 1 then jsonb_build_object('name','Dengar','message','Dengarkan kebutuhan teman. Dengar tepat sebelum Sepakati.')
    when 2 then jsonb_build_object('name','Bergerak','message','Lakukan aksi bersama setelah membagi peran. Bergerak ada di urutan terakhir.')
    when 3 then jsonb_build_object('name','Sambut','message','Ajak teman baru bergabung. Sambut dilakukan sebelum Dengar.')
    when 4 then jsonb_build_object('name','Sepakati','message','Bahas usul dan bagi peran bersama. Sepakati terjadi setelah Dengar dan sebelum Bergerak.')
  end;
$$;

create function public.save_mabit_trail(p_event uuid,p_version integer,p_waypoints jsonb,p_path jsonb)
returns integer language plpgsql security definer set search_path='' as $$
declare v_version integer; v_index integer; v_point jsonb; v_other jsonb; v_radius numeric;
begin
  if not public.is_event_admin(p_event) then raise exception 'FORBIDDEN'; end if;
  perform 1 from public.events where id=p_event and status in ('draft','live') for update;
  if not found or not public.is_event_admin(p_event) then raise exception 'FORBIDDEN'; end if;
  if not exists(select 1 from public.missions where event_id=p_event and activity='trail') then raise exception 'TRAIL_NOT_PREPARED'; end if;
  if exists(select 1 from public.game_sessions s join public.missions m on m.id=s.mission_id
    where s.event_id=p_event and m.activity='trail' and s.opened_at is not null) then raise exception 'TRAIL_ROUTE_LOCKED'; end if;
  select version into v_version from public.trail_routes where event_id=p_event;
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
  insert into public.trail_routes(event_id,waypoints,path) values(p_event,p_waypoints,p_path)
    on conflict(event_id) do update set version=trail_routes.version+1,waypoints=excluded.waypoints,path=excluded.path
    returning version into v_version;
  return v_version;
end;
$$;

create function public.get_mabit_trail(p_event uuid,p_staff boolean default false)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare v_team uuid; v_route jsonb; v_locked boolean; v_groups jsonb; v_visited jsonb;
begin
  if p_staff then
    if not public.is_event_admin(p_event) then raise exception 'FORBIDDEN'; end if;
  else
    v_team := public.current_game_team(p_event);
    if v_team is null then raise exception 'FORBIDDEN'; end if;
  end if;
  select jsonb_build_object('version',version,'waypoints',waypoints,'path',path) into v_route
    from public.trail_routes where event_id=p_event;
  select exists(select 1 from public.game_sessions s join public.missions m on m.id=s.mission_id
    where s.event_id=p_event and m.activity='trail' and s.opened_at is not null) into v_locked;
  if p_staff then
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
    'visits',coalesce(v_visited,'[]'));
end;
$$;

create function public.require_mabit_trail_assignment(p_event uuid,p_team uuid)
returns public.mission_assignments language plpgsql security definer set search_path='' as $$
declare v_assignment public.mission_assignments; v_mode text;
begin
  select game_mode into v_mode from public.events where id=p_event for update;
  perform public.require_live_event(p_event);
  if p_team is not null then
    if not public.is_event_admin(p_event) then raise exception 'FORBIDDEN'; end if;
  else
    p_team := public.current_game_team(p_event);
    if p_team is null or not exists(select 1 from public.team_operators o join public.participant_bindings b
      on b.participant_id=o.participant_id and b.event_id=o.event_id
      where o.event_id=p_event and o.team_id=p_team and b.auth_user_id=auth.uid()) then raise exception 'OPERATOR_REQUIRED'; end if;
  end if;
  select a.* into v_assignment from public.mission_assignments a join public.missions m on m.id=a.mission_id
    where a.event_id=p_event and a.team_id=p_team and m.activity='trail' for update of a;
  if not found then raise exception 'MISSION_NOT_OPEN'; end if;
  if v_mode='quiet' or v_assignment.paused_at is not null then raise exception 'GAME_PAUSED'; end if;
  return v_assignment;
end;
$$;

create function public.record_mabit_trail_visit(p_event uuid,p_position integer,p_fixes jsonb,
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
  select waypoints->(p_position-1) into v_point from public.trail_routes where event_id=p_event;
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

create function public.award_mabit_trail(a public.mission_assignments,p_points integer,p_reason text)
returns void language plpgsql security definer set search_path='' as $$
declare v_submission uuid; v_review uuid;
begin
  if exists(select 1 from public.mission_completions where assignment_id=a.id) then return; end if;
  insert into public.mission_submissions(event_id,assignment_id,revision_no,submitted_by,answer)
    values(a.event_id,a.id,a.attempt_count+1,auth.uid(),jsonb_build_object('text',p_reason)) returning id into v_submission;
  insert into public.mission_reviews(event_id,submission_id,reviewer_id,decision,scores,note,assisted)
    values(a.event_id,v_submission,auth.uid(),'approve','{}',p_reason,false) returning id into v_review;
  insert into public.mission_completions(assignment_id,event_id,effective_score,review_id)
    values(a.id,a.event_id,p_points,v_review);
  insert into public.score_transactions(event_id,team_id,assignment_id,delta,reason,actor_id)
    values(a.event_id,a.team_id,a.id,p_points,p_reason,auth.uid());
  update public.mission_assignments set state='completed',attempt_count=attempt_count+1,version=version+1,paused_at=null where id=a.id;
  update public.events set game_version=game_version+1 where id=a.event_id;
end;
$$;

create function public.complete_mabit_trail(p_event uuid,p_order jsonb)
returns void language plpgsql security definer set search_path='' as $$
declare a public.mission_assignments;
begin
  a:=public.require_mabit_trail_assignment(p_event,null);
  if a.state='completed' and exists(select 1 from public.mission_completions where assignment_id=a.id and effective_score=50) then return; end if;
  if a.session_ended_at is not null or a.closes_at<=clock_timestamp() then raise exception 'MISSION_EXPIRED'; end if;
  if a.state<>'in_progress' or (select count(*) from public.trail_visits where assignment_id=a.id)<>5 then raise exception 'TRAIL_RETURN_REQUIRED'; end if;
  if p_order is distinct from '[3,1,4,2]'::jsonb then raise exception 'TRAIL_WRONG_ORDER'; end if;
  perform public.award_mabit_trail(a,50,'Empat pesan ditemukan dan puzzle selesai di majlis.');
end;
$$;

alter function public.game_command(uuid,text,uuid,integer,jsonb) rename to game_command_before_mabit_trail;
create function public.game_command(p_event uuid,p_action text,p_request uuid,p_version integer,p_payload jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare m public.missions; a public.mission_assignments; v_result jsonb; v_cards integer; v_replayed boolean;
begin
  if p_action in ('open_session','open','reopen','resume_session','submit','finish_session') then
    perform 1 from public.events where id=p_event for update;
    if p_action in ('open_session','resume_session','finish_session') then
      select * into m from public.missions where id=(p_payload->>'missionId')::uuid and event_id=p_event;
    else
      select mm.* into m from public.missions mm join public.mission_assignments aa on aa.mission_id=mm.id
        where aa.id=(p_payload->>'assignmentId')::uuid and aa.event_id=p_event;
    end if;
    if m.activity='trail' then
      if p_action='submit' then raise exception 'TRAIL_RETURN_REQUIRED'; end if;
      if p_action='finish_session' then
        select exists(select 1 from public.game_requests where actor_id=auth.uid() and request_id=p_request) into v_replayed;
      end if;
      if p_action in ('open_session','open','reopen','resume_session') and public.is_event_admin(p_event)
        and not exists(select 1 from public.trail_routes where event_id=p_event) then raise exception 'TRAIL_ROUTE_REQUIRED'; end if;
    end if;
  end if;
  v_result:=public.game_command_before_mabit_trail(p_event,p_action,p_request,p_version,p_payload);
  if m.activity='trail' and p_action='finish_session' and not v_replayed then
    for a in select * from public.mission_assignments where event_id=p_event and mission_id=m.id and state<>'completed' for update loop
      select count(*) into v_cards from public.trail_visits where assignment_id=a.id and position<5;
      if v_cards>0 then perform public.award_mabit_trail(a,10*v_cards,format('%s pesan ditemukan saat sesi diakhiri.',v_cards)); end if;
    end loop;
  end if;
  return v_result;
end;
$$;

alter function public.get_game_snapshot(uuid,boolean) rename to get_game_before_mabit_trail;
create function public.get_game_snapshot(p_event uuid,p_staff boolean default false)
returns jsonb language plpgsql security definer set search_path='' as $$
declare v_result jsonb;
begin
  v_result:=public.get_game_before_mabit_trail(p_event,p_staff);
  return jsonb_set(v_result,'{missions}',coalesce((select jsonb_agg(r.value||jsonb_build_object('activity',m.activity) order by r.ord)
    from jsonb_array_elements(v_result->'missions') with ordinality r(value,ord)
    join public.missions m on m.id=(r.value->>'id')::uuid),'[]'));
end;
$$;

revoke all on function public.trail_coordinate(jsonb),public.trail_distance(jsonb,jsonb),public.trail_clue(integer),
  public.require_mabit_trail_assignment(uuid,uuid),public.award_mabit_trail(public.mission_assignments,integer,text),
  public.game_command_before_mabit_trail(uuid,text,uuid,integer,jsonb),public.get_game_before_mabit_trail(uuid,boolean)
  from public,anon,authenticated;
revoke all on function public.save_mabit_trail(uuid,integer,jsonb,jsonb),public.get_mabit_trail(uuid,boolean),
  public.record_mabit_trail_visit(uuid,integer,jsonb,uuid,text),public.complete_mabit_trail(uuid,jsonb),
  public.game_command(uuid,text,uuid,integer,jsonb),public.get_game_snapshot(uuid,boolean) from public,anon;
grant execute on function public.save_mabit_trail(uuid,integer,jsonb,jsonb),public.get_mabit_trail(uuid,boolean),
  public.record_mabit_trail_visit(uuid,integer,jsonb,uuid,text),public.complete_mabit_trail(uuid,jsonb),
  public.game_command(uuid,text,uuid,integer,jsonb),public.get_game_snapshot(uuid,boolean) to authenticated;
