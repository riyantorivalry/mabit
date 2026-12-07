-- Public metadata follows the same publication rule as events RLS.
create function public.recover_event_ticket(p_actor uuid,p_event uuid,p_participant uuid,p_ticket_hash text,p_recovery_hash text,p_old_recovery_hash text)
returns jsonb language plpgsql security definer set search_path='' as $$begin
 if not exists(select 1 from public.participants where id=p_participant and event_id=p_event) then raise exception 'RECOVERY_FAILED';end if;
 return public.rotate_participant_tokens(p_actor,p_participant,p_ticket_hash,p_recovery_hash,p_old_recovery_hash);
end $$;
revoke all on function public.recover_event_ticket(uuid,uuid,uuid,text,text,text) from public,anon,authenticated;
grant execute on function public.recover_event_ticket(uuid,uuid,uuid,text,text,text) to service_role;
create or replace function public.get_public_event(p_slug text) returns jsonb language plpgsql security definer set search_path='' as $$begin
 if exists(select 1 from public.events where slug=p_slug and status='live' and ends_at<=clock_timestamp()) then
  perform public.finish_due_events();
 end if;
 return (select jsonb_build_object('id',id,'slug',slug,'title',title,'description',description,'location',location,
 'starts_at',starts_at,'ends_at',ends_at,'capacity',capacity,'status',status,'registration_open',registration_open and status='live',
 'server_time',clock_timestamp()) from public.events where slug=p_slug and status in ('live','finished'));
end $$;
create function public.get_staff_event(p_slug text) returns jsonb language plpgsql security definer set search_path='' as $$begin
 return (select jsonb_build_object('id',e.id,'slug',slug,'title',title,'description',description,'location',location,
 'starts_at',starts_at,'ends_at',ends_at,'capacity',capacity,'status',status,'registration_open',registration_open,'server_time',clock_timestamp())
 from public.events e where slug=p_slug and exists(select 1 from public.event_staff s where s.event_id=e.id and s.auth_user_id=auth.uid() and s.active));
end $$;
revoke all on function public.get_staff_event(text) from public,anon;
grant execute on function public.get_staff_event(text) to authenticated;

-- Each endpoint can opt in to multiple events. Same-event identities cannot steal
-- an endpoint from one another; recovery may re-enable their own participant row.
alter table public.push_subscriptions drop constraint push_subscriptions_endpoint_key;
alter table public.push_subscriptions add constraint push_subscriptions_event_participant_endpoint_key unique(event_id,participant_id,endpoint);
create or replace function public.set_push_subscription(p_event uuid,p_subscription jsonb,p_enabled boolean) returns void language plpgsql security definer set search_path='' as $$
declare p uuid;ep text:=p_subscription->>'endpoint';begin
 select b.participant_id into p from public.participant_bindings b join public.participants x on x.id=b.participant_id and x.status<>'inactive' where b.event_id=p_event and b.auth_user_id=auth.uid();if p is null then raise exception 'FORBIDDEN';end if;
 if ep is null or length(ep)>4096 then raise exception 'VALIDATION_ERROR';end if;
 if not p_enabled then update public.push_subscriptions set active=false where endpoint=ep and participant_id=p and event_id=p_event;return;end if;
 if ep !~ '^https://(fcm.googleapis.com|updates.push.services.mozilla.com|updates-autopush.stage.mozaws.net|[a-z0-9.-]+\.push.apple.com|[a-z0-9.-]+\.notify.windows.com)/' or length(coalesce(p_subscription->'keys'->>'p256dh','')) not between 80 and 100 or length(coalesce(p_subscription->'keys'->>'auth','')) not between 20 and 30 then raise exception 'VALIDATION_ERROR';end if;
 if not public.consume_registration_limit('push:'||auth.uid()::text,30) then raise exception 'RATE_LIMITED';end if;
 insert into public.push_subscriptions(event_id,participant_id,endpoint,keys) values(p_event,p,ep,p_subscription->'keys')
 on conflict(event_id,participant_id,endpoint) do update set keys=excluded.keys,active=true;
end $$;

create or replace function public.get_memory_snapshot(p_event uuid,p_staff boolean default false) returns jsonb language plpgsql security definer set search_path='' as $$begin
 if not coalesce(p_staff,false) then
  if not exists(select 1 from public.participant_bindings b join public.participants p on p.id=b.participant_id and p.event_id=b.event_id
   where b.event_id=p_event and b.auth_user_id=auth.uid() and (p.status='checked_in' or p.checked_in_at is not null)) then raise exception 'CHECK_IN_REQUIRED';end if;
  if exists(select 1 from public.event_finales where event_id=p_event and capsule_expires_at<clock_timestamp()) then raise exception 'CAPSULE_EXPIRED';end if;
 end if;
 return public.get_memory_snapshot_before_check_in(p_event,p_staff);
end $$;
