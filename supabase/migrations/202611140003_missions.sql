alter table public.events add column game_started_at timestamptz,
 add column game_mode text not null default 'active' check(game_mode in ('active','quiet')),
 add column game_version integer not null default 0,
 add column game_paused_at timestamptz,
 add column target_energy integer;

create table public.missions(
 id uuid primary key default gen_random_uuid(),event_id uuid not null references public.events,
 code integer not null check(code between 1 and 5),title text not null,instructions text not null,
 max_points integer not null check(max_points>0),rubric jsonb not null default '[]',
 unique(event_id,code),unique(id,event_id)
);
create table public.team_operators(
 event_id uuid not null,team_id uuid primary key,participant_id uuid not null,
 foreign key(team_id,event_id) references public.teams(id,event_id),
 foreign key(participant_id,event_id) references public.participants(id,event_id)
);
create table public.mission_reviewers(
 event_id uuid not null,team_id uuid not null,auth_user_id uuid not null references auth.users,
 primary key(team_id,auth_user_id),foreign key(team_id,event_id) references public.teams(id,event_id)
);
create table public.mission_assignments(
 id uuid primary key default gen_random_uuid(),event_id uuid not null,mission_id uuid not null,team_id uuid not null,
 state text not null default 'locked' check(state in ('locked','available','in_progress','submitted','revision_requested','completed')),
 opens_at timestamptz,closes_at timestamptz,paused_at timestamptz,location text not null default '',
 attempt_count integer not null default 0,version integer not null default 0,
 foreign key(mission_id,event_id) references public.missions(id,event_id),
 foreign key(team_id,event_id) references public.teams(id,event_id),unique(mission_id,team_id),unique(id,event_id),
 check((opens_at is null and closes_at is null) or (opens_at is not null and closes_at>opens_at))
);
create table public.mission_submissions(
 id uuid primary key default gen_random_uuid(),event_id uuid not null,assignment_id uuid not null,
 revision_no integer not null,submitted_by uuid not null references auth.users,
 answer jsonb not null,submitted_at timestamptz not null default now(),
 unique(assignment_id,revision_no),unique(id,event_id),
 foreign key(assignment_id,event_id) references public.mission_assignments(id,event_id)
);
create table public.mission_reviews(
 id uuid primary key default gen_random_uuid(),event_id uuid not null,submission_id uuid not null,
 reviewer_id uuid not null references auth.users,decision text not null check(decision in ('approve','revise')),
 scores jsonb not null,note text not null,assisted boolean not null default false,created_at timestamptz not null default now(),
 foreign key(submission_id,event_id) references public.mission_submissions(id,event_id)
);
create table public.mission_completions(
 assignment_id uuid primary key,event_id uuid not null,effective_score integer not null check(effective_score>=0),
 review_id uuid not null references public.mission_reviews,version integer not null default 1,
 foreign key(assignment_id,event_id) references public.mission_assignments(id,event_id)
);
create table public.score_transactions(
 id uuid primary key default gen_random_uuid(),event_id uuid not null,team_id uuid not null,assignment_id uuid not null,
 delta integer not null,reason text not null,actor_id uuid not null references auth.users,created_at timestamptz not null default now(),
 foreign key(team_id,event_id) references public.teams(id,event_id),
 foreign key(assignment_id,event_id) references public.mission_assignments(id,event_id)
);
create table public.care_tasks(
 id uuid primary key default gen_random_uuid(),event_id uuid not null references public.events,description text not null check(length(description) between 3 and 300),
 assignment_id uuid unique,foreign key(assignment_id,event_id) references public.mission_assignments(id,event_id)
);
create table public.game_requests(
 actor_id uuid not null references auth.users,request_id uuid not null,event_id uuid not null references public.events,
 payload_hash text not null,response jsonb not null,primary key(actor_id,request_id)
);
create index assignment_event_team on public.mission_assignments(event_id,team_id);
create index submission_assignment on public.mission_submissions(assignment_id,revision_no desc);
create index ledger_event_team on public.score_transactions(event_id,team_id,created_at desc);

-- Raw game tables are private, including answer/history/ledger data. RPCs whitelist outputs.
do $$ declare t text; begin
 foreach t in array array['missions','team_operators','mission_reviewers','mission_assignments','mission_submissions','mission_reviews','mission_completions','score_transactions','care_tasks','game_requests'] loop
 execute format('alter table public.%I enable row level security',t);
 execute format('revoke all on public.%I from anon,authenticated',t);
 execute format('grant all on public.%I to service_role',t);
 end loop;
end $$;

create function public.can_review_team(p_event uuid,p_team uuid) returns boolean
language sql stable security definer set search_path='' as $$
 select public.is_event_admin(p_event) or exists(
 select 1 from public.mission_reviewers r join public.event_staff s on s.event_id=r.event_id and s.auth_user_id=r.auth_user_id
 where r.event_id=p_event and r.team_id=p_team and r.auth_user_id=auth.uid() and s.active and s.role in ('facilitator','station_guard'))
$$;

create function public.current_game_team(p_event uuid) returns uuid
language sql stable security definer set search_path='' as $$
 select m.team_id from public.participant_bindings b join public.participants p on p.id=b.participant_id
 join public.team_members m on m.participant_id=p.id and m.active
 where b.auth_user_id=auth.uid() and b.event_id=p_event and p.status='checked_in'
$$;

-- Public game entry point: one transaction, event lock first, authorization before replay.
create function public.game_command(p_event uuid,p_action text,p_request uuid,p_version integer,p_payload jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare e public.events;a public.mission_assignments;m public.missions;s public.mission_submissions;
 v_actor uuid:=auth.uid();v_team uuid;v_id uuid;v_old integer;v_points integer:=0;v_hash text;v_saved public.game_requests;
 v_result jsonb;v_reason text:=trim(coalesce(p_payload->>'note',''));v_item jsonb;v_num numeric;v_assisted boolean:=coalesce((p_payload->>'assisted')::boolean,false);
 v_now timestamptz:=clock_timestamp();v_duration integer;v_decision text;v_answer jsonb;v_participant uuid;
begin
 if v_actor is null or p_request is null or jsonb_typeof(p_payload)<>'object' then raise exception 'FORBIDDEN';end if;
 if p_payload is null or octet_length(p_payload::text)>16384 then raise exception 'VALIDATION_ERROR';end if;
 select * into e from public.events where id=p_event for update;
 if not found then raise exception 'FORBIDDEN';end if;
 -- Refresh authoritative time after lock acquisition; client clocks never decide acceptance.
 v_now:=clock_timestamp();
 if p_action in ('start','submit','claim','review','correct','open','reopen','close') then
   select * into a from public.mission_assignments where id=(p_payload->>'assignmentId')::uuid and event_id=p_event for update;
   if not found then raise exception 'FORBIDDEN';end if;
   v_team:=a.team_id;
   select * into m from public.missions where id=a.mission_id;
 end if;
 if p_action in ('start','submit','claim') then
   if v_team is distinct from public.current_game_team(p_event) or not exists(
     select 1 from public.team_operators o join public.participant_bindings b on b.participant_id=o.participant_id
     where o.team_id=v_team and o.event_id=p_event and b.auth_user_id=v_actor
   ) then raise exception 'OPERATOR_REQUIRED';end if;
 elsif p_action='review' then
   if not public.can_review_team(p_event,v_team) then raise exception 'FORBIDDEN';end if;
 else
   if not public.is_event_admin(p_event) then raise exception 'FORBIDDEN';end if;
 end if;
 v_hash:=md5(jsonb_build_object('event',p_event,'action',p_action,'version',p_version,'payload',p_payload)::text);
 select * into v_saved from public.game_requests where actor_id=v_actor and request_id=p_request;
 if found then
   if v_saved.payload_hash<>v_hash then raise exception 'IDEMPOTENCY_CONFLICT';end if;
   return v_saved.response;
 end if;
 if e.status<>'live' then raise exception 'EVENT_CLOSED';end if;
 if a.id is not null then
   if p_version is distinct from a.version then raise exception 'VERSION_CONFLICT';end if;
 else
   if p_version is distinct from e.game_version then raise exception 'VERSION_CONFLICT';end if;
 end if;
 if length(v_reason)>1000 then raise exception 'VALIDATION_ERROR';end if;

 if p_action='prepare' then
   if e.game_started_at is not null then raise exception 'GAME_ALREADY_STARTED';end if;
   insert into public.missions(event_id,code,title,instructions,max_points,rubric) values
   (p_event,1,'Kita Punya Kesamaan','Kenali teman satu kelompok. Temukan tiga kesamaan yang tidak hanya berupa identitas umum. Beri kesempatan semua anggota berpartisipasi lewat bicara, tulisan, atau teman pendamping.',30,'[]'),
   (p_event,2,'Pesan Terpisah','Terima kartu informasi dari petugas. Bagikan petunjuk masing-masing dan susun urutan jawaban bersama. Maksimal tiga percobaan; sesudahnya petugas membantu menyelesaikan. Alat dan kunci dipegang petugas, tidak dibagikan lewat aplikasi.',50,'[]'),
   (p_event,3,'Pilihan Sikap','Seorang teman terus sendirian sementara kelompok mengejar waktu permainan. Apa tindakanmu, alasannya, dan bagaimana mengajaknya tanpa memaksa? Diskusikan bersama. Maksimal 1.000 karakter.',40,'[{"key":"action","label":"Tindakan relevan","max":15},{"key":"empathy","label":"Alasan dan empati","max":15},{"key":"inclusion","label":"Diskusi inklusif","max":10}]'),
   (p_event,4,'Jembatan Amanah','Bangun jembatan dari alat standar yang disediakan petugas, lalu uji fungsi bersama. Bagikan peran dan jelaskan strategi. Peserta dapat mengambil peran perancang atau pengarah sesuai kebutuhan.',40,'[{"key":"function","label":"Uji fungsi","max":20},{"key":"roles","label":"Pembagian peran","max":10},{"key":"strategy","label":"Penjelasan strategi","max":10}]'),
   (p_event,5,'Kebaikan yang Menggerakkan','Pilih satu tugas nyata yang tersedia. Lakukan dengan aman dan sesuai kemampuan. Laporkan penyelesaian untuk diperiksa petugas; tidak perlu foto penerima bantuan.',30,'[]')
   on conflict(event_id,code) do nothing;
 elsif p_action='launch' then
   if e.game_started_at is not null then raise exception 'GAME_ALREADY_STARTED';end if;
   if (select count(*) from public.missions where event_id=p_event)<>5 then raise exception 'PREPARE_REQUIRED';end if;
   if not exists(select 1 from public.team_members where event_id=p_event and active) then raise exception 'NO_ACTIVE_TEAMS';end if;
   insert into public.mission_assignments(event_id,mission_id,team_id)
   select p_event,mi.id,t.id from public.missions mi cross join public.teams t where mi.event_id=p_event and t.event_id=p_event
   and exists(select 1 from public.team_members tm join public.participants pp on pp.id=tm.participant_id where tm.team_id=t.id and tm.active and pp.status<>'inactive');
   if not found then raise exception 'NO_ACTIVE_TEAMS';end if;
   update public.events set game_started_at=v_now,target_energy=ceil(0.7*190*(select count(distinct team_id) from public.mission_assignments where event_id=p_event))::integer where id=p_event;
 elsif p_action='operator' then
   v_team:=(p_payload->>'teamId')::uuid;v_participant:=nullif(p_payload->>'participantId','')::uuid;
   if length(v_reason)<3 then raise exception 'REASON_REQUIRED';end if;
   if not exists(select 1 from public.teams where id=v_team and event_id=p_event) then raise exception 'FORBIDDEN';end if;
   if v_participant is not null and not exists(select 1 from public.team_members tm join public.participants pp on pp.id=tm.participant_id
      join public.participant_bindings b on b.participant_id=pp.id where tm.team_id=v_team and tm.active and pp.id=v_participant and pp.status='checked_in') then raise exception 'OPERATOR_NOT_ELIGIBLE';end if;
   delete from public.team_operators where team_id=v_team;
   if v_participant is not null then insert into public.team_operators values(p_event,v_team,v_participant);end if;
 elsif p_action='reviewer' then
   v_team:=(p_payload->>'teamId')::uuid;
   if length(v_reason)<3 then raise exception 'REASON_REQUIRED';end if;
   if not exists(select 1 from public.teams where id=v_team and event_id=p_event) then raise exception 'FORBIDDEN';end if;
   delete from public.mission_reviewers where team_id=v_team;
   if nullif(p_payload->>'userId','') is not null then
     if not exists(select 1 from public.event_staff where event_id=p_event and auth_user_id=(p_payload->>'userId')::uuid and active and role in ('facilitator','station_guard')) then raise exception 'FORBIDDEN';end if;
     insert into public.mission_reviewers values(p_event,v_team,(p_payload->>'userId')::uuid);
   end if;
 elsif p_action in ('open','reopen') then
   if e.game_started_at is null then raise exception 'PREPARE_REQUIRED';end if;
   if e.game_mode='quiet' then raise exception 'GAME_PAUSED';end if;
   if a.state in ('submitted','completed') then raise exception 'INVALID_STATE';end if;
   if length(v_reason)<3 then raise exception 'REASON_REQUIRED';end if;
   if p_action='open' and a.state<>'locked' then raise exception 'INVALID_STATE';end if;
   v_duration:=(p_payload->>'minutes')::integer;
   if v_duration is null or v_duration<1 or v_duration>120 or length(coalesce(p_payload->>'location',''))>120 then raise exception 'VALIDATION_ERROR';end if;
   if exists(select 1 from public.mission_assignments where team_id=v_team and id<>a.id and state in ('available','in_progress','revision_requested') and closes_at>v_now) then raise exception 'TEAM_BUSY';end if;
   update public.mission_assignments set opens_at=v_now,closes_at=v_now+make_interval(mins=>v_duration),paused_at=null,location=coalesce(p_payload->>'location',''),state=case when state='locked' then 'available' else state end where id=a.id;
 elsif p_action='close' then
   if length(v_reason)<3 then raise exception 'REASON_REQUIRED';end if;
   if a.state not in ('available','in_progress','revision_requested') then raise exception 'INVALID_STATE';end if;
   update public.mission_assignments set closes_at=greatest(opens_at+interval '1 microsecond',v_now),paused_at=null where id=a.id;
 elsif p_action='mode' then
   if length(v_reason)<3 or (p_payload->>'mode') not in ('active','quiet') or p_payload->>'mode' is null then raise exception 'VALIDATION_ERROR';end if;
   if p_payload->>'mode'<>e.game_mode then
     if p_payload->>'mode'='quiet' then
       update public.mission_assignments set paused_at=v_now,version=version+1 where event_id=p_event and state in ('available','in_progress','revision_requested') and closes_at>v_now;
     else
       update public.mission_assignments set closes_at=closes_at+(v_now-paused_at),paused_at=null,version=version+1 where event_id=p_event and paused_at is not null;
     end if;
     update public.events set game_mode=p_payload->>'mode',game_paused_at=case when p_payload->>'mode'='quiet' then v_now else null end where id=p_event;
   end if;
 elsif p_action='care_task' then
   if length(trim(coalesce(p_payload->>'description','')))<3 or length(p_payload->>'description')>300 then raise exception 'VALIDATION_ERROR';end if;
   insert into public.care_tasks(event_id,description) values(p_event,trim(p_payload->>'description'));
 elsif p_action in ('start','submit','claim') then
   if e.game_mode='quiet' then raise exception 'GAME_PAUSED';end if;
   if a.state='locked' or a.opens_at is null or a.opens_at>v_now then raise exception 'MISSION_NOT_OPEN';end if;
   if a.closes_at<v_now then raise exception 'MISSION_EXPIRED';end if;
   if p_action='start' then
     if a.state not in ('available','revision_requested') then raise exception 'INVALID_STATE';end if;
     if m.code=2 and a.attempt_count>=3 then raise exception 'ASSISTANCE_REQUIRED';end if;
     update public.mission_assignments set state='in_progress' where id=a.id;
   elsif p_action='claim' then
     if m.code<>5 or a.state<>'in_progress' then raise exception 'INVALID_STATE';end if;
     if exists(select 1 from public.care_tasks where assignment_id=a.id) then raise exception 'TASK_ALREADY_CLAIMED';end if;
     update public.care_tasks set assignment_id=a.id where id=(p_payload->>'taskId')::uuid and event_id=p_event and assignment_id is null;
     if not found then raise exception 'TASK_TAKEN';end if;
   else
     if a.state<>'in_progress' then raise exception 'INVALID_STATE';end if;
     v_answer:=p_payload->'answer';
     if jsonb_typeof(v_answer) is distinct from 'object' then raise exception 'VALIDATION_ERROR';end if;
     if m.code=1 then
       if jsonb_typeof(v_answer->'similarities') is distinct from 'array' or jsonb_typeof(v_answer->'members') is distinct from 'array' then raise exception 'VALIDATION_ERROR';end if;
       if jsonb_array_length(v_answer->'similarities')<>3 or jsonb_array_length(v_answer->'members')<1 or jsonb_array_length(v_answer->'members')>20 then raise exception 'VALIDATION_ERROR';end if;
       if (select count(distinct lower(trim(value))) from jsonb_array_elements_text(v_answer->'similarities'))<>3 then raise exception 'VALIDATION_ERROR';end if;
       for v_item in select value from jsonb_array_elements(v_answer->'similarities') loop
         if jsonb_typeof(v_item)<>'string' or length(trim(v_item#>>'{}')) not between 1 and 200 then raise exception 'VALIDATION_ERROR';end if;
       end loop;
       if (select count(distinct value) from jsonb_array_elements(v_answer->'members'))<>jsonb_array_length(v_answer->'members') then raise exception 'VALIDATION_ERROR';end if;
       for v_item in select value from jsonb_array_elements(v_answer->'members') loop
         if not exists(select 1 from public.team_members tm join public.participants pp on pp.id=tm.participant_id where tm.team_id=v_team and tm.active and pp.status<>'inactive' and pp.id=(v_item#>>'{}')::uuid) then raise exception 'VALIDATION_ERROR';end if;
       end loop;
       v_answer:=jsonb_build_object('similarities',v_answer->'similarities','members',v_answer->'members');
     else
       if jsonb_typeof(v_answer->'text') is distinct from 'string' or length(trim(v_answer->>'text')) not between 1 and 1000 then raise exception 'VALIDATION_ERROR';end if;
       if m.code=5 and not exists(select 1 from public.care_tasks where assignment_id=a.id and id=(v_answer->>'taskId')::uuid) then raise exception 'TASK_REQUIRED';end if;
       v_answer:=jsonb_build_object('text',trim(v_answer->>'text'))||case when m.code=5 then jsonb_build_object('taskId',v_answer->'taskId') else '{}'::jsonb end;
     end if;
     if m.code=2 and a.attempt_count>=3 then raise exception 'ASSISTANCE_REQUIRED';end if;
     insert into public.mission_submissions(event_id,assignment_id,revision_no,submitted_by,answer,submitted_at)
     values(p_event,a.id,a.attempt_count+1,v_actor,v_answer,v_now) returning id into v_id;
     update public.mission_assignments set state='submitted',attempt_count=attempt_count+1 where id=a.id;
   end if;
 elsif p_action='review' then
   select * into s from public.mission_submissions where assignment_id=a.id order by revision_no desc limit 1;
   if not found or s.id is distinct from (p_payload->>'submissionId')::uuid then raise exception 'VERSION_CONFLICT';end if;
   v_decision:=p_payload->>'decision';
   if v_decision is null or v_decision not in ('approve','revise') then raise exception 'VALIDATION_ERROR';end if;
   if a.state<>'submitted' and not (m.code=2 and a.attempt_count=3 and a.state='revision_requested' and v_decision='approve' and v_assisted) then raise exception 'INVALID_STATE';end if;
   if (v_decision='revise' or v_assisted) and length(v_reason)<3 then raise exception 'REASON_REQUIRED';end if;
   if v_assisted and (m.code<>2 or a.attempt_count<>3) then raise exception 'VALIDATION_ERROR';end if;
   if v_decision='approve' then
     if (p_payload->>'observed')::boolean is distinct from true then raise exception 'OBSERVATION_REQUIRED';end if;
     if jsonb_typeof(p_payload->'scores') is distinct from 'object' then raise exception 'VALIDATION_ERROR';end if;
     if jsonb_array_length(m.rubric)=0 then
       if (select count(*) from jsonb_object_keys(p_payload->'scores'))<>0 then raise exception 'INVALID_SCORE';end if;
       v_points:=m.max_points;
     else
       if (select count(*) from jsonb_object_keys(p_payload->'scores'))<>jsonb_array_length(m.rubric) then raise exception 'INVALID_SCORE';end if;
       for v_item in select value from jsonb_array_elements(m.rubric) loop
         if jsonb_typeof(p_payload->'scores'->(v_item->>'key')) is distinct from 'number' then raise exception 'INVALID_SCORE';end if;
         v_num:=(p_payload->'scores'->>(v_item->>'key'))::numeric;
         if v_num<>trunc(v_num) or v_num<0 or v_num>(v_item->>'max')::integer then raise exception 'INVALID_SCORE';end if;
         v_points:=v_points+v_num::integer;
       end loop;
     end if;
   end if;
   insert into public.mission_reviews(event_id,submission_id,reviewer_id,decision,scores,note,assisted)
   values(p_event,s.id,v_actor,v_decision,case when v_decision='approve' then p_payload->'scores' else '{}'::jsonb end,v_reason,v_assisted) returning id into v_id;
   if v_decision='approve' then
     insert into public.mission_completions(assignment_id,event_id,effective_score,review_id) values(a.id,p_event,v_points,v_id);
     insert into public.score_transactions(event_id,team_id,assignment_id,delta,reason,actor_id) values(p_event,v_team,a.id,v_points,'Validasi misi',v_actor);
     update public.mission_assignments set state='completed',paused_at=null where id=a.id;
   else
     update public.mission_assignments set state='revision_requested',paused_at=case when e.game_mode='quiet' and a.closes_at>e.game_paused_at then e.game_paused_at else paused_at end where id=a.id;
   end if;
 elsif p_action='correct' then
   if length(v_reason)<3 then raise exception 'REASON_REQUIRED';end if;
   if jsonb_typeof(p_payload->'score') is distinct from 'number' then raise exception 'INVALID_SCORE';end if;
   v_num:=(p_payload->>'score')::numeric;
   if v_num<>trunc(v_num) or v_num<0 or v_num>m.max_points then raise exception 'INVALID_SCORE';end if;
   select effective_score into v_old from public.mission_completions where assignment_id=a.id for update;
   if not found then raise exception 'INVALID_STATE';end if;
   update public.mission_completions set effective_score=v_num::integer,version=version+1 where assignment_id=a.id;
   insert into public.score_transactions(event_id,team_id,assignment_id,delta,reason,actor_id) values(p_event,v_team,a.id,v_num::integer-v_old,v_reason,v_actor);
 else raise exception 'INVALID_ACTION';
 end if;
 if a.id is not null then update public.mission_assignments set version=version+1 where id=a.id;end if;
 update public.events set game_version=game_version+1 where id=p_event;
 insert into public.audit_logs(event_id,actor_id,action,target_id,safe_metadata) values(p_event,v_actor,'game.'||p_action,coalesce(a.id,v_team),jsonb_build_object('note',v_reason));
 v_result:=jsonb_build_object('ok',true,'submissionId',case when p_action='submit' then v_id else null end);
 insert into public.game_requests values(v_actor,p_request,p_event,v_hash,v_result);
 return v_result;
end $$;

create function public.get_game_snapshot(p_event uuid,p_staff boolean default false) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare v_admin boolean:=public.is_event_admin(p_event);v_team uuid;v_result jsonb;
begin
 if auth.uid() is null then raise exception 'FORBIDDEN';end if;
 if p_staff then
   if not v_admin and not exists(select 1 from public.mission_reviewers r where r.event_id=p_event and public.can_review_team(p_event,r.team_id)) then raise exception 'FORBIDDEN';end if;
 else
   v_team:=public.current_game_team(p_event);
   if v_team is null then raise exception 'CHECK_IN_AND_TEAM_REQUIRED';end if;
 end if;
 select jsonb_build_object(
  'isAdmin',p_staff and v_admin,'serverTime',statement_timestamp(),'gameVersion',e.game_version,'startedAt',e.game_started_at,'mode',e.game_mode,
  'target',case when p_staff or e.game_mode='active' then e.target_energy else null end,
  'total',case when p_staff or e.game_mode='active' then (select coalesce(sum(delta),0) from public.score_transactions where event_id=p_event) else null end,
  'missions',coalesce((select jsonb_agg(jsonb_build_object('id',id,'code',code,'title',title,'instructions',instructions,'maxPoints',max_points,'rubric',rubric) order by code) from public.missions where event_id=p_event),'[]'::jsonb),
  'teams',coalesce((select jsonb_agg(jsonb_build_object(
    'id',t.id,'name',t.companion_name||case when t.label='' then '' else ' · '||t.label end,
    'operatorId',(select participant_id from public.team_operators where team_id=t.id),
    'reviewerId',(select auth_user_id from public.mission_reviewers where team_id=t.id limit 1),
    'canSubmit',not p_staff and exists(select 1 from public.team_operators o join public.participant_bindings b on b.participant_id=o.participant_id join public.participants p on p.id=o.participant_id join public.team_members tm on tm.team_id=o.team_id and tm.participant_id=o.participant_id and tm.active where o.team_id=t.id and b.auth_user_id=auth.uid() and p.status='checked_in'),
    'score',case when p_staff or e.game_mode='active' then (select coalesce(sum(delta),0) from public.score_transactions where team_id=t.id) else null end,
    'members',coalesce((select jsonb_agg(jsonb_build_object('id',p.id,'nickname',p.nickname,'checkedIn',p.status='checked_in','hasAccount',exists(select 1 from public.participant_bindings b where b.participant_id=p.id))) from public.team_members tm join public.participants p on p.id=tm.participant_id where tm.team_id=t.id and tm.active and p.status<>'inactive'),'[]'::jsonb)
  ) order by t.companion_name,t.label) from public.teams t where t.event_id=p_event and (case when p_staff then public.can_review_team(p_event,t.id) else t.id=v_team end)),'[]'::jsonb),
  'assignments',coalesce((select jsonb_agg(jsonb_build_object(
    'id',a.id,'missionId',a.mission_id,'teamId',a.team_id,'version',a.version,'attempts',a.attempt_count,
    'state',case when a.state in ('available','in_progress','revision_requested') and a.paused_at is null and a.closes_at<statement_timestamp() then 'expired' else a.state end,
    'opensAt',a.opens_at,'closesAt',a.closes_at,'pausedAt',a.paused_at,'location',a.location,
    'score',case when p_staff or e.game_mode='active' then (select effective_score from public.mission_completions c where c.assignment_id=a.id) else null end,
    'submissions',coalesce((select jsonb_agg(jsonb_build_object('id',s.id,'revision',s.revision_no,'answer',s.answer,'submittedAt',s.submitted_at,
      'reviews',coalesce((select jsonb_agg(jsonb_build_object('decision',r.decision,'scores',r.scores,'note',r.note,'assisted',r.assisted,'createdAt',r.created_at) order by r.created_at) from public.mission_reviews r where r.submission_id=s.id),'[]'::jsonb)) order by s.revision_no) from public.mission_submissions s where s.assignment_id=a.id),'[]'::jsonb)
  ) order by a.team_id,m.code) from public.mission_assignments a join public.missions m on m.id=a.mission_id where a.event_id=p_event and (case when p_staff then public.can_review_team(p_event,a.team_id) else a.team_id=v_team end)),'[]'::jsonb),
  'tasks',coalesce((select jsonb_agg(jsonb_build_object('id',c.id,'description',c.description,'assignmentId',c.assignment_id)) from public.care_tasks c where c.event_id=p_event),'[]'::jsonb),
  'reviewers',case when p_staff and v_admin then coalesce((select jsonb_agg(distinct jsonb_build_object('id',s.auth_user_id,'email',u.email)) from public.event_staff s join auth.users u on u.id=s.auth_user_id where s.event_id=p_event and s.active and s.role in ('facilitator','station_guard')),'[]'::jsonb) else '[]'::jsonb end,
  'ledger',case when not p_staff and e.game_mode='quiet' then '[]'::jsonb else coalesce((select jsonb_agg(row_to_json(l)) from (
    select st.id,st.team_id as "teamId",st.assignment_id as "assignmentId",st.delta,st.reason,st.created_at as "createdAt"
    from public.score_transactions st where st.event_id=p_event and (case when p_staff then public.can_review_team(p_event,st.team_id) else st.team_id=v_team end)
    order by st.created_at desc,st.id limit 200) l),'[]'::jsonb) end
 ) into v_result from public.events e where e.id=p_event;
 return v_result;
end $$;

-- Target/team set is frozen at launch. Moving an operator invalidates the role immediately.
create function public.guard_game_roster() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if tg_table_name='teams' then
   if exists(select 1 from public.events where id=coalesce(new.event_id,old.event_id) and game_started_at is not null) then raise exception 'GAME_ROSTER_LOCKED';end if;
 else
   if tg_op<>'DELETE' and new.active and exists(select 1 from public.events where id=new.event_id and game_started_at is not null)
     and not exists(select 1 from public.mission_assignments where team_id=new.team_id) then raise exception 'GAME_ROSTER_LOCKED';end if;
   if tg_op='DELETE' or (tg_op='UPDATE' and old.active and not new.active) then delete from public.team_operators where participant_id=old.participant_id and team_id=old.team_id;end if;
 end if;
 if tg_op='DELETE' then return old;end if;return new;
end $$;
create trigger lock_game_teams before insert or update or delete on public.teams for each row execute function public.guard_game_roster();
create trigger revoke_moved_operator before insert or update or delete on public.team_members for each row execute function public.guard_game_roster();
revoke all on function public.guard_game_roster() from public,anon,authenticated;
revoke all on function public.can_review_team(uuid,uuid),public.current_game_team(uuid),public.game_command(uuid,text,uuid,integer,jsonb),public.get_game_snapshot(uuid,boolean) from public,anon;
grant execute on function public.can_review_team(uuid,uuid),public.current_game_team(uuid),public.game_command(uuid,text,uuid,integer,jsonb),public.get_game_snapshot(uuid,boolean) to authenticated;
