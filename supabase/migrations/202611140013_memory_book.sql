-- Small compressed JPEGs keep the local MVP self-contained; no public image URLs.
create table public.memory_settings(event_id uuid primary key references public.events,version integer not null default 1,
 intro text not null,activities text not null,meaning text not null);
create table public.memory_photos(id uuid primary key default gen_random_uuid(),event_id uuid not null references public.events,
 kind text not null check(kind in ('portrait','personal_activity','group','activity')),participant_id uuid,team_id uuid,
 caption text not null check(length(caption)<=200),image text not null check(octet_length(image)<=400000),created_at timestamptz not null default now(),
 foreign key(participant_id,event_id) references public.participants(id,event_id),foreign key(team_id,event_id) references public.teams(id,event_id),
 check((kind in ('portrait','personal_activity') and participant_id is not null and team_id is null) or (kind='group' and team_id is not null and participant_id is null) or (kind='activity' and participant_id is null and team_id is null)));
create unique index one_portrait on public.memory_photos(participant_id) where kind='portrait';
create unique index one_group_photo on public.memory_photos(team_id) where kind='group';
create table public.memory_ranks(event_id uuid not null,participant_id uuid primary key,quiz_rank integer,quiz_score integer not null,
 friend_rank integer,friend_count integer not null,team_name text,team_id uuid,team_rank integer,team_score integer,
 foreign key(participant_id,event_id) references public.participants(id,event_id));
do $$declare t text;begin foreach t in array array['memory_settings','memory_photos','memory_ranks'] loop execute format('alter table public.%I enable row level security',t);execute format('revoke all on public.%I from anon,authenticated',t);execute format('grant all on public.%I to service_role',t);end loop;end $$;
create function public.capture_memory_ranks(p_event uuid) returns void language sql security definer set search_path='' as $$
 with totals as(select p.id,p.status,coalesce(sum(a.points),0)::int score,max(a.submitted_at) filter(where a.is_correct) earned from public.participants p left join public.quiz_answers a on a.participant_id=p.id where p.event_id=p_event group by p.id),
 qr as(select id,row_number() over(order by score desc,earned,id)::int rank from totals where score>0 and status<>'inactive'),
 friends as(select p.id,count(a.id)::int total,max(a.created_at) earned from public.participants p left join public.acquaintances a on a.participant_id=p.id where p.event_id=p_event group by p.id),
 fr as(select f.id,row_number() over(order by f.total desc,f.earned,f.id)::int rank from friends f join public.participants p on p.id=f.id where f.total>0 and p.status<>'inactive'),
 groups as(select t.id,t.companion_name||case when t.label='' then '' else ' · '||t.label end name,coalesce(sum(s.delta),0)::int score,max(s.created_at) earned from public.teams t left join public.score_transactions s on s.team_id=t.id where t.event_id=p_event and exists(select 1 from public.mission_assignments a where a.team_id=t.id) group by t.id),
 gr as(select *,row_number() over(order by score desc,earned nulls last,id)::int rank from groups)
 insert into public.memory_ranks(event_id,participant_id,quiz_rank,quiz_score,friend_rank,friend_count,team_name,team_id,team_rank,team_score)
 select p_event,t.id,qr.rank,t.score,fr.rank,f.total,gr.name,gr.id,gr.rank,gr.score from totals t left join qr on qr.id=t.id left join friends f on f.id=t.id left join fr on fr.id=t.id
 left join public.team_members tm on tm.participant_id=t.id and tm.active left join gr on gr.id=tm.team_id on conflict(participant_id) do nothing
$$;
create function public.freeze_memory_ranks() returns trigger language plpgsql security definer set search_path='' as $$begin
 if new.quiz_ranking_state='revealed' and old.quiz_ranking_state<>'revealed' then perform public.capture_memory_ranks(new.id);end if;return new;end $$;
create trigger memory_rank_final after update of quiz_ranking_state on public.events for each row execute function public.freeze_memory_ranks();
do $$declare e record;begin for e in select id from public.events where quiz_ranking_state='revealed' loop perform public.capture_memory_ranks(e.id);end loop;end $$;

create function public.manage_memory(p_event uuid,p_action text,p_payload jsonb) returns void language plpgsql security definer set search_path='' as $$
declare v_admin boolean:=public.is_event_admin(p_event);v_participant uuid;v_kind text;v_id uuid;v_image text;v_version integer;begin
 perform 1 from public.events where id=p_event for update;
 if not exists(select 1 from public.events where id=p_event and status in ('live','finished')) then raise exception 'EVENT_CLOSED';end if;
 select participant_id into v_participant from public.participant_bindings where event_id=p_event and auth_user_id=auth.uid();
 if not v_admin and v_participant is null then raise exception 'FORBIDDEN';end if;
 if p_payload is null or jsonb_typeof(p_payload)<>'object' or octet_length(p_payload::text)>410000 then raise exception 'VALIDATION_ERROR';end if;
 if p_action='settings' then
  if not v_admin then raise exception 'FORBIDDEN';end if;
  select version into v_version from public.memory_settings where event_id=p_event;
  if coalesce(v_version,0) is distinct from (p_payload->>'version')::int then raise exception 'VERSION_CONFLICT';end if;
  if length(trim(coalesce(p_payload->>'intro',''))) not between 3 and 3000 or length(trim(coalesce(p_payload->>'activities',''))) not between 3 and 5000 or length(trim(coalesce(p_payload->>'meaning',''))) not between 3 and 5000 then raise exception 'VALIDATION_ERROR';end if;
  insert into public.memory_settings(event_id,intro,activities,meaning) values(p_event,trim(p_payload->>'intro'),trim(p_payload->>'activities'),trim(p_payload->>'meaning')) on conflict(event_id) do update set intro=excluded.intro,activities=excluded.activities,meaning=excluded.meaning,version=public.memory_settings.version+1;
 elsif p_action='photo' then
  v_kind:=p_payload->>'kind';v_image:=p_payload->>'image';
  if v_kind not in ('portrait','personal_activity','group','activity') or v_kind is null or v_image is null or octet_length(v_image)>400000 or v_image!~'^data:image/jpeg;base64,/9j/[A-Za-z0-9+/=]+$' or length(coalesce(p_payload->>'caption',''))>200 then raise exception 'INVALID_PHOTO';end if;
  if v_kind not in ('portrait','personal_activity') and not v_admin then raise exception 'FORBIDDEN';end if;
  if not public.consume_registration_limit('memory-photo:'||auth.uid()::text,30) then raise exception 'RATE_LIMITED';end if;
  if v_kind in ('portrait','personal_activity') then
   if not v_admin and nullif(p_payload->>'participantId','') is not null and (p_payload->>'participantId')::uuid is distinct from v_participant then raise exception 'FORBIDDEN';end if;
   v_id:=case when v_admin then coalesce(nullif(p_payload->>'participantId','')::uuid,v_participant) else v_participant end;
   if v_id is null or not exists(select 1 from public.participants where id=v_id and event_id=p_event) then raise exception 'FORBIDDEN';end if;
   if v_kind='portrait' then delete from public.memory_photos where participant_id=v_id and kind='portrait';
   elsif (select count(*) from public.memory_photos where participant_id=v_id and kind='personal_activity')>=4 then raise exception 'PHOTO_LIMIT';end if;
   insert into public.memory_photos(event_id,kind,participant_id,caption,image) values(p_event,v_kind,v_id,coalesce(p_payload->>'caption',''),v_image);
  elsif v_kind='group' then
   v_id:=(p_payload->>'teamId')::uuid;if not exists(select 1 from public.teams where id=v_id and event_id=p_event) then raise exception 'FORBIDDEN';end if;
   delete from public.memory_photos where team_id=v_id and kind='group';
   insert into public.memory_photos(event_id,kind,team_id,caption,image) values(p_event,v_kind,v_id,coalesce(p_payload->>'caption',''),v_image);
  else
   if (select count(*) from public.memory_photos where event_id=p_event and kind='activity')>=6 then raise exception 'PHOTO_LIMIT';end if;
   insert into public.memory_photos(event_id,kind,caption,image) values(p_event,v_kind,coalesce(p_payload->>'caption',''),v_image);
  end if;
 elsif p_action='delete_photo' then
  delete from public.memory_photos where id=(p_payload->>'id')::uuid and event_id=p_event and (v_admin or (kind in ('portrait','personal_activity') and participant_id=v_participant));
 else raise exception 'VALIDATION_ERROR';end if;
 insert into public.audit_logs(event_id,actor_id,action,target_id) values(p_event,auth.uid(),'memory.'||p_action,p_event);
end $$;
create function public.get_memory_snapshot(p_event uuid,p_staff boolean default false) returns jsonb language plpgsql stable security definer set search_path='' as $$
declare v_participant uuid;v_unlocked boolean;r public.memory_ranks;v_team uuid;begin
 if p_staff then if not public.is_event_admin(p_event) then raise exception 'FORBIDDEN';end if;
 else
  select participant_id into v_participant from public.participant_bindings where event_id=p_event and auth_user_id=auth.uid();
  if v_participant is null then raise exception 'REGISTRATION_REQUIRED';end if;
 end if;
 select e.quiz_ranking_state='revealed' and f.capsule_unlocked_at is not null into v_unlocked from public.events e left join public.event_finales f on f.event_id=e.id where e.id=p_event and e.status in ('live','finished');
 if v_unlocked is null then raise exception 'EVENT_CLOSED';end if;
 select * into r from public.memory_ranks where participant_id=v_participant;
 select team_id into v_team from public.team_members where participant_id=v_participant and active;
 v_team:=coalesce(r.team_id,v_team);
 return jsonb_build_object('unlocked',v_unlocked,'settings',jsonb_build_object('version',coalesce((select version from public.memory_settings where event_id=p_event),0),
 'intro',coalesce((select intro from public.memory_settings where event_id=p_event),'Makasih sudah hadir. Semalam bareng, banyak cerita yang bisa kita bawa pulang.'),
 'activities',coalesce((select activities from public.memory_settings where event_id=p_event),'Kita kenalan, mendengarkan, berbagi tugas, dan saling membantu lewat lima misi bersama.'),
 'meaning',coalesce((select meaning from public.memory_settings where event_id=p_event),'Ukhuwah tumbuh dari langkah kecil: menyapa, menepati janji, menghargai perbedaan, dan peduli pada teman. Semoga kebaikan ini berlanjut setelah mabit.')),
 'identity',case when v_unlocked then (select jsonb_build_object('nickname',p.nickname,'name',coalesce(pp.full_name,p.nickname),'eventTitle',e.title,'date',e.starts_at,'teamName',r.team_name,'quizRank',r.quiz_rank,'quizScore',coalesce(r.quiz_score,0),'friendRank',r.friend_rank,'friendCount',coalesce(r.friend_count,0),'teamRank',r.team_rank,'teamScore',r.team_score) from public.participants p join public.events e on e.id=p.event_id left join public.participant_private pp on pp.participant_id=p.id where p.id=v_participant) else null end,
 'photos',coalesce((select jsonb_agg(jsonb_build_object('id',ph.id,'kind',ph.kind,'caption',ph.caption,'image',case when not p_staff then ph.image else null end,'teamId',ph.team_id,'participantId',ph.participant_id) order by ph.created_at) from public.memory_photos ph where ph.event_id=p_event and (p_staff or (ph.kind in ('portrait','personal_activity') and ph.participant_id=v_participant) or (v_unlocked and (ph.kind='activity' or (ph.kind='group' and ph.team_id=v_team))))),'[]'::jsonb),
 'teams',case when p_staff then coalesce((select jsonb_agg(jsonb_build_object('id',id,'name',companion_name||' '||label)) from public.teams where event_id=p_event),'[]'::jsonb) else '[]'::jsonb end,
 'participants',case when p_staff then coalesce((select jsonb_agg(jsonb_build_object('id',id,'name',nickname)) from public.participants where event_id=p_event),'[]'::jsonb) else '[]'::jsonb end,
 'friends',case when v_unlocked then coalesce((select jsonb_agg(jsonb_build_object('nickname',p.nickname,'origin',a.origin,'hobby',a.hobby,'likes',a.likes,'dislikes',a.dislikes) order by a.created_at) from public.acquaintances a join public.participants p on p.id=a.friend_id where a.participant_id=v_participant),'[]'::jsonb) else '[]'::jsonb end);
end $$;
revoke all on function public.capture_memory_ranks(uuid),public.freeze_memory_ranks(),public.manage_memory(uuid,text,jsonb),public.get_memory_snapshot(uuid,boolean) from public,anon,authenticated;
grant execute on function public.manage_memory(uuid,text,jsonb),public.get_memory_snapshot(uuid,boolean) to authenticated;
