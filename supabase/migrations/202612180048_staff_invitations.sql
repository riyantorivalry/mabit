create table public.staff_invitations (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events(id) on delete cascade,
  issuer_id uuid not null references auth.users(id),
  nickname text not null check (length(trim(nickname)) between 2 and 40),
  phone text not null check (phone ~ '^\+[1-9][0-9]{6,14}$'),
  role text not null check (role in ('admin','facilitator','station_guard','display')),
  token_hash text not null unique check (token_hash ~ '^[a-f0-9]{64}$'),
  created_at timestamptz not null default clock_timestamp(),
  expires_at timestamptz not null default clock_timestamp() + interval '48 hours',
  revoked_at timestamptz,
  accepted_at timestamptz
);
create index staff_invitations_event_created on public.staff_invitations(event_id, created_at desc);
alter table public.staff_invitations enable row level security;
revoke all on public.staff_invitations from public, anon, authenticated;

create function public.issue_staff_invitation(p_event uuid, p_nickname text, p_phone text, p_role text, p_hash text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare invitation uuid;
begin
  if not public.is_event_admin(p_event) then raise exception 'FORBIDDEN'; end if;
  perform 1 from public.events where id=p_event and status<>'archived' for update;
  if not found or not public.is_event_admin(p_event) then raise exception 'FORBIDDEN'; end if;
  update public.staff_invitations set revoked_at=clock_timestamp()
    where event_id=p_event and phone=p_phone and role=p_role and accepted_at is null
      and revoked_at is null and expires_at>clock_timestamp();
  insert into public.staff_invitations(event_id,issuer_id,nickname,phone,role,token_hash)
    values(p_event,auth.uid(),trim(p_nickname),p_phone,p_role,p_hash) returning id into invitation;
  return invitation;
end;
$$;

create function public.list_staff_invitations(p_event uuid)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_event_admin(p_event) then raise exception 'FORBIDDEN'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object(
    'id',i.id,'nickname',i.nickname,'phone',i.phone,'role',i.role,'expiresAt',i.expires_at,
    'status',case when i.accepted_at is not null then 'accepted' when i.revoked_at is not null then 'revoked'
      when i.expires_at<=statement_timestamp() then 'expired' else 'pending' end
  ) order by i.created_at desc,i.id) from (
    select * from public.staff_invitations where event_id=p_event order by created_at desc,id limit 100
  ) i), '[]'::jsonb);
end;
$$;

create function public.revoke_staff_invitation(p_event uuid, p_invitation uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_event_admin(p_event) then raise exception 'FORBIDDEN'; end if;
  perform 1 from public.events where id=p_event for update;
  if not public.is_event_admin(p_event) then raise exception 'FORBIDDEN'; end if;
  update public.staff_invitations set revoked_at=clock_timestamp()
    where id=p_invitation and event_id=p_event and accepted_at is null and revoked_at is null;
end;
$$;

create function public.read_staff_invitation(p_hash text)
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('nickname',i.nickname,'phone',i.phone,'role',i.role,
    'slug',e.slug,'title',e.title,'expiresAt',i.expires_at,
    'existing',exists(select 1 from auth.users u where ltrim(u.phone,'+')=ltrim(i.phone,'+')))
  from public.staff_invitations i join public.events e on e.id=i.event_id and e.status<>'archived'
  join public.event_staff s on s.event_id=e.id and s.auth_user_id=i.issuer_id and s.role='admin' and s.active
  where i.token_hash=p_hash and i.accepted_at is null and i.revoked_at is null and i.expires_at>statement_timestamp();
$$;

create function public.accept_staff_invitation(p_hash text, p_user uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare invitation public.staff_invitations;
begin
  select * into invitation from public.staff_invitations where token_hash=p_hash;
  if not found then raise exception 'INVITATION_UNAVAILABLE'; end if;
  perform 1 from public.events where id=invitation.event_id and status<>'archived' for update;
  if not found then raise exception 'INVITATION_UNAVAILABLE'; end if;
  if public.read_staff_invitation(p_hash) is null then raise exception 'INVITATION_UNAVAILABLE'; end if;
  if not exists(select 1 from auth.users where id=p_user and ltrim(phone,'+')=ltrim(invitation.phone,'+')
      and phone_confirmed_at is not null and not coalesce(is_anonymous,false)) then
    raise exception 'FORBIDDEN';
  end if;
  insert into public.event_staff(event_id,auth_user_id,role,active)
    values(invitation.event_id,p_user,invitation.role,true)
    on conflict(event_id,auth_user_id,role) do update set active=true;
  update public.staff_invitations set accepted_at=clock_timestamp() where id=invitation.id;
  update public.events set staff_version=staff_version+1 where id=invitation.event_id;
  insert into public.audit_logs(event_id,actor_id,action,target_id,safe_metadata)
    values(invitation.event_id,p_user,'staff.invitation_accepted',p_user,jsonb_build_object('role',invitation.role));
end;
$$;

revoke all on function public.issue_staff_invitation(uuid,text,text,text,text),
  public.list_staff_invitations(uuid), public.revoke_staff_invitation(uuid,uuid),
  public.read_staff_invitation(text), public.accept_staff_invitation(text,uuid) from public,anon,authenticated;
grant execute on function public.issue_staff_invitation(uuid,text,text,text,text),
  public.list_staff_invitations(uuid), public.revoke_staff_invitation(uuid,uuid) to authenticated;
grant execute on function public.read_staff_invitation(text), public.accept_staff_invitation(text,uuid) to service_role;

create or replace function public.get_event_staff(p_event uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_event_admin(p_event) then raise exception 'FORBIDDEN'; end if;
  return jsonb_build_object('version',(select staff_version from public.events where id=p_event),
    'members',coalesce((select jsonb_agg(jsonb_build_object('userId',s.auth_user_id,'email',u.email,'phone',u.phone,
      'name',coalesce(u.raw_user_meta_data->>'full_name',u.email,u.phone),'role',s.role,'active',s.active)
      order by coalesce(u.email,u.phone),s.role)
      from public.event_staff s join auth.users u on u.id=s.auth_user_id where s.event_id=p_event),'[]'::jsonb));
end;
$$;
