create function public.issue_staff_invitation(
  p_issuer uuid, p_event uuid, p_nickname text, p_phone text, p_role text, p_hash text
) returns uuid language plpgsql security definer set search_path = '' as $$
declare invitation uuid;
begin
  if not exists (
    select 1 from public.event_staff
    where event_id=p_event and auth_user_id=p_issuer and role='admin' and active
  ) then raise exception 'FORBIDDEN'; end if;

  perform 1 from public.events where id=p_event and status<>'archived' for update;
  if not found then raise exception 'EVENT_UNAVAILABLE'; end if;
  perform 1 from public.event_staff
    where event_id=p_event and auth_user_id=p_issuer and role='admin' and active for update;
  if not found then raise exception 'FORBIDDEN'; end if;

  update public.staff_invitations set revoked_at=clock_timestamp()
    where event_id=p_event and phone=p_phone and role=p_role and accepted_at is null
      and revoked_at is null and expires_at>clock_timestamp();
  insert into public.staff_invitations(event_id,issuer_id,nickname,phone,role,token_hash)
    values(p_event,p_issuer,trim(p_nickname),p_phone,p_role,p_hash) returning id into invitation;
  return invitation;
end;
$$;

revoke all on function public.issue_staff_invitation(uuid,uuid,text,text,text,text) from public,anon,authenticated;
grant execute on function public.issue_staff_invitation(uuid,uuid,text,text,text,text) to service_role;
drop function public.issue_staff_invitation(uuid,text,text,text,text);
