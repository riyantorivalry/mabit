create function public.get_home_event_slug() returns text
language sql stable security definer set search_path = '' as $$
  with public_events as (
    select slug, status, starts_at, ends_at, registration_open, count(*) over () as event_count
    from public.events
    where status in ('live', 'finished')
  )
  select e.slug
  from public_events e
  where e.event_count = 1 or (
    e.status = 'live'
    and (e.ends_at is null or e.ends_at > statement_timestamp())
    and (e.starts_at is null or e.starts_at <= statement_timestamp() or e.registration_open)
  )
  order by
    case when e.starts_at > statement_timestamp() then 1 else 0 end,
    case when e.starts_at <= statement_timestamp() then e.starts_at end desc nulls last,
    e.starts_at asc nulls last,
    e.slug
  limit 1;
$$;

revoke all on function public.get_home_event_slug() from public;
grant execute on function public.get_home_event_slug() to anon, authenticated;
