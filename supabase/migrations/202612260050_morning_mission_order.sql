-- NULL marks a mission from the original rundown.
alter table public.missions add column activity text
  check (activity in ('knowledge','bridge','care','trail'));

create or replace function public.apply_mission_activity_content()
returns trigger language plpgsql security definer set search_path = '' as $$
declare c record;
begin
  if new.code = 1 then return new; end if;
  new.activity := (array['knowledge','bridge','care','trail'])[new.code-1];
  if new.activity = 'trail' then
    new.title := 'Jejak Pesan Terpisah';
    new.instructions := 'Jelajahi empat pos bersama kelompok. Pesan muncul otomatis saat GPS mendeteksi kalian sudah sampai. Ikuti rute pulang ke majlis lalu susun keempat pesan.';
    new.rubric := '[]';
  else
    select * into c from public.mission_activity_content(new.code+1);
    new.title := c.title;
    new.instructions := c.instructions;
    new.rubric := c.rubric;
  end if;
  new.max_points := (array[40,40,30,50])[new.code-1];
  return new;
end;
$$;

-- A prepared event can adopt the morning rundown until its game has started.
with next_content as (
  select code, activity, max_points, c.*
  from (values (2,'knowledge',40),(3,'bridge',40),(4,'care',30)) v(code,activity,max_points)
  cross join lateral public.mission_activity_content(code+1) c
  union all
  select 5,'trail',50,'Jejak Pesan Terpisah',
    'Jelajahi empat pos bersama kelompok. Pesan muncul otomatis saat GPS mendeteksi kalian sudah sampai. Ikuti rute pulang ke majlis lalu susun keempat pesan.',
    '[]'::jsonb
)
update public.missions m
set activity=c.activity,title=c.title,instructions=c.instructions,max_points=c.max_points,rubric=c.rubric
from next_content c, public.events e
where m.event_id=e.id and m.code=c.code and e.game_started_at is null and e.status in ('draft','live')
  and not exists(select 1 from public.mission_assignments a where a.event_id=e.id);

create or replace function public.seed_self_care_tasks()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if exists(select 1 from public.missions where id=new.mission_id and coalesce(activity='care',code=5)) then
    perform public.ensure_activity_care_tasks(new.event_id);
  end if;
  return new;
end;
$$;

-- The shared game command uses activity to recognize cleanup in either rundown.
create or replace function public.game_command_before_sequence(p_event uuid,p_action text,p_request uuid,p_version integer,p_payload jsonb)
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

     update public.mission_assignments set state='in_progress' where id=a.id;
   elsif p_action='claim' then
     if not coalesce(m.activity='care',m.code=5) or a.state<>'in_progress' then raise exception 'INVALID_STATE';end if;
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
       if coalesce(m.activity='care',m.code=5) and not exists(select 1 from public.care_tasks where assignment_id=a.id and id=(v_answer->>'taskId')::uuid) then raise exception 'TASK_REQUIRED';end if;
       v_answer:=jsonb_build_object('text',trim(v_answer->>'text'))||case when coalesce(m.activity='care',m.code=5) then jsonb_build_object('taskId',v_answer->'taskId') else '{}'::jsonb end;
     end if;

     insert into public.mission_submissions(event_id,assignment_id,revision_no,submitted_by,answer,submitted_at)
     values(p_event,a.id,a.attempt_count+1,v_actor,v_answer,v_now) returning id into v_id;
     update public.mission_assignments set state='submitted',attempt_count=attempt_count+1 where id=a.id;
   end if;
 elsif p_action='review' then
   select * into s from public.mission_submissions where assignment_id=a.id order by revision_no desc limit 1;
   if not found or s.id is distinct from (p_payload->>'submissionId')::uuid then raise exception 'VERSION_CONFLICT';end if;
   v_decision:=p_payload->>'decision';
   if v_decision is null or v_decision not in ('approve','revise') then raise exception 'VALIDATION_ERROR';end if;
   if a.state<>'submitted' and not (m.activity is null and m.code=2 and a.attempt_count=3 and a.state='revision_requested' and v_decision='approve' and v_assisted) then raise exception 'INVALID_STATE';end if;
   if (v_decision='revise' or v_assisted) and length(v_reason)<3 then raise exception 'REASON_REQUIRED';end if;
   if v_assisted and (m.activity is not null or m.code<>2 or a.attempt_count<>3) then raise exception 'VALIDATION_ERROR';end if;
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
