-- All privileged mutations are callable only by the Edge Function service role.
create table public.events (
 id uuid primary key default gen_random_uuid(), slug text unique not null,
 title text not null, description text not null, location text not null default 'Lokasi diumumkan panitia',
 starts_at timestamptz, ends_at timestamptz, timezone text not null default 'Asia/Jakarta',
 capacity integer not null check(capacity > 0), registration_open boolean not null default false,
 status text not null default 'draft' check(status in ('draft','live','finished','archived'))
);
create table public.participants (
 id uuid primary key default gen_random_uuid(), event_id uuid not null references public.events,
 nickname text not null check(length(nickname) between 2 and 40),
 status text not null default 'registered' check(status in ('registered','checked_in','inactive')),
 photo_consent boolean not null default false, created_at timestamptz not null default now(),
 unique(id,event_id)
);
create table public.participant_private (
 participant_id uuid primary key, event_id uuid not null,
 full_name text not null check(length(full_name) between 2 and 120),
 phone_e164 text not null check(phone_e164 ~ '^\+[1-9][0-9]{6,14}$'),
 origin text not null check(length(origin) between 2 and 120),
 is_studying boolean not null, study_major text, institution text,
 is_working boolean not null, occupation text, notice_version text not null,
 foreign key(participant_id,event_id) references public.participants(id,event_id),
 check((is_studying and length(trim(study_major)) between 1 and 120 and study_major is not null and length(trim(institution)) between 1 and 160 and institution is not null) or (not is_studying and study_major is null and institution is null)),
 check((is_working and occupation is not null and length(trim(occupation)) between 1 and 160) or (not is_working and occupation is null))
);
create table public.participant_bindings (
 participant_id uuid primary key references public.participants, event_id uuid not null references public.events,
 auth_user_id uuid not null references auth.users, unique(event_id,auth_user_id),
 foreign key(participant_id,event_id) references public.participants(id,event_id)
);
create table public.registration_phone_claims (
 event_id uuid not null references public.events, phone_lookup_hash text not null,
 participant_id uuid not null references public.participants, primary key(event_id,phone_lookup_hash)
);
create table public.participant_tokens (
 participant_id uuid primary key references public.participants,
 ticket_hash text unique not null, recovery_hash text unique not null,
 expires_at timestamptz not null
);
create table public.registration_requests (
 actor_id uuid not null references auth.users, request_id uuid not null,
 payload_hash text not null, participant_id uuid not null references public.participants,
 primary key(actor_id,request_id)
);
create table public.rate_limits (
 bucket text not null, window_start timestamptz not null, attempts integer not null,
 primary key(bucket,window_start)
);
create table public.audit_logs (
 id bigint generated always as identity primary key, event_id uuid references public.events,
 actor_id uuid not null, action text not null, target_id uuid, created_at timestamptz not null default now()
);

alter table public.events enable row level security;
alter table public.participants enable row level security;
alter table public.participant_private enable row level security;
alter table public.participant_bindings enable row level security;
alter table public.registration_phone_claims enable row level security;
alter table public.participant_tokens enable row level security;
alter table public.registration_requests enable row level security;
alter table public.rate_limits enable row level security;
alter table public.audit_logs enable row level security;

grant all on public.events, public.participants, public.participant_private, public.participant_bindings, public.registration_phone_claims, public.participant_tokens, public.registration_requests, public.rate_limits, public.audit_logs to service_role;
grant usage, select on sequence public.audit_logs_id_seq to service_role;

revoke all on public.events, public.participants, public.participant_private, public.participant_bindings, public.registration_phone_claims, public.participant_tokens, public.registration_requests, public.rate_limits, public.audit_logs from anon, authenticated;
grant select on public.events to anon, authenticated;
create policy published_event on public.events for select to anon, authenticated using(status <> 'draft' and status <> 'archived');
grant select on public.participants, public.participant_private, public.participant_bindings to authenticated;
create policy own_binding on public.participant_bindings for select to authenticated using(auth_user_id = (select auth.uid()));
create policy own_participant on public.participants for select to authenticated using(exists(select 1 from public.participant_bindings b where b.participant_id = id and b.auth_user_id = (select auth.uid())));
create policy own_private on public.participant_private for select to authenticated using(exists(select 1 from public.participant_bindings b where b.participant_id = participant_private.participant_id and b.auth_user_id = (select auth.uid())));

create function public.consume_registration_limit(p_bucket text, p_max integer) returns boolean
language plpgsql security definer set search_path = '' as $$
declare v_count integer;
begin
 insert into public.rate_limits values(p_bucket,date_trunc('hour',now()),1)
 on conflict(bucket,window_start) do update set attempts = public.rate_limits.attempts + 1
 returning attempts into v_count;
 return v_count <= p_max;
end $$;

create function public.register_participant(p_actor uuid, p_request uuid, p_payload_hash text, p_phone_hash text, p_event uuid, p_form jsonb, p_ticket_hash text, p_recovery_hash text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_event public.events; v_existing public.registration_requests; v_id uuid;
begin
 -- Serializes concurrent calls by the same actor; event lock serializes the last seat.
 perform pg_advisory_xact_lock(hashtextextended(p_actor::text,0));
 select * into v_existing from public.registration_requests where actor_id=p_actor and request_id=p_request;
 if found then
   if v_existing.payload_hash <> p_payload_hash then raise exception 'IDEMPOTENCY_CONFLICT'; end if;
   if not exists(select 1 from public.participant_bindings where participant_id=v_existing.participant_id and auth_user_id=p_actor) then raise exception 'FORBIDDEN'; end if;
   return jsonb_build_object('participantId',v_existing.participant_id,'replayed',true);
 end if;
 select * into v_event from public.events where id=p_event for update;
 if not found or not v_event.registration_open or v_event.status <> 'live' then raise exception 'REGISTRATION_UNAVAILABLE'; end if;
 if exists(select 1 from public.participant_bindings where event_id=p_event and auth_user_id=p_actor) then raise exception 'REGISTRATION_UNAVAILABLE'; end if;
 if exists(select 1 from public.registration_phone_claims where event_id=p_event and phone_lookup_hash=p_phone_hash) then raise exception 'REGISTRATION_UNAVAILABLE'; end if;
 if (select count(*) from public.participants where event_id=p_event) >= v_event.capacity then raise exception 'CAPACITY_FULL'; end if;
 insert into public.participants(event_id,nickname,photo_consent) values(p_event,p_form->>'nickname',(p_form->>'photoConsent')::boolean) returning id into v_id;
 insert into public.participant_private values(v_id,p_event,p_form->>'fullName',p_form->>'phone',p_form->>'origin',(p_form->>'isStudying')::boolean,p_form->>'studyMajor',p_form->>'institution',(p_form->>'isWorking')::boolean,p_form->>'occupation','2026-11-14');
 insert into public.participant_bindings values(v_id,p_event,p_actor);
 insert into public.registration_phone_claims values(p_event,p_phone_hash,v_id);
 insert into public.participant_tokens values(v_id,p_ticket_hash,p_recovery_hash,coalesce(v_event.ends_at,now()) + interval '30 days');
 insert into public.registration_requests values(p_actor,p_request,p_payload_hash,v_id);
 insert into public.audit_logs(event_id,actor_id,action,target_id) values(p_event,p_actor,'registration.created',v_id);
 return jsonb_build_object('participantId',v_id,'replayed',false);
end $$;

create function public.rotate_participant_tokens(p_actor uuid,p_participant uuid,p_ticket_hash text,p_recovery_hash text,p_old_recovery_hash text default null)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_binding public.participant_bindings; v_token public.participant_tokens;
begin
 select * into v_binding from public.participant_bindings where participant_id=p_participant for update;
 if not found then raise exception 'FORBIDDEN'; end if;
 select * into v_token from public.participant_tokens where participant_id=p_participant for update;
 if not found or v_token.expires_at < now() then raise exception 'FORBIDDEN'; end if;
 if p_old_recovery_hash is null then
   if v_binding.auth_user_id <> p_actor then raise exception 'FORBIDDEN'; end if;
 else
   if v_token.recovery_hash <> p_old_recovery_hash then raise exception 'FORBIDDEN'; end if;
   if exists(select 1 from public.participant_bindings where event_id=v_binding.event_id and auth_user_id=p_actor and participant_id<>p_participant) then raise exception 'FORBIDDEN'; end if;
   update public.participant_bindings set auth_user_id=p_actor where participant_id=p_participant;
 end if;
 update public.participant_tokens set ticket_hash=p_ticket_hash,recovery_hash=p_recovery_hash where participant_id=p_participant;
 insert into public.audit_logs(event_id,actor_id,action,target_id) values(v_binding.event_id,p_actor,'registration.tokens_rotated',p_participant);
 return jsonb_build_object('participantId',p_participant);
end $$;

revoke all on function public.consume_registration_limit(text,integer) from public,anon,authenticated;
revoke all on function public.register_participant(uuid,uuid,text,text,uuid,jsonb,text,text) from public,anon,authenticated;
revoke all on function public.rotate_participant_tokens(uuid,uuid,text,text,text) from public,anon,authenticated;
grant execute on function public.consume_registration_limit(text,integer), public.register_participant(uuid,uuid,text,text,uuid,jsonb,text,text), public.rotate_participant_tokens(uuid,uuid,text,text,text) to service_role;
