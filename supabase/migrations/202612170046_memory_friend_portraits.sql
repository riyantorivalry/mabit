create or replace function public.get_memory_snapshot(p_event uuid, p_staff boolean default false)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  book jsonb;
  viewer uuid;
  friends jsonb;
begin
  if not coalesce(p_staff, false) then
    select p.id into viewer
    from public.participant_bindings b
    join public.participants p on p.id = b.participant_id and p.event_id = b.event_id
    where b.event_id = p_event and b.auth_user_id = auth.uid()
      and (p.status = 'checked_in' or p.checked_in_at is not null);
    if not found then raise exception 'CHECK_IN_REQUIRED'; end if;
    if exists(select 1 from public.event_finales where event_id = p_event and capsule_expires_at < clock_timestamp()) then
      raise exception 'CAPSULE_EXPIRED';
    end if;
  end if;

  book := public.get_memory_snapshot_before_check_in(p_event, p_staff);
  if viewer is null or book->'unlocked' is distinct from 'true'::jsonb then return book; end if;

  -- Same portrait visibility as the acquaintance page, within the viewer's event and own notes.
  select coalesce(jsonb_agg(jsonb_build_object(
    'nickname', p.nickname, 'origin', a.origin, 'hobby', a.hobby,
    'likes', a.likes, 'dislikes', a.dislikes, 'portrait', photo.image
  ) order by a.created_at, a.id), '[]'::jsonb) into friends
  from public.acquaintances a
  join public.participants p on p.id = a.friend_id and p.event_id = a.event_id
  left join public.memory_photos photo on photo.participant_id = p.id
    and photo.event_id = a.event_id and photo.kind = 'portrait'
  where a.event_id = p_event and a.participant_id = viewer;

  return jsonb_set(book, '{friends}', friends);
end;
$$;
