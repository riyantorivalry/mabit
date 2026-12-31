create function public.get_staff_dashboard_page(
  p_event uuid, p_page integer, p_search text, p_status text,
  p_team text, p_members boolean, p_branch text
) returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare result jsonb;
begin
  if not public.is_event_admin(p_event) then raise exception 'FORBIDDEN'; end if;
  if p_page<0 or p_page>10000 or length(p_search)>160 or length(p_branch)>120
    or p_status not in ('all','registered','checked_in','inactive') then
    raise exception 'VALIDATION_ERROR';
  end if;

  with roster as (
    select p.id, p.nickname, p.status, p.checked_in_at, p.created_at, d.*, tm.team_id
    from public.participants p
    join public.participant_private d on d.participant_id=p.id and d.event_id=p.event_id
    left join public.team_members tm on tm.participant_id=p.id and tm.event_id=p.event_id and tm.active
    where p.event_id=p_event
  ), branches as (
    select min(btrim(branch_name)) as name
    from roster
    where nullif(btrim(branch_name),'') is not null
    group by lower(btrim(branch_name))
  ), filtered as (
    select * from roster r where p_members or (
      (p_status='all' or r.status=p_status)
      and (p_team='all' or (p_team='none' and r.team_id is null) or r.team_id::text=p_team)
      and (p_search='' or position(lower(p_search) in lower(concat_ws(' ',r.full_name,r.nickname,r.phone_e164,r.origin,r.branch_name)))>0)
      and (p_branch is null or lower(coalesce(btrim(r.branch_name),''))=lower(btrim(p_branch)))
    )
  ), page_rows as (
    select * from filtered order by created_at,id
    limit case when p_members then 2000 else 20 end offset case when p_members then 0 else p_page*20 end
  )
  select jsonb_build_object(
    'rosterVersion',(select roster_version from public.events where id=p_event),
    'stats',jsonb_build_object('total',(select count(*) from roster),'checked',(select count(*) from roster where status='checked_in'),'unassigned',(select count(*) from roster where status<>'inactive' and team_id is null)),
    'filteredTotal',(select count(*) from filtered),
    'branchOptions',coalesce((select jsonb_agg(name order by lower(name)) from branches),'[]'::jsonb),
    'participants',coalesce((select jsonb_agg(jsonb_build_object(
      'id',id,'nickname',nickname,'status',status,'checkedInAt',checked_in_at,'createdAt',created_at,
      'fullName',full_name,'phone',phone_e164,'origin',origin,'branchName',branch_name,
      'isStudying',is_studying,'studyMajor',study_major,'institution',institution,'isWorking',is_working,
      'occupation',occupation,'teamId',team_id
    ) order by created_at,id) from page_rows),'[]'::jsonb),
    'teams',coalesce((select jsonb_agg(jsonb_build_object('id',t.id,'companionName',t.companion_name,'label',t.label,'capacity',t.capacity,'count',(select count(*) from public.team_members tm where tm.team_id=t.id and tm.active)) order by t.companion_name,t.label) from public.teams t where t.event_id=p_event),'[]'::jsonb)
  ) into result;
  return result;
end;
$$;

create or replace function public.get_staff_dashboard_page(
  p_event uuid, p_page integer default 0, p_search text default '',
  p_status text default 'all', p_team text default 'all', p_members boolean default false
) returns jsonb language sql stable security definer set search_path = '' as $$
  select public.get_staff_dashboard_page(p_event,p_page,p_search,p_status,p_team,p_members,null::text);
$$;

revoke all on function public.get_staff_dashboard_page(uuid,integer,text,text,text,boolean,text) from public,anon;
grant execute on function public.get_staff_dashboard_page(uuid,integer,text,text,text,boolean,text) to authenticated;
