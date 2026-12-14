create or replace function public.guard_game_roster()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  event_started timestamptz;
begin
  if tg_table_name = 'teams' then
    if exists (
      select 1 from public.events
      where id = coalesce(new.event_id, old.event_id) and game_started_at is not null
    ) then raise exception 'GAME_ROSTER_LOCKED'; end if;
  else
    if tg_op <> 'DELETE' and new.active then
      select game_started_at into event_started from public.events where id = new.event_id for update;
      if event_started is not null and not exists (
        select 1 from public.mission_assignments
        where team_id = new.team_id and event_id = new.event_id
      ) then
        insert into public.mission_assignments(
          event_id, mission_id, team_id, state, opens_at, closes_at,
          paused_at, location, session_ended_at
        )
        select m.event_id, m.id, new.team_id,
          case when active_session.opens_at is null then 'locked' else 'available' end,
          active_session.opens_at, active_session.closes_at, active_session.paused_at,
          coalesce(active_session.location, ''), s.ended_at
        from public.missions m
        left join public.game_sessions s on s.mission_id = m.id
        left join lateral (
          select a.opens_at, a.closes_at, a.paused_at, a.location
          from public.mission_assignments a
          where a.mission_id = m.id and s.opened_at is not null and s.ended_at is null
            and a.session_ended_at is null and a.opens_at is not null
            and (a.closes_at > clock_timestamp() or a.paused_at is not null)
          order by a.closes_at desc, a.id
          limit 1
        ) active_session on true
        where m.event_id = new.event_id
        on conflict (mission_id, team_id) do nothing;
        update public.events set game_version = game_version + 1 where id = new.event_id;
      end if;
    end if;
    if tg_op = 'DELETE' or (tg_op = 'UPDATE' and old.active and not new.active) then
      delete from public.team_operators
      where participant_id = old.participant_id and team_id = old.team_id;
    end if;
  end if;
  if tg_op = 'DELETE' then return old; end if;
  return new;
end $$;
