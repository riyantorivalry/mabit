-- A personal recovery code also restores access to published memories during
-- their configured lifetime, even if the original check-in ticket expired.
create or replace function public.recover_event_ticket(p_actor uuid,p_event uuid,p_participant uuid,p_ticket_hash text,p_recovery_hash text,p_old_recovery_hash text)
returns jsonb language plpgsql security definer set search_path='' as $$begin
 if not exists(select 1 from public.participants where id=p_participant and event_id=p_event) then raise exception 'RECOVERY_FAILED';end if;
 update public.participant_tokens tok set expires_at=f.capsule_expires_at
 from public.event_finales f,public.events e,public.participants p
 where tok.participant_id=p_participant and tok.recovery_hash=p_old_recovery_hash
 and p.id=p_participant and (p.status='checked_in' or p.checked_in_at is not null)
 and f.event_id=p_event and e.id=p_event and f.capsule_unlocked_at is not null
 and f.capsule_expires_at>clock_timestamp() and e.ends_at>clock_timestamp()-interval '90 days'
 and tok.expires_at<clock_timestamp();
 return public.rotate_participant_tokens(p_actor,p_participant,p_ticket_hash,p_recovery_hash,p_old_recovery_hash);
end $$;
