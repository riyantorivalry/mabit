alter table public.events add column staff_version integer not null default 0;
create function public.get_event_staff(p_event uuid) returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
 if not public.is_event_admin(p_event) then raise exception 'FORBIDDEN';end if;
 return jsonb_build_object('version',(select staff_version from public.events where id=p_event),'members',coalesce((select jsonb_agg(jsonb_build_object(
  'userId',s.auth_user_id,'email',u.email,'name',coalesce(u.raw_user_meta_data->>'full_name',u.email),'role',s.role,'active',s.active)
  order by u.email,s.role) from public.event_staff s join auth.users u on u.id=s.auth_user_id where s.event_id=p_event),'[]'::jsonb));
end $$;
create function public.manage_event_staff(p_event uuid,p_user uuid,p_role text,p_active boolean,p_version integer) returns void
language plpgsql security definer set search_path='' as $$
declare e public.events;
begin
 if not public.is_event_admin(p_event) then raise exception 'FORBIDDEN';end if;
 select * into e from public.events where id=p_event for update;
 if p_version is distinct from e.staff_version then raise exception 'VERSION_CONFLICT';end if;
 if p_active is null or p_role is null or p_role not in ('admin','facilitator','station_guard','moderator','display') then raise exception 'VALIDATION_ERROR';end if;
 if not exists(select 1 from auth.users where id=p_user and not coalesce(is_anonymous,false)) then raise exception 'PERMANENT_ACCOUNT_REQUIRED';end if;
 if not p_active and p_role='admin' and exists(select 1 from public.event_staff where event_id=p_event and auth_user_id=p_user and role='admin' and active)
  and not exists(select 1 from public.event_staff where event_id=p_event and auth_user_id<>p_user and role='admin' and active) then raise exception 'LAST_ADMIN';end if;
 insert into public.event_staff(event_id,auth_user_id,role,active) values(p_event,p_user,p_role,p_active)
 on conflict(event_id,auth_user_id,role) do update set active=excluded.active;
 update public.events set staff_version=staff_version+1 where id=p_event;
 insert into public.audit_logs(event_id,actor_id,action,target_id,safe_metadata) values(p_event,auth.uid(),'staff.access',p_user,jsonb_build_object('role',p_role,'active',p_active));
end $$;
create function public.find_staff_auth_user(p_email text) returns uuid language sql stable security definer set search_path='' as $$
 select id from auth.users where lower(email)=lower(trim(p_email)) and not coalesce(is_anonymous,false) limit 1
$$;
revoke all on function public.get_event_staff(uuid),public.manage_event_staff(uuid,uuid,text,boolean,integer),public.find_staff_auth_user(text) from public,anon,authenticated;
grant execute on function public.get_event_staff(uuid),public.manage_event_staff(uuid,uuid,text,boolean,integer) to authenticated;
grant execute on function public.find_staff_auth_user(text) to service_role;
