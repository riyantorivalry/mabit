create function public.remove_inactive_participant_membership()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  update public.team_members set active = false
    where event_id = new.event_id and participant_id = new.id and active;
  update public.events set roster_version = roster_version + 1 where id = new.event_id;
  return new;
end;
$$;

create trigger remove_inactive_participant_membership
after update of status on public.participants for each row
when (old.status is distinct from new.status and new.status = 'inactive')
execute function public.remove_inactive_participant_membership();

create function public.require_active_team_member()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.active then
    -- Match the lock order of roster commands before checking participant status.
    perform 1 from public.events where id = new.event_id for update;
    perform 1 from public.participants
      where id = new.participant_id and event_id = new.event_id and status <> 'inactive'
      for share;
    if not found then raise exception 'PARTICIPANT_INACTIVE'; end if;
  end if;
  return new;
end;
$$;

create trigger require_active_team_member
before insert or update on public.team_members for each row
execute function public.require_active_team_member();

-- Repair existing rosters and let the existing membership trigger revoke operators.
with removed as (
  update public.team_members tm set active = false
  from public.participants p
  where tm.participant_id = p.id and tm.event_id = p.event_id and tm.active and p.status = 'inactive'
  returning tm.event_id
)
update public.events set roster_version = roster_version + 1
where id in (select event_id from removed);

create function public.deactivate_participant(p_event uuid, p_participant uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare participant_status text;
begin
  if not public.is_event_admin(p_event) then raise exception 'FORBIDDEN'; end if;
  perform 1 from public.events where id = p_event for update;
  perform 1 from public.event_staff
    where event_id = p_event and auth_user_id = auth.uid() and active and role = 'admin'
    for update;
  if not found then raise exception 'FORBIDDEN'; end if;

  select status into participant_status from public.participants
    where id = p_participant and event_id = p_event for update;
  if not found then raise exception 'PARTICIPANT_NOT_FOUND'; end if;
  if participant_status = 'inactive' then return; end if;

  update public.participants set status = 'inactive' where id = p_participant and event_id = p_event;
  insert into public.audit_logs(event_id, actor_id, action, target_id)
    values(p_event, auth.uid(), 'participant.deactivated', p_participant);
end;
$$;

revoke all on function public.remove_inactive_participant_membership(), public.require_active_team_member(),
  public.deactivate_participant(uuid, uuid) from public, anon, authenticated;
grant execute on function public.deactivate_participant(uuid, uuid) to authenticated;
