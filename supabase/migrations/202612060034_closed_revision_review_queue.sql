-- Older versions could request a revision after ending a session. Restore these
-- existing submissions to the review queue without reopening work or awarding
-- points. Retain all submissions and prior reviews as history.
with repaired as (
 update public.mission_assignments a
 set state='submitted',version=version+1
 where a.session_ended_at is not null and a.state='revision_requested'
 and exists(select 1 from public.mission_submissions s where s.assignment_id=a.id and s.event_id=a.event_id)
 returning a.id,a.event_id
)
insert into public.audit_logs(event_id,actor_id,action,target_id,safe_metadata)
select event_id,'00000000-0000-0000-0000-000000000000'::uuid,
 'game.closed_revision_pending_review',id,jsonb_build_object('reason','Legacy closed revision returned for approval; no score awarded')
from repaired;
