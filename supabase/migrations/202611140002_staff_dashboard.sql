alter table public.events add column roster_version integer not null default 0;
alter table public.participants add column checked_in_at timestamptz;

create table public.event_staff (
 event_id uuid not null references public.events,
 auth_user_id uuid not null references auth.users,
 role text not null default 'admin' check(role in ('admin','facilitator','station_guard','moderator','display')),
 active boolean not null default true,
 primary key(event_id,auth_user_id,role)
);
create table public.teams (
 id uuid primary key default gen_random_uuid(), event_id uuid not null references public.events,
 companion_name text not null check(companion_name in ('Abu Bakar Ash-Shiddiq','Umar bin Khattab','Utsman bin Affan','Ali bin Abi Thalib','Bilal bin Rabah','Salman Al-Farisi')),
 label text not null default '' check(length(label)<=40),
 capacity integer not null default 8 check(capacity between 5 and 20),
 unique(id,event_id), unique(event_id,companion_name,label)
);
create table public.team_members (
 id uuid primary key default gen_random_uuid(), event_id uuid not null,
 team_id uuid not null, participant_id uuid not null,
 active boolean not null default true, assigned_at timestamptz not null default now(),
 assigned_by uuid not null references auth.users,
 foreign key(team_id,event_id) references public.teams(id,event_id),
 foreign key(participant_id,event_id) references public.participants(id,event_id)
);
create unique index one_active_team_per_participant on public.team_members(participant_id) where active;
create index team_active_members on public.team_members(event_id,team_id) where active;
create index participant_event_status on public.participants(event_id,status);
-- A participant arriving after a grouping dialog opens invalidates its roster version.
create function public.bump_roster_on_registration() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
 update public.events set roster_version=roster_version+1 where id=new.event_id;
 return new;
end $$;
revoke all on function public.bump_roster_on_registration() from public,anon,authenticated;
create trigger participant_registered_roster after insert on public.participants
for each row execute function public.bump_roster_on_registration();
alter table public.audit_logs add column safe_metadata jsonb not null default '{}';
alter table public.event_staff enable row level security;
alter table public.teams enable row level security;
alter table public.team_members enable row level security;
revoke all on public.event_staff,public.teams,public.team_members from anon,authenticated;
grant all on public.event_staff,public.teams,public.team_members to service_role;

-- The staff UI has no INSERT/UPDATE privileges on staff assignments or raw tables.
create function public.is_event_admin(p_event uuid) returns boolean
language sql stable security definer set search_path = '' as $$
 select auth.uid() is not null and exists(
   select 1 from public.event_staff where event_id=p_event and auth_user_id=auth.uid() and role='admin' and active
 )
$$;

create function public.get_staff_dashboard(p_event uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare v_result jsonb;
begin
 if not public.is_event_admin(p_event) then raise exception 'FORBIDDEN'; end if;
 select jsonb_build_object(
 'rosterVersion',e.roster_version,
 'participants', coalesce((select jsonb_agg(jsonb_build_object(
   'id',p.id,'nickname',p.nickname,'status',p.status,'checkedInAt',p.checked_in_at,'createdAt',p.created_at,
   'fullName',d.full_name,'phone',d.phone_e164,'origin',d.origin,
   'isStudying',d.is_studying,'studyMajor',d.study_major,'institution',d.institution,
   'isWorking',d.is_working,'occupation',d.occupation,
   'teamId',m.team_id
 ) order by p.created_at,p.id) from public.participants p
 join public.participant_private d on d.participant_id=p.id
 left join public.team_members m on m.participant_id=p.id and m.active
 where p.event_id=e.id),'[]'::jsonb),
 'teams',coalesce((select jsonb_agg(jsonb_build_object(
   'id',t.id,'companionName',t.companion_name,'label',t.label,'capacity',t.capacity,
   'count',(select count(*) from public.team_members m where m.team_id=t.id and m.active)
 ) order by t.companion_name,t.label) from public.teams t where t.event_id=e.id),'[]'::jsonb)
 ) into v_result from public.events e where e.id=p_event;
 return v_result;
end $$;

create function public.manage_teams(p_event uuid,p_action text,p_version integer,p_payload jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_event public.events; v_id uuid; v_team uuid; v_capacity integer; v_old uuid;
 v_member record; v_name text; v_count integer := 0; v_slots integer; v_reason text;
begin
 if not public.is_event_admin(p_event) then raise exception 'FORBIDDEN'; end if;
 select * into v_event from public.events where id=p_event for update;
 if v_event.status <> 'live' then raise exception 'EVENT_CLOSED'; end if;
 if p_version is distinct from v_event.roster_version then raise exception 'VERSION_CONFLICT'; end if;
 v_reason := trim(coalesce(p_payload->>'reason',''));
 if length(v_reason)<3 or length(v_reason)>300 then raise exception 'REASON_REQUIRED'; end if;
 if p_action='initialize' then
   if exists(select 1 from public.teams where event_id=p_event) then raise exception 'TEAMS_EXIST'; end if;
   foreach v_name in array array['Abu Bakar Ash-Shiddiq','Umar bin Khattab','Utsman bin Affan','Ali bin Abi Thalib','Bilal bin Rabah','Salman Al-Farisi'] loop
     insert into public.teams(event_id,companion_name) values(p_event,v_name);
   end loop;
 elsif p_action='create' then
   if (select count(*) from public.teams where event_id=p_event)>=20 then raise exception 'TEAM_LIMIT'; end if;
   insert into public.teams(event_id,companion_name,label,capacity)
   values(p_event,p_payload->>'companionName',trim(coalesce(p_payload->>'label','')),coalesce((p_payload->>'capacity')::integer,8));
 elsif p_action='assign' then
   v_id := (p_payload->>'participantId')::uuid;
   v_team := nullif(p_payload->>'teamId','')::uuid;
   if not exists(select 1 from public.participants where id=v_id and event_id=p_event and status<>'inactive') then raise exception 'PARTICIPANT_NOT_FOUND'; end if;
   select team_id into v_old from public.team_members where participant_id=v_id and active;
   if v_team is not distinct from v_old then return jsonb_build_object('changed',0); end if;
   if v_team is not null then
     select capacity into v_capacity from public.teams where id=v_team and event_id=p_event;
     if not found then raise exception 'TEAM_NOT_FOUND'; end if;
     if (select count(*) from public.team_members where team_id=v_team and active)>=v_capacity then raise exception 'TEAM_FULL'; end if;
   end if;
   update public.team_members set active=false where participant_id=v_id and active;
   if v_team is not null then
     insert into public.team_members(event_id,team_id,participant_id,assigned_by) values(p_event,v_team,v_id,auth.uid());
   end if;
   v_count := 1;
 elsif p_action='auto' then
   select count(*) into v_count from public.participants p where event_id=p_event and status<>'inactive'
   and not exists(select 1 from public.team_members m where m.participant_id=p.id and m.active);
   select coalesce(sum(t.capacity-(select count(*) from public.team_members m where m.team_id=t.id and m.active)),0)
   into v_slots from public.teams t where event_id=p_event;
   if v_count>v_slots then raise exception 'INSUFFICIENT_CAPACITY'; end if;
   if v_count=0 then return jsonb_build_object('changed',0); end if;
   for v_member in select p.id from public.participants p where event_id=p_event and status<>'inactive'
     and not exists(select 1 from public.team_members m where m.participant_id=p.id and m.active) order by random()
   loop
     select t.id into v_team from public.teams t where event_id=p_event
     and (select count(*) from public.team_members m where m.team_id=t.id and m.active)<t.capacity
     order by (select count(*) from public.team_members m where m.team_id=t.id and m.active),t.id limit 1;
     insert into public.team_members(event_id,team_id,participant_id,assigned_by) values(p_event,v_team,v_member.id,auth.uid());
   end loop;
 else raise exception 'INVALID_ACTION';
 end if;
 update public.events set roster_version=roster_version+1 where id=p_event;
 insert into public.audit_logs(event_id,actor_id,action,target_id,safe_metadata)
 values(p_event,auth.uid(),'teams.'||p_action,v_id,jsonb_build_object('reason',v_reason,'oldTeam',v_old,'newTeam',v_team,'changed',v_count));
 return jsonb_build_object('changed',v_count);
end $$;

-- Only the Edge Function may supply an actor and a ticket hash. No client UUID bypass.
create function public.staff_check_in(p_actor uuid,p_event uuid,p_ticket_hash text,p_confirm boolean) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_participant public.participants; v_event public.events; v_name text; v_team text; v_already boolean;
begin
 if not exists(select 1 from public.event_staff where event_id=p_event and auth_user_id=p_actor and role='admin' and active) then raise exception 'FORBIDDEN'; end if;
 select * into v_event from public.events where id=p_event for update;
 if v_event.status <> 'live' then raise exception 'EVENT_CLOSED'; end if;
 -- Lock token against rotation, then participant against another check-in.
 perform 1 from public.participant_tokens tok join public.participants p on p.id=tok.participant_id
 where tok.ticket_hash=p_ticket_hash and tok.expires_at>now() and p.event_id=p_event for update of tok;
 if not found then raise exception 'INVALID_TICKET'; end if;
 select p.* into v_participant from public.participants p join public.participant_tokens tok on tok.participant_id=p.id
 where tok.ticket_hash=p_ticket_hash and p.event_id=p_event for update of p;
 if v_participant.status='inactive' then raise exception 'PARTICIPANT_INACTIVE'; end if;
 v_already := v_participant.status='checked_in';
 if p_confirm and not v_already then
   update public.participants set status='checked_in',checked_in_at=now() where id=v_participant.id returning * into v_participant;
   insert into public.audit_logs(event_id,actor_id,action,target_id) values(p_event,p_actor,'participant.checked_in',v_participant.id);
 end if;
 select full_name into v_name from public.participant_private where participant_id=v_participant.id;
 select t.companion_name||case when t.label='' then '' else ' · '||t.label end into v_team
 from public.team_members m join public.teams t on t.id=m.team_id where m.participant_id=v_participant.id and m.active;
 return jsonb_build_object('participantId',v_participant.id,'fullName',v_name,'nickname',v_participant.nickname,
 'status',v_participant.status,'checkedInAt',v_participant.checked_in_at,'teamName',v_team,'alreadyCheckedIn',v_already);
end $$;

-- Participants can see only their own group after check-in, never other biodata.
create function public.get_my_team(p_event uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
 return (select jsonb_build_object('companionName',t.companion_name,'label',t.label)
 from public.participant_bindings b join public.participants p on p.id=b.participant_id
 join public.team_members m on m.participant_id=p.id and m.active
 join public.teams t on t.id=m.team_id
 where b.auth_user_id=auth.uid() and b.event_id=p_event and p.status='checked_in');
end $$;

revoke all on function public.is_event_admin(uuid),public.get_staff_dashboard(uuid),public.manage_teams(uuid,text,integer,jsonb),public.get_my_team(uuid) from public,anon;
grant execute on function public.is_event_admin(uuid),public.get_staff_dashboard(uuid),public.manage_teams(uuid,text,integer,jsonb),public.get_my_team(uuid) to authenticated;
revoke all on function public.staff_check_in(uuid,uuid,text,boolean) from public,anon,authenticated;
grant execute on function public.staff_check_in(uuid,uuid,text,boolean) to service_role;
