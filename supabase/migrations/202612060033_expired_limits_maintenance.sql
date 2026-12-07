-- Rate-limit buckets use hour windows. Remove expired hashed identifiers too.
alter function public.purge_due_events() rename to purge_due_events_before_limits;
create function public.purge_due_events() returns integer language plpgsql security definer set search_path='' as $$begin
 delete from public.rate_limits where window_start<clock_timestamp()-interval '2 days';
 return public.purge_due_events_before_limits();
end $$;
revoke all on function public.purge_due_events_before_limits(),public.purge_due_events() from public,anon,authenticated;
grant execute on function public.purge_due_events() to service_role;
