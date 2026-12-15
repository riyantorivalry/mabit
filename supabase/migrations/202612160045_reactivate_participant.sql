create function public.reactivate_participant(p_event uuid, p_participant uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare
  event_capacity integer;
  participant_status text;
  checked_at timestamptz;
  restored_status text;
begin
  if not public.is_event_admin(p_event) then raise exception 'FORBIDDEN'; end if;
  select capacity into event_capacity from public.events where id = p_event for update;
  perform 1 from public.event_staff
    where event_id = p_event and auth_user_id = auth.uid() and active and role = 'admin'
    for update;
  if not found then raise exception 'FORBIDDEN'; end if;

  select status, checked_in_at into participant_status, checked_at from public.participants
    where id = p_participant and event_id = p_event for update;
  if not found then raise exception 'PARTICIPANT_NOT_FOUND'; end if;
  if participant_status <> 'inactive' then return; end if;

  if (select count(*) from public.participants where event_id = p_event and status <> 'inactive') >= event_capacity then
    raise exception 'CAPACITY_FULL';
  end if;

  restored_status := case when checked_at is null then 'registered' else 'checked_in' end;
  update public.participants set status = restored_status where id = p_participant and event_id = p_event;
  update public.events set roster_version = roster_version + 1 where id = p_event;
  insert into public.audit_logs(event_id, actor_id, action, target_id)
    values(p_event, auth.uid(), 'participant.reactivated', p_participant);
end;
$$;

revoke all on function public.reactivate_participant(uuid, uuid) from public, anon, authenticated;
grant execute on function public.reactivate_participant(uuid, uuid) to authenticated;
