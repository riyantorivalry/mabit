create function public.get_participant_activity(p_event uuid) returns jsonb language plpgsql stable security definer set search_path='' as $$
declare m public.missions;s public.game_sessions;t uuid;approved boolean;operator_name text;begin
 perform public.require_participant_check_in(p_event);
 select tm.team_id into t from public.participant_bindings b join public.team_members tm on tm.participant_id=b.participant_id and tm.active where b.event_id=p_event and b.auth_user_id=auth.uid();
 select gs.* into s from public.game_sessions gs join public.missions mm on mm.id=gs.mission_id where gs.event_id=p_event and gs.opened_at is not null and gs.ended_at is null order by mm.code desc limit 1;
 select * into m from public.missions where id=s.mission_id;
 select a.state='completed' into approved from public.mission_assignments a where a.mission_id=m.id and a.team_id=t;
 select p.nickname into operator_name from public.team_operators o join public.participants p on p.id=o.participant_id where o.team_id=t and o.event_id=p_event;
 if m.id is not null and not coalesce(approved,false) then return jsonb_build_object('title','Sesi '||m.code||' dari 5 · '||m.title,'description',case when operator_name is null then 'Diskusi bareng kelompokmu. Panitia akan memilih pengirim jawaban.' else 'Diskusi bareng kelompokmu. '||operator_name||' yang mengirim jawaban lewat aplikasi.' end,'path','game','action','Buka sesi sekarang');end if;
 if exists(select 1 from public.required_quizzes q where q.event_id=p_event and q.state='open' and not exists(select 1 from public.required_quiz_runs r where r.quiz_id=q.id and r.participant_id in(select participant_id from public.participant_bindings where event_id=p_event and auth_user_id=auth.uid()) and (select count(*) from public.required_quiz_attempts a where a.run_id=r.id and (a.answered_at is not null or a.expires_at<=statement_timestamp()))=(select count(*) from public.required_quiz_items where quiz_id=q.id))) then
  return jsonb_build_object('title','Kuis setelah sesi sudah dibuka','description','Cek pemahamanmu dari materi tadi. Kuis ini wajib diisi.','path','required-quiz','action','Kerjakan kuis sesi');end if;
 return jsonb_build_object('title',case when coalesce(approved,false) then 'Kelompokmu sudah selesai!' else 'Menunggu sesi berikutnya' end,'description','Ikuti arahan panitia. Kalau kuis sedang dibuka, kamu bisa main sambil menunggu.','path','quiz','action','Buka kuis santai');
end $$;
revoke all on function public.get_participant_activity(uuid) from public,anon;
grant execute on function public.get_participant_activity(uuid) to authenticated;

alter function public.get_display_snapshot(uuid) rename to get_display_before_rundown;
create function public.get_display_snapshot(p_event uuid) returns jsonb language plpgsql stable security definer set search_path='' as $$declare result jsonb;begin
 result:=public.get_display_before_rundown(p_event);
 if result->>'mode'='quiet' then return result;end if;
 return result||jsonb_build_object('rundown',(select jsonb_build_object('code',m.code,'title',m.title,'ended',s.ended_at is not null) from public.game_sessions s join public.missions m on m.id=s.mission_id where s.event_id=p_event and s.opened_at is not null order by m.code desc limit 1));
end $$;
revoke all on function public.get_display_before_rundown(uuid),public.get_display_snapshot(uuid) from public,anon,authenticated;
grant execute on function public.get_display_snapshot(uuid) to authenticated;
