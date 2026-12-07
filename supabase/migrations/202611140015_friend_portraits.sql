-- A recorded acquaintance can see their friend's profile, never their private album.
alter function public.get_friend_snapshot(uuid,boolean) rename to get_friend_before_portraits;
create function public.get_friend_snapshot(p_event uuid,p_staff boolean default false) returns jsonb language plpgsql stable security definer set search_path='' as $$
declare v_data jsonb;v_participant uuid;v_entries jsonb;begin
 v_data:=public.get_friend_before_portraits(p_event,p_staff);
 if not p_staff then
  select participant_id into v_participant from public.participant_bindings where event_id=p_event and auth_user_id=auth.uid();
  select coalesce(jsonb_agg(entry||jsonb_build_object('portrait',ph.image) order by (entry->>'createdAt')::timestamptz desc),'[]'::jsonb) into v_entries
  from jsonb_array_elements(v_data->'entries') entry
  join public.acquaintances a on a.id=(entry->>'id')::uuid and a.participant_id=v_participant and a.event_id=p_event
  left join public.memory_photos ph on ph.participant_id=a.friend_id and ph.kind='portrait' and ph.event_id=p_event;
  v_data:=jsonb_set(v_data,'{entries}',v_entries);
 end if;
 return v_data;
end $$;
revoke all on function public.get_friend_before_portraits(uuid,boolean),public.get_friend_snapshot(uuid,boolean) from public,anon,authenticated;
grant execute on function public.get_friend_snapshot(uuid,boolean) to authenticated;
