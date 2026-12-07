create table public.push_subscriptions(id uuid primary key default gen_random_uuid(),event_id uuid not null,participant_id uuid not null,endpoint text not null unique,keys jsonb not null,active boolean not null default true,foreign key(participant_id,event_id) references public.participants(id,event_id));
create table public.push_jobs(id uuid primary key default gen_random_uuid(),event_id uuid not null references public.events,participant_id uuid not null references public.participants,kind text not null,reference_id uuid not null,visibility_version integer,created_at timestamptz not null default now(),unique(participant_id,kind,reference_id));
create table public.push_deliveries(id uuid primary key default gen_random_uuid(),job_id uuid not null references public.push_jobs,subscription_id uuid not null references public.push_subscriptions,token uuid not null default gen_random_uuid(),attempts integer not null default 0,available_at timestamptz not null default now(),sent boolean not null default false,unique(job_id,subscription_id));
create table public.push_rank_members(event_id uuid not null,participant_id uuid not null,primary key(event_id,participant_id));
do $$declare t text;begin foreach t in array array['push_subscriptions','push_jobs','push_deliveries','push_rank_members'] loop execute format('alter table public.%I enable row level security',t);execute format('revoke all on public.%I from anon,authenticated',t);execute format('grant all on public.%I to service_role',t);end loop;end $$;
create function public.set_push_subscription(p_event uuid,p_subscription jsonb,p_enabled boolean) returns void language plpgsql security definer set search_path='' as $$
declare p uuid;ep text:=p_subscription->>'endpoint';begin
 select b.participant_id into p from public.participant_bindings b join public.participants x on x.id=b.participant_id and x.status<>'inactive' where b.event_id=p_event and b.auth_user_id=auth.uid();if p is null then raise exception 'FORBIDDEN';end if;
 if ep is null or length(ep)>4096 then raise exception 'VALIDATION_ERROR';end if;
 if not p_enabled then update public.push_subscriptions set active=false where endpoint=ep and participant_id=p and event_id=p_event;return;end if;
 if ep !~ '^https://(fcm.googleapis.com|updates.push.services.mozilla.com|updates-autopush.stage.mozaws.net|[a-z0-9.-]+\.push.apple.com|[a-z0-9.-]+\.notify.windows.com)/' or length(coalesce(p_subscription->'keys'->>'p256dh','')) not between 80 and 100 or length(coalesce(p_subscription->'keys'->>'auth','')) not between 20 and 30 then raise exception 'VALIDATION_ERROR';end if;
 if not public.consume_registration_limit('push:'||auth.uid()::text,30) then raise exception 'RATE_LIMITED';end if;
 insert into public.push_subscriptions(event_id,participant_id,endpoint,keys) values(p_event,p,ep,p_subscription->'keys') on conflict(endpoint) do update set event_id=excluded.event_id,participant_id=excluded.participant_id,keys=excluded.keys,active=true;
end $$;
create function public.queue_push() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if tg_table_name='mission_assignments' then
  if new.opens_at is not null and new.opens_at<=now() and new.closes_at>now() and (old.opens_at is distinct from new.opens_at) then
   insert into public.push_jobs(event_id,participant_id,kind,reference_id) select new.event_id,tm.participant_id,'mission',new.id from public.team_members tm where tm.team_id=new.team_id and tm.active on conflict do nothing;
  end if;
 elsif tg_table_name='required_quizzes' then
  if new.state='open' and old.state<>'open' then insert into public.push_jobs(event_id,participant_id,kind,reference_id) select new.event_id,p.id,'required',new.id from public.participants p where p.event_id=new.event_id and p.status<>'inactive' on conflict do nothing;end if;
 else
  perform pg_advisory_xact_lock(hashtextextended(new.event_id::text,220020));
  if exists(select 1 from public.events where id=new.event_id and quiz_ranking_state='live' and game_mode<>'quiet') then
   insert into public.push_jobs(event_id,participant_id,kind,reference_id,visibility_version)
   select new.event_id,t.id,'rank',new.event_id,e.quiz_ranking_version from (select p.id from public.participants p join public.quiz_answers a on a.participant_id=p.id where p.event_id=new.event_id and p.status<>'inactive' group by p.id having sum(a.points)>0 order by sum(a.points) desc,max(a.submitted_at) filter(where a.is_correct),p.id limit 10)t join public.events e on e.id=new.event_id where not exists(select 1 from public.push_rank_members r where r.event_id=new.event_id and r.participant_id=t.id) on conflict do nothing;
  end if;
  delete from public.push_rank_members where event_id=new.event_id;
  insert into public.push_rank_members select new.event_id,p.id from public.participants p join public.quiz_answers a on a.participant_id=p.id where p.event_id=new.event_id and p.status<>'inactive' group by p.id having sum(a.points)>0 order by sum(a.points) desc,max(a.submitted_at) filter(where a.is_correct),p.id limit 10;
 end if;return new;
end $$;
create trigger push_mission after update on public.mission_assignments for each row execute function public.queue_push();
create trigger push_required after update on public.required_quizzes for each row execute function public.queue_push();
create trigger push_rank after insert on public.quiz_answers for each row execute function public.queue_push();
create function public.resolve_push(p_delivery uuid,p_token uuid) returns jsonb language plpgsql security definer set search_path='' as $$
declare j public.push_jobs;s public.push_subscriptions;e public.events;slug text;begin
 select job.* into j from public.push_deliveries d join public.push_jobs job on job.id=d.job_id where d.id=p_delivery and d.token=p_token;
 if j.id is null or j.created_at<now()-interval '5 minutes' then return null;end if;
 select sub.* into s from public.push_deliveries d join public.push_subscriptions sub on sub.id=d.subscription_id where d.id=p_delivery;
 if not s.active or s.participant_id<>j.participant_id or s.event_id<>j.event_id or not exists(select 1 from public.participants where id=j.participant_id and status<>'inactive') then return null;end if;
 select * into e from public.events where id=j.event_id;if e.status<>'live' or e.game_mode='quiet' then return null;end if;slug:=e.slug;
 if j.kind='rank' then
  if e.quiz_ranking_state<>'live' or e.quiz_ranking_version<>j.visibility_version or not exists(select 1 from public.push_rank_members where event_id=e.id and participant_id=j.participant_id) then return null;end if;
  return jsonb_build_object('title','Kamu masuk 10 besar!','body','Ada pencapaian baru di kuis pribadimu. Yuk, lihat progresmu.','path','/e/'||slug||'/quiz');
 elsif j.kind='mission' then
  if not exists(select 1 from public.mission_assignments a join public.team_members tm on tm.team_id=a.team_id and tm.active and tm.participant_id=j.participant_id where a.id=j.reference_id and a.closes_at>now() and a.paused_at is null and a.state in ('available','in_progress','revision_requested')) then return null;end if;
  return jsonb_build_object('title','Misi kelompok dimulai!','body','Panitia sudah membuka sesi. Kumpul bareng kelompokmu, yuk.','path','/e/'||slug||'/game');
 else
  if not exists(select 1 from public.required_quizzes where id=j.reference_id and state='open') then return null;end if;
  return jsonb_build_object('title','Kuis wajib sudah dibuka','body','Selesai sesi, waktunya cek pemahaman. Buka kuis wajibmu, ya.','path','/e/'||slug||'/required-quiz');
 end if;
end $$;
create function public.claim_push_deliveries() returns jsonb language plpgsql security definer set search_path='' as $$begin
 insert into public.push_deliveries(job_id,subscription_id) select j.id,s.id from public.push_jobs j join public.push_subscriptions s on s.event_id=j.event_id and s.participant_id=j.participant_id and s.active where j.created_at>now()-interval '5 minutes' on conflict do nothing;
 return (with picked as(select id from public.push_deliveries where not sent and attempts<5 and available_at<=now() order by available_at for update skip locked limit 30),claimed as(update public.push_deliveries d set attempts=attempts+1,available_at=now()+interval '60 seconds' from picked where picked.id=d.id returning d.*) select coalesce(jsonb_agg(jsonb_build_object('id',c.id,'token',c.token,'subscriptionId',s.id,'subscription',jsonb_build_object('endpoint',s.endpoint,'keys',s.keys))),'[]'::jsonb) from claimed c join public.push_subscriptions s on s.id=c.subscription_id);
end $$;
revoke all on function public.set_push_subscription(uuid,jsonb,boolean),public.queue_push(),public.resolve_push(uuid,uuid),public.claim_push_deliveries() from public,anon,authenticated;
grant execute on function public.set_push_subscription(uuid,jsonb,boolean) to authenticated;
grant execute on function public.resolve_push(uuid,uuid),public.claim_push_deliveries() to service_role;
