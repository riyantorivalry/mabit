create table public.event_agendas (
  event_id uuid primary key references public.events(id) on delete cascade,
  version integer not null default 1,
  items jsonb not null check (jsonb_typeof(items) = 'array')
);
alter table public.event_agendas enable row level security;
revoke all on public.event_agendas from anon, authenticated;

create function public.get_event_agenda(p_event uuid)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if not exists (
    select 1 from public.event_staff where event_id = p_event and auth_user_id = auth.uid() and active
  ) then raise exception 'FORBIDDEN'; end if;
  return coalesce(
    (select jsonb_build_object('version', version, 'items', items)
     from public.event_agendas where event_id = p_event),
    '{"version":0,"items":[]}'::jsonb
  );
end $$;

create function public.save_event_agenda(p_event uuid, p_version integer, p_items jsonb)
returns void language plpgsql security definer set search_path = '' as $$
declare
  item jsonb;
  actual_version integer;
  event_status text;
begin
  if not public.is_event_admin(p_event) then raise exception 'FORBIDDEN'; end if;
  select status into event_status from public.events where id = p_event for update;
  if event_status is null or event_status = 'archived' then raise exception 'EVENT_CLOSED'; end if;
  select version into actual_version from public.event_agendas where event_id = p_event;
  if coalesce(actual_version, 0) is distinct from p_version then raise exception 'VERSION_CONFLICT'; end if;
  if jsonb_typeof(p_items) is distinct from 'array' or octet_length(p_items::text) > 90000 then
    raise exception 'VALIDATION_ERROR';
  end if;
  if jsonb_array_length(p_items) not between 1 and 100 then raise exception 'VALIDATION_ERROR'; end if;
  for item in select value from jsonb_array_elements(p_items) loop
    if jsonb_typeof(item->'day') is distinct from 'number'
      or coalesce(item->>'day', '') !~ '^([1-9]|[12][0-9]|3[01])$'
      or jsonb_typeof(item->'start') is distinct from 'string'
      or coalesce(item->>'start', '') !~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'
      or jsonb_typeof(item->'end') is distinct from 'string'
      or coalesce(item->>'end', '') !~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'
      or item->>'start' = item->>'end'
      or jsonb_typeof(item->'activity') is distinct from 'string'
      or length(trim(item->>'activity')) not between 1 and 300
      or jsonb_typeof(item->'lead') is distinct from 'string'
      or length(item->>'lead') > 120 then raise exception 'VALIDATION_ERROR'; end if;
  end loop;
  insert into public.event_agendas(event_id, items) values(p_event, p_items)
  on conflict(event_id) do update set items = excluded.items, version = public.event_agendas.version + 1;
end $$;

revoke all on function public.get_event_agenda(uuid), public.save_event_agenda(uuid, integer, jsonb)
  from public, anon, authenticated;
grant execute on function public.get_event_agenda(uuid), public.save_event_agenda(uuid, integer, jsonb)
  to authenticated;

create or replace function public.get_public_event(p_slug text)
returns jsonb language plpgsql security definer set search_path = '' as $$
begin
  if exists(select 1 from public.events where slug=p_slug and status='live' and ends_at<=clock_timestamp()) then
    perform public.finish_due_events();
  end if;
  return (
    select jsonb_build_object('id',e.id,'slug',e.slug,'title',e.title,'description',e.description,'location',e.location,
      'starts_at',e.starts_at,'ends_at',e.ends_at,'capacity',e.capacity,'status',e.status,
      'registration_open',e.registration_open and e.status='live','server_time',clock_timestamp(),
      'agenda',(select jsonb_agg(jsonb_build_object('day',item->'day','start',item->'start','end',item->'end','activity',item->'activity') order by ord)
        from jsonb_array_elements(a.items) with ordinality as r(item,ord)))
    from public.events e left join public.event_agendas a on a.event_id=e.id
    where e.slug=p_slug and e.status in ('live','finished')
  );
end $$;

create or replace function public.get_staff_event(p_slug text)
returns jsonb language plpgsql security definer set search_path = '' as $$
begin
  return (
    select jsonb_build_object('id',e.id,'slug',e.slug,'title',e.title,'description',e.description,'location',e.location,
      'starts_at',e.starts_at,'ends_at',e.ends_at,'capacity',e.capacity,'status',e.status,
      'registration_open',e.registration_open,'server_time',clock_timestamp(),'agenda',a.items)
    from public.events e left join public.event_agendas a on a.event_id=e.id where e.slug=p_slug
      and exists(select 1 from public.event_staff s where s.event_id=e.id and s.auth_user_id=auth.uid() and s.active)
  );
end $$;
