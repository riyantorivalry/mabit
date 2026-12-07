-- Accept the participant's short access/recovery code at staffed check-in too.
-- The Edge Function normalizes and hashes input. Only authenticated event admins
-- can call that endpoint; checking in never changes participant Auth bindings.
create or replace function public.staff_check_in(p_actor uuid,p_event uuid,p_ticket_hash text,p_confirm boolean) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_participant public.participants; v_event public.events; v_name text; v_team text; v_already boolean;
begin
 if not exists(select 1 from public.event_staff where event_id=p_event and auth_user_id=p_actor and role='admin' and active) then raise exception 'FORBIDDEN'; end if;
 select * into v_event from public.events where id=p_event for update;
 if v_event.status <> 'live' then raise exception 'EVENT_CLOSED'; end if;
 perform 1 from public.participant_tokens tok join public.participants p on p.id=tok.participant_id
 where (tok.ticket_hash=p_ticket_hash or tok.recovery_hash=p_ticket_hash) and tok.expires_at>clock_timestamp() and p.event_id=p_event for update of tok;
 if not found then raise exception 'INVALID_TICKET'; end if;
 select p.* into v_participant from public.participants p join public.participant_tokens tok on tok.participant_id=p.id
 where (tok.ticket_hash=p_ticket_hash or tok.recovery_hash=p_ticket_hash) and p.event_id=p_event for update of p;
 if v_participant.status='inactive' then raise exception 'PARTICIPANT_INACTIVE'; end if;
 v_already := v_participant.status='checked_in';
 if p_confirm and not v_already then
   update public.participants set status='checked_in',checked_in_at=clock_timestamp() where id=v_participant.id returning * into v_participant;
   insert into public.audit_logs(event_id,actor_id,action,target_id) values(p_event,p_actor,'participant.checked_in',v_participant.id);
 end if;
 select full_name into v_name from public.participant_private where participant_id=v_participant.id;
 select t.companion_name||case when t.label='' then '' else ' · '||t.label end into v_team
 from public.team_members m join public.teams t on t.id=m.team_id where m.participant_id=v_participant.id and m.active;
 return jsonb_build_object('participantId',v_participant.id,'fullName',v_name,'nickname',v_participant.nickname,
 'status',v_participant.status,'checkedInAt',v_participant.checked_in_at,'teamName',v_team,'alreadyCheckedIn',v_already);
end $$;
revoke all on function public.staff_check_in(uuid,uuid,text,boolean) from public,anon,authenticated;
grant execute on function public.staff_check_in(uuid,uuid,text,boolean) to service_role;
comment on column public.participant_tokens.recovery_hash is 'SHA-256 of normalized short participant code; legacy long recovery codes remain valid until rotation.';
