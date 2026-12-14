alter table public.survey_responses
  drop constraint survey_responses_favorite_check,
  add constraint survey_feedback_text_check check (
    length(favorite) <= 500 and (length(trim(favorite)) > 0 or length(trim(improvement)) > 0)
  ),
  add column reviewed_at timestamptz;

create function public.reset_feedback_review()
returns trigger language plpgsql set search_path = '' as $$
begin
  if new.updated_at is distinct from old.updated_at then new.reviewed_at := null; end if;
  return new;
end $$;
create trigger reset_feedback_review before update on public.survey_responses
for each row execute function public.reset_feedback_review();
revoke all on function public.reset_feedback_review() from public, anon, authenticated;

create function public.feedback_participant(p_event uuid)
returns uuid language plpgsql stable security definer set search_path = '' as $$
declare participant uuid;
begin
  select b.participant_id into participant
  from public.participant_bindings b
  join public.participants p on p.id=b.participant_id and p.event_id=b.event_id
  join public.events e on e.id=b.event_id
  where b.event_id=p_event and b.auth_user_id=auth.uid()
    and p.status<>'inactive' and (p.status='checked_in' or p.checked_in_at is not null)
    and e.status in ('live','finished');
  if participant is null then raise exception 'CHECK_IN_REQUIRED'; end if;
  return participant;
end $$;

create function public.get_my_feedback(p_event uuid)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare participant uuid := public.feedback_participant(p_event);
begin
  return (select jsonb_build_object('madeFriend',made_friend,'favorite',favorite,'improvement',improvement)
    from public.survey_responses where participant_id=participant and event_id=p_event);
end $$;

create function public.save_my_feedback(p_event uuid, p_made_friend boolean, p_favorite text, p_improvement text)
returns void language plpgsql security definer set search_path = '' as $$
declare participant uuid := public.feedback_participant(p_event);
begin
  if p_made_friend is null or p_favorite is null or p_improvement is null
    or length(p_favorite)>500 or length(p_improvement)>1000
    or (trim(p_favorite)='' and trim(p_improvement)='')
  then raise exception 'VALIDATION_ERROR'; end if;
  insert into public.survey_responses(participant_id,event_id,made_friend,favorite,improvement)
  values(participant,p_event,p_made_friend,trim(p_favorite),trim(p_improvement))
  on conflict(participant_id) do update
  set made_friend=excluded.made_friend,favorite=excluded.favorite,
    improvement=excluded.improvement,updated_at=clock_timestamp()
  where (survey_responses.made_friend,survey_responses.favorite,survey_responses.improvement)
    is distinct from (excluded.made_friend,excluded.favorite,excluded.improvement);
end $$;

create index survey_responses_event_updated_idx on public.survey_responses(event_id,updated_at desc,participant_id);
create function public.get_event_feedback(p_event uuid, p_offset integer, p_pending boolean)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_event_admin(p_event) then raise exception 'FORBIDDEN'; end if;
  if p_offset is null or p_offset<0 then raise exception 'VALIDATION_ERROR'; end if;
  return jsonb_build_object(
    'total',(select count(*) from public.survey_responses where event_id=p_event),
    'pending',(select count(*) from public.survey_responses where event_id=p_event and reviewed_at is null),
    'items',coalesce((select jsonb_agg(jsonb_build_object(
      'id',x.participant_id,'nickname',x.nickname,'madeFriend',x.made_friend,
      'favorite',x.favorite,'improvement',x.improvement,'updatedAt',x.updated_at,
      'reviewed',x.reviewed_at is not null) order by x.updated_at desc,x.participant_id)
    from (
      select s.*,p.nickname from public.survey_responses s
      join public.participants p on p.id=s.participant_id and p.event_id=s.event_id
      where s.event_id=p_event and (not coalesce(p_pending,false) or s.reviewed_at is null)
      order by s.updated_at desc,s.participant_id limit 20 offset p_offset
    ) x),'[]'::jsonb)
  );
end $$;

create function public.mark_event_feedback_reviewed(p_event uuid, p_participant uuid, p_updated_at timestamptz)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_event_admin(p_event) then raise exception 'FORBIDDEN'; end if;
  update public.survey_responses set reviewed_at=coalesce(reviewed_at,clock_timestamp())
  where event_id=p_event and participant_id=p_participant and updated_at=p_updated_at;
  if not found then raise exception 'VERSION_CONFLICT'; end if;
end $$;

revoke all on function public.feedback_participant(uuid),public.get_my_feedback(uuid),
  public.save_my_feedback(uuid,boolean,text,text),public.get_event_feedback(uuid,integer,boolean),
  public.mark_event_feedback_reviewed(uuid,uuid,timestamptz) from public,anon,authenticated;
grant execute on function public.get_my_feedback(uuid),public.save_my_feedback(uuid,boolean,text,text),
  public.get_event_feedback(uuid,integer,boolean),public.mark_event_feedback_reviewed(uuid,uuid,timestamptz) to authenticated;
