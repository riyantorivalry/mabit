-- First-mission photos are reused as the private profile and memory book assets.
create function public.can_upload_team_photo(p_event uuid,p_team uuid) returns boolean language sql stable security definer set search_path='' as $$
 select exists(select 1 from public.team_operators o
 join public.participant_bindings b on b.participant_id=o.participant_id and b.event_id=o.event_id
 join public.participants p on p.id=b.participant_id and p.status='checked_in'
 join public.team_members tm on tm.team_id=o.team_id and tm.participant_id=p.id and tm.active
 join public.mission_assignments a on a.team_id=o.team_id and a.event_id=o.event_id
 join public.missions m on m.id=a.mission_id and m.code=1
 where o.event_id=p_event and o.team_id=p_team and b.auth_user_id=auth.uid() and a.state<>'locked')
$$;
alter function public.manage_memory(uuid,text,jsonb) rename to manage_memory_before_mission_photos;
create function public.manage_memory(p_event uuid,p_action text,p_payload jsonb) returns void language plpgsql security definer set search_path='' as $$
declare v_team uuid;v_image text;begin
 if p_action='photo' and p_payload->>'kind'='group' and not public.is_event_admin(p_event) then
  perform 1 from public.events where id=p_event and status in ('live','finished') for update;
  if not found then raise exception 'EVENT_CLOSED';end if;
  v_team:=nullif(p_payload->>'teamId','')::uuid;
  if not public.can_upload_team_photo(p_event,v_team) then raise exception 'OPERATOR_REQUIRED';end if;
  v_image:=p_payload->>'image';
  if v_image is null or octet_length(p_payload::text)>410000 or octet_length(v_image)>400000 or v_image!~'^data:image/jpeg;base64,/9j/[A-Za-z0-9+/=]+$' or length(coalesce(p_payload->>'caption',''))>200 then raise exception 'INVALID_PHOTO';end if;
  if not public.consume_registration_limit('memory-photo:'||auth.uid()::text,30) then raise exception 'RATE_LIMITED';end if;
  delete from public.memory_photos where team_id=v_team and kind='group';
  insert into public.memory_photos(event_id,kind,team_id,caption,image) values(p_event,'group',v_team,coalesce(p_payload->>'caption',''),v_image);
  insert into public.audit_logs(event_id,actor_id,action,target_id) values(p_event,auth.uid(),'memory.team_photo',v_team);
 else perform public.manage_memory_before_mission_photos(p_event,p_action,p_payload);end if;
end $$;
alter function public.get_memory_snapshot(uuid,boolean) rename to get_memory_before_mission_photos;
create function public.get_memory_snapshot(p_event uuid,p_staff boolean default false) returns jsonb language plpgsql stable security definer set search_path='' as $$
declare v_data jsonb;v_team uuid;v_photo jsonb;begin
 v_data:=public.get_memory_before_mission_photos(p_event,p_staff);
 if not p_staff then
  select tm.team_id into v_team from public.participant_bindings b join public.team_members tm on tm.participant_id=b.participant_id and tm.active where b.event_id=p_event and b.auth_user_id=auth.uid();
  if not (v_data->>'unlocked')::boolean then
   select jsonb_build_object('id',id,'kind',kind,'caption',caption,'image',image,'teamId',team_id,'participantId',participant_id) into v_photo from public.memory_photos where event_id=p_event and team_id=v_team and kind='group';
   if v_photo is not null then v_data:=jsonb_set(v_data,'{photos}',(v_data->'photos')||jsonb_build_array(v_photo));end if;
  end if;
  v_data:=v_data||jsonb_build_object('photoContext',jsonb_build_object('teamId',v_team,'canUploadGroup',public.can_upload_team_photo(p_event,v_team)));
 end if;
 return v_data;
end $$;
revoke all on function public.can_upload_team_photo(uuid,uuid),public.manage_memory_before_mission_photos(uuid,text,jsonb),public.get_memory_before_mission_photos(uuid,boolean),public.manage_memory(uuid,text,jsonb),public.get_memory_snapshot(uuid,boolean) from public,anon,authenticated;
grant execute on function public.manage_memory(uuid,text,jsonb),public.get_memory_snapshot(uuid,boolean) to authenticated;
