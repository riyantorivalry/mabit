-- Finale content lives outside public.events: unreleased messages and override reasons are private.
create table public.event_finales(
 event_id uuid primary key references public.events,version integer not null default 0,
 puzzle_started_at timestamptz,puzzle_completed_at timestamptz,
 board_order uuid[] not null default '{}',
 puzzle_message text not null default 'Langkah kecil terasa lebih ringan ketika dijalani bersama. Kita saling mendengar, menjaga amanah, berbagi kebaikan, dan bertumbuh dalam hangatnya ukhuwah.',
 capsule_message text not null default 'Terima kasih sudah hadir dan bertumbuh bersama. Bawa pulang satu kebiasaan baik, jaga teman seperjalananmu, dan teruskan kebaikan kecil dari malam ini.',
 capsule_unlocked_at timestamptz,capsule_expires_at timestamptz,override_reason text,
 check(length(capsule_message) between 3 and 2000)
);
create table public.finale_fragments(
 id uuid primary key default gen_random_uuid(),event_id uuid not null,team_id uuid not null,
 sequence integer not null check(sequence>0),body text not null,
 issued_at timestamptz,fallback_reason text,
 foreign key(team_id,event_id) references public.teams(id,event_id),
 unique(event_id,sequence),unique(event_id,team_id)
);
create table public.capsule_awards(
 participant_id uuid primary key,event_id uuid not null,
 nickname text not null,team_name text not null,event_title text not null,
 completed_missions integer not null check(completed_missions between 0 and 5),
 badge text not null default 'Sahabat Seperjalanan',issued_at timestamptz not null default now(),
 foreign key(participant_id,event_id) references public.participants(id,event_id)
);
create table public.survey_responses(
 participant_id uuid primary key,event_id uuid not null,made_friend boolean not null,
 favorite text not null check(length(trim(favorite)) between 1 and 500),
 improvement text not null default '' check(length(improvement)<=1000),updated_at timestamptz not null default now(),
 foreign key(participant_id,event_id) references public.participants(id,event_id)
);
create table public.finale_requests(
 actor_id uuid not null references auth.users,request_id uuid not null,event_id uuid not null references public.events,
 payload_hash text not null,response jsonb not null,primary key(actor_id,request_id)
);
do $$ declare t text;begin
 foreach t in array array['event_finales','finale_fragments','capsule_awards','survey_responses','finale_requests'] loop
 execute format('alter table public.%I enable row level security',t);
 execute format('revoke all on public.%I from anon,authenticated',t);
 execute format('grant all on public.%I to service_role',t);
 end loop;
end $$;

-- One-time card snapshots; late checked-in participants can claim their own award too.
create function public.issue_capsule_award(p_event uuid,p_participant uuid) returns void
language sql security definer set search_path='' as $$
 insert into public.capsule_awards(participant_id,event_id,nickname,team_name,event_title,completed_missions)
 select p.id,p.event_id,p.nickname,coalesce(t.companion_name||case when t.label='' then '' else ' · '||t.label end,'Sahabat Jejak Sahabat'),e.title,
 (select count(*)::integer from public.mission_assignments a where a.team_id=t.id and a.state='completed')
 from public.participants p join public.events e on e.id=p.event_id
 left join public.team_members tm on tm.participant_id=p.id and tm.active
 left join public.teams t on t.id=tm.team_id
 where p.event_id=p_event and (p_participant is null or p.id=p_participant) and (p.status='checked_in' or p.checked_in_at is not null)
 on conflict(participant_id) do nothing
$$;
revoke all on function public.issue_capsule_award(uuid,uuid) from public,anon,authenticated;

create function public.finale_command(p_event uuid,p_action text,p_request uuid,p_version integer,p_payload jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare e public.events;f public.event_finales;r public.finale_requests;v_actor uuid:=auth.uid();v_admin boolean:=public.is_event_admin(p_event);
 v_team uuid;v_participant uuid;v_note text:=trim(coalesce(p_payload->>'note',''));v_hash text;v_order uuid[];v_expected uuid[];
 v_result jsonb;v_total bigint;v_count integer;v_words text[];v_length integer;v_i integer;v_from integer;v_to integer;v_t record;
begin
 if v_actor is null or p_request is null then raise exception 'FORBIDDEN';end if;
 if p_payload is null or jsonb_typeof(p_payload)<>'object' or octet_length(p_payload::text)>16384 or length(v_note)>1000 then raise exception 'VALIDATION_ERROR';end if;
 -- Same lock order as game_command, so a correction cannot race capsule eligibility.
 select * into e from public.events where id=p_event for update;
 if not found then raise exception 'FORBIDDEN';end if;
 if p_action in ('claim_capsule','survey') then
   select p.id into v_participant from public.participant_bindings b join public.participants p on p.id=b.participant_id
   where b.event_id=p_event and b.auth_user_id=v_actor and (p.status='checked_in' or p.checked_in_at is not null);
   if v_participant is null then raise exception 'CHECK_IN_REQUIRED';end if;
 elsif p_action='issue' and not v_admin then
   v_team:=public.current_game_team(p_event);
   if v_team is null or v_team is distinct from (p_payload->>'teamId')::uuid then raise exception 'FORBIDDEN';end if;
 else
   if not v_admin then raise exception 'FORBIDDEN';end if;
 end if;
 v_hash:=md5(jsonb_build_object('event',p_event,'action',p_action,'version',p_version,'payload',p_payload)::text);
 select * into r from public.finale_requests where actor_id=v_actor and request_id=p_request;
 if found then
   if r.payload_hash<>v_hash then raise exception 'IDEMPOTENCY_CONFLICT';end if;
   return r.response;
 end if;
 if e.status not in ('live','finished') then raise exception 'EVENT_CLOSED';end if;
 insert into public.event_finales(event_id) values(p_event) on conflict do nothing;
 select * into f from public.event_finales where event_id=p_event for update;
 if p_action not in ('issue','claim_capsule','survey') and p_version is distinct from f.version then raise exception 'VERSION_CONFLICT';end if;
 if p_action in ('claim_capsule','survey') then
   if f.capsule_unlocked_at is null then raise exception 'CAPSULE_LOCKED';end if;
   if clock_timestamp()>f.capsule_expires_at then raise exception 'CAPSULE_EXPIRED';end if;
 elsif f.capsule_unlocked_at is not null then raise exception 'FINALE_FINISHED';end if;

 if p_action='message' then
   if jsonb_typeof(p_payload->'message') is distinct from 'string' or length(trim(p_payload->>'message')) not between 3 and 2000 then raise exception 'VALIDATION_ERROR';end if;
   update public.event_finales set capsule_message=trim(p_payload->>'message') where event_id=p_event;
 elsif p_action='start_puzzle' then
   if e.game_mode='quiet' then raise exception 'GAME_PAUSED';end if;
   if e.game_started_at is null then raise exception 'GAME_NOT_STARTED';end if;
   if f.puzzle_started_at is not null then raise exception 'PUZZLE_ALREADY_STARTED';end if;
   select count(distinct team_id) into v_count from public.mission_assignments where event_id=p_event;
   v_words:=regexp_split_to_array(f.puzzle_message,'\s+');v_length:=array_length(v_words,1);
   if v_count<1 or v_count>v_length then raise exception 'INVALID_PUZZLE';end if;
   v_i:=0;
   for v_t in select t.id from public.teams t where t.event_id=p_event and exists(select 1 from public.mission_assignments a where a.team_id=t.id) order by t.companion_name,t.label,t.id loop
     v_from:=floor(v_i::numeric*v_length/v_count)::integer+1;v_i:=v_i+1;v_to:=floor(v_i::numeric*v_length/v_count)::integer;
     insert into public.finale_fragments(event_id,team_id,sequence,body) values(p_event,v_t.id,v_i,array_to_string(v_words[v_from:v_to],' '));
   end loop;
   select array_agg(id order by random()) into v_order from public.finale_fragments where event_id=p_event;
   select array_agg(id order by sequence) into v_expected from public.finale_fragments where event_id=p_event;
   -- Ensure >1 groups begin with an unsolved board, even if shuffle picks the solution.
   if v_count>1 and v_order=v_expected then v_order:=v_order[2:v_count]||v_order[1:1];end if;
   update public.event_finales set puzzle_started_at=clock_timestamp(),board_order=v_order where event_id=p_event;
 elsif p_action='issue' then
   if e.game_mode='quiet' then raise exception 'GAME_PAUSED';end if;
   if f.puzzle_started_at is null or f.puzzle_completed_at is not null then raise exception 'INVALID_STATE';end if;
   v_team:=(p_payload->>'teamId')::uuid;
   if not exists(select 1 from public.finale_fragments where event_id=p_event and team_id=v_team) then raise exception 'FORBIDDEN';end if;
   select count(*) into v_count from public.mission_assignments where event_id=p_event and team_id=v_team and state='completed';
   if v_count<>5 and (not v_admin or length(v_note)<10) then raise exception 'FALLBACK_REASON_REQUIRED';end if;
   update public.finale_fragments set issued_at=clock_timestamp(),fallback_reason=case when v_count<>5 then v_note else null end
   where event_id=p_event and team_id=v_team and issued_at is null;
 elsif p_action='order' then
   if e.game_mode='quiet' then raise exception 'GAME_PAUSED';end if;
   if f.puzzle_started_at is null or f.puzzle_completed_at is not null then raise exception 'INVALID_STATE';end if;
   if jsonb_typeof(p_payload->'fragmentIds') is distinct from 'array' then raise exception 'VALIDATION_ERROR';end if;
   select array_agg(value::uuid order by ord) into v_order from jsonb_array_elements_text(p_payload->'fragmentIds') with ordinality as j(value,ord);
   select count(*) into v_count from public.finale_fragments where event_id=p_event;
   if coalesce(array_length(v_order,1),0)<>v_count or (select count(distinct u.fragment_id) from unnest(v_order) as u(fragment_id))<>v_count
   or exists(select 1 from unnest(v_order) as u(fragment_id) where not exists(select 1 from public.finale_fragments ff where ff.event_id=p_event and ff.id=u.fragment_id)) then raise exception 'INVALID_PUZZLE_ORDER';end if;
   update public.event_finales set board_order=v_order where event_id=p_event;
 elsif p_action='complete_puzzle' then
   if e.game_mode='quiet' then raise exception 'GAME_PAUSED';end if;
   if f.puzzle_started_at is null or f.puzzle_completed_at is not null then raise exception 'INVALID_STATE';end if;
   if exists(select 1 from public.finale_fragments where event_id=p_event and issued_at is null) then raise exception 'FRAGMENTS_MISSING';end if;
   select array_agg(id order by sequence) into v_expected from public.finale_fragments where event_id=p_event;
   if f.board_order is distinct from v_expected then raise exception 'PUZZLE_NOT_SOLVED';end if;
   update public.event_finales set puzzle_completed_at=clock_timestamp() where event_id=p_event;
 elsif p_action='unlock' then
   if e.game_started_at is null or e.target_energy is null or e.target_energy<1 then raise exception 'GAME_NOT_STARTED';end if;
   -- Reconcile all completion values with their ledger, including unexpected orphan entries.
   if exists(select 1 from public.mission_completions c where c.event_id=p_event and c.effective_score<>(select coalesce(sum(delta),0) from public.score_transactions st where st.assignment_id=c.assignment_id))
    or exists(select 1 from public.score_transactions st where st.event_id=p_event and not exists(select 1 from public.mission_completions c where c.assignment_id=st.assignment_id)) then raise exception 'SCORE_RECONCILIATION_REQUIRED';end if;
   select coalesce(sum(delta),0) into v_total from public.score_transactions where event_id=p_event;
   if (f.puzzle_completed_at is null or v_total<e.target_energy) and length(v_note)<10 then raise exception 'UNLOCK_REASON_REQUIRED';end if;
   if coalesce(e.ends_at,clock_timestamp())+interval '30 days'<clock_timestamp() then raise exception 'CAPSULE_EXPIRED';end if;
   update public.event_finales set capsule_unlocked_at=clock_timestamp(),capsule_expires_at=coalesce(e.ends_at,clock_timestamp())+interval '30 days',
    override_reason=case when f.puzzle_completed_at is null or v_total<e.target_energy then v_note else null end where event_id=p_event;
   perform public.issue_capsule_award(p_event,null);
 elsif p_action='claim_capsule' then
   perform public.issue_capsule_award(p_event,v_participant);
 elsif p_action='survey' then
   if jsonb_typeof(p_payload->'madeFriend') is distinct from 'boolean' or jsonb_typeof(p_payload->'favorite') is distinct from 'string'
    or length(trim(p_payload->>'favorite')) not between 1 and 500 or jsonb_typeof(p_payload->'improvement') is distinct from 'string'
    or length(p_payload->>'improvement')>1000 then raise exception 'VALIDATION_ERROR';end if;
   insert into public.survey_responses(participant_id,event_id,made_friend,favorite,improvement)
   values(v_participant,p_event,(p_payload->>'madeFriend')::boolean,trim(p_payload->>'favorite'),trim(p_payload->>'improvement'))
   on conflict(participant_id) do update set made_friend=excluded.made_friend,favorite=excluded.favorite,improvement=excluded.improvement,updated_at=clock_timestamp();
 else raise exception 'INVALID_ACTION';end if;
 if p_action not in ('claim_capsule','survey') then update public.event_finales set version=version+1 where event_id=p_event;end if;
 insert into public.audit_logs(event_id,actor_id,action,target_id,safe_metadata) values(p_event,v_actor,'finale.'||p_action,coalesce(v_team,v_participant),jsonb_build_object('note',v_note));
 v_result:=jsonb_build_object('ok',true);
 insert into public.finale_requests values(v_actor,p_request,p_event,v_hash,v_result);
 return v_result;
end $$;

create function public.get_finale_snapshot(p_event uuid,p_staff boolean default false) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare f public.event_finales;e public.events;v_team uuid;v_total bigint;v_phase text;
begin
 if p_staff then
   if not public.is_event_admin(p_event) then raise exception 'FORBIDDEN';end if;
 else
   v_team:=public.current_game_team(p_event);if v_team is null then raise exception 'CHECK_IN_AND_TEAM_REQUIRED';end if;
 end if;
 select * into e from public.events where id=p_event;if not found then raise exception 'FORBIDDEN';end if;
 select * into f from public.event_finales where event_id=p_event;
 select coalesce(sum(delta),0) into v_total from public.score_transactions where event_id=p_event;
 v_phase:=case when f.capsule_unlocked_at is not null then 'unlocked' when f.puzzle_completed_at is not null and e.target_energy is not null and v_total>=e.target_energy then 'ready' when f.puzzle_started_at is not null then 'puzzle' else 'waiting' end;
 return jsonb_build_object('version',coalesce(f.version,0),'phase',v_phase,'mode',e.game_mode,'startedAt',f.puzzle_started_at,'completedAt',f.puzzle_completed_at,'unlockedAt',f.capsule_unlocked_at,
  'total',case when p_staff or e.game_mode<>'quiet' then v_total else null end,'target',case when p_staff or e.game_mode<>'quiet' then e.target_energy else null end,
  'message',case when p_staff or f.capsule_unlocked_at is not null then coalesce(f.capsule_message,'Terima kasih sudah hadir dan bertumbuh bersama. Bawa pulang satu kebiasaan baik, jaga teman seperjalananmu, dan teruskan kebaikan kecil dari malam ini.') else null end,
  'solution',case when p_staff or f.puzzle_completed_at is not null then f.puzzle_message else null end,
  'overrideReason',case when p_staff then f.override_reason else null end,
  'fragments',coalesce((select jsonb_agg(jsonb_build_object('id',ff.id,'teamId',ff.team_id,'teamName',t.companion_name||case when t.label='' then '' else ' · '||t.label end,
   'body',case when p_staff or ff.issued_at is not null then ff.body else null end,'issued',ff.issued_at is not null,
   'sequence',case when p_staff then ff.sequence else null end,'fallbackReason',case when p_staff then ff.fallback_reason else null end,
   'eligible',(select count(*)=5 from public.mission_assignments a where a.team_id=ff.team_id and a.state='completed')) order by array_position(f.board_order,ff.id))
   from public.finale_fragments ff join public.teams t on t.id=ff.team_id where ff.event_id=p_event and (p_staff or ff.team_id=v_team)),'[]'::jsonb));
end $$;

create function public.get_display_snapshot(p_event uuid) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare e public.events;f public.event_finales;v_total bigint;
begin
 if not exists(select 1 from public.event_staff where event_id=p_event and auth_user_id=auth.uid() and active and role in ('admin','display')) then raise exception 'FORBIDDEN';end if;
 select * into e from public.events where id=p_event;if not found then raise exception 'FORBIDDEN';end if;
 select * into f from public.event_finales where event_id=p_event;
 -- Quiet mode is redacted on the server, not merely concealed by CSS.
 if e.game_mode='quiet' then return jsonb_build_object('title',e.title,'mode','quiet','phase','quiet','serverTime',statement_timestamp(),'total',null,'target',null,'teams','[]'::jsonb,'fragments','[]'::jsonb,'solution',null,'message',null);end if;
 select coalesce(sum(delta),0) into v_total from public.score_transactions where event_id=p_event;
 return jsonb_build_object('title',e.title,'mode','active','serverTime',statement_timestamp(),
 'phase',case when f.capsule_unlocked_at is not null then 'unlocked' when f.puzzle_completed_at is not null and e.target_energy is not null and v_total>=e.target_energy then 'ready' when f.puzzle_started_at is not null then 'puzzle' else 'progress' end,
 'total',v_total,'target',e.target_energy,
 'teams',coalesce((select jsonb_agg(jsonb_build_object('name',t.companion_name||case when t.label='' then '' else ' · '||t.label end,
   'completed',(select count(*) from public.mission_assignments a where a.team_id=t.id and a.state='completed'),
   'score',(select coalesce(sum(delta),0) from public.score_transactions st where st.team_id=t.id)) order by t.companion_name,t.label)
   from public.teams t where t.event_id=p_event and exists(select 1 from public.mission_assignments a where a.team_id=t.id)),'[]'::jsonb),
 'fragments',coalesce((select jsonb_agg(jsonb_build_object('id',ff.id,'teamName',t.companion_name||case when t.label='' then '' else ' · '||t.label end,
   'body',case when ff.issued_at is not null then ff.body else null end,'issued',ff.issued_at is not null) order by array_position(f.board_order,ff.id))
   from public.finale_fragments ff join public.teams t on t.id=ff.team_id where ff.event_id=p_event),'[]'::jsonb),
 'solution',case when f.puzzle_completed_at is not null then f.puzzle_message else null end,
 'message',case when f.capsule_unlocked_at is not null then f.capsule_message else null end);
end $$;

create function public.get_capsule_snapshot(p_event uuid) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare v_participant uuid;f public.event_finales;
begin
 select p.id into v_participant from public.participant_bindings b join public.participants p on p.id=b.participant_id
 where b.event_id=p_event and b.auth_user_id=auth.uid() and (p.status='checked_in' or p.checked_in_at is not null);
 if v_participant is null then raise exception 'CHECK_IN_REQUIRED';end if;
 select * into f from public.event_finales where event_id=p_event;
 if f.capsule_unlocked_at is null then return jsonb_build_object('unlocked',false,'message',null,'expiresAt',null,'award',null,'survey',null);end if;
 if statement_timestamp()>f.capsule_expires_at then raise exception 'CAPSULE_EXPIRED';end if;
 return jsonb_build_object('unlocked',true,'message',f.capsule_message,'expiresAt',f.capsule_expires_at,
 'award',(select jsonb_build_object('nickname',a.nickname,'teamName',a.team_name,'eventTitle',a.event_title,'completedMissions',a.completed_missions,'badge',a.badge,'issuedAt',a.issued_at) from public.capsule_awards a where a.participant_id=v_participant),
 'survey',(select jsonb_build_object('madeFriend',s.made_friend,'favorite',s.favorite,'improvement',s.improvement) from public.survey_responses s where s.participant_id=v_participant));
end $$;

revoke all on function public.finale_command(uuid,text,uuid,integer,jsonb),public.get_finale_snapshot(uuid,boolean),public.get_display_snapshot(uuid),public.get_capsule_snapshot(uuid) from public,anon;
grant execute on function public.finale_command(uuid,text,uuid,integer,jsonb),public.get_finale_snapshot(uuid,boolean),public.get_display_snapshot(uuid),public.get_capsule_snapshot(uuid) to authenticated;
