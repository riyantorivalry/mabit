create function public.get_push_subscription_status(p_event uuid, p_endpoint text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.participant_bindings b
    join public.participants p
      on p.id = b.participant_id and p.event_id = b.event_id
    join public.push_subscriptions s
      on s.event_id = b.event_id and s.participant_id = b.participant_id
    where b.event_id = p_event
      and b.auth_user_id = (select auth.uid())
      and p.status <> 'inactive'
      and s.endpoint = p_endpoint
      and s.active
  );
$$;

revoke all on function public.get_push_subscription_status(uuid, text)
  from public, anon, authenticated;
grant execute on function public.get_push_subscription_status(uuid, text)
  to authenticated;
