alter function public.get_display_snapshot(uuid) rename to get_display_before_friend_ranking;

create function public.get_display_snapshot(p_event uuid) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare
  snapshot jsonb;
  ranking jsonb := '[]'::jsonb;
begin
  -- The existing snapshot authorizes the projector before any ranking is read.
  snapshot := public.get_display_before_friend_ranking(p_event);
  if snapshot->>'mode' = 'active' then
    case snapshot->>'quizRankingState'
      when 'live' then ranking := public.friend_leaderboard(p_event);
      when 'revealed' then
        select rankings into ranking from public.friend_final_rankings where event_id = p_event;
      else null;
    end case;
  end if;
  return snapshot || jsonb_build_object('friendLeaderboard', coalesce(ranking,'[]'::jsonb));
end;
$$;

revoke all on function public.get_display_before_friend_ranking(uuid), public.get_display_snapshot(uuid)
  from public,anon,authenticated;
grant execute on function public.get_display_snapshot(uuid) to authenticated;
