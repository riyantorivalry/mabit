create table public.friend_codes(participant_id uuid primary key,event_id uuid not null,code text not null,
 foreign key(participant_id,event_id) references public.participants(id,event_id),unique(event_id,code));
create table public.acquaintances(id uuid primary key default gen_random_uuid(),event_id uuid not null,participant_id uuid not null,friend_id uuid not null,
 origin text not null check(length(trim(origin)) between 2 and 120),hobby text not null check(length(trim(hobby)) between 2 and 160),
 likes text not null check(length(trim(likes)) between 2 and 160),dislikes text not null check(length(trim(dislikes)) between 2 and 160),
 created_at timestamptz not null default clock_timestamp(),check(participant_id<>friend_id),unique(participant_id,friend_id),
 foreign key(participant_id,event_id) references public.participants(id,event_id),foreign key(friend_id,event_id) references public.participants(id,event_id));
create index acquaintances_event on public.acquaintances(event_id,participant_id);
create table public.friend_final_rankings(event_id uuid primary key references public.events,rankings jsonb not null);
do $$ declare t text;begin foreach t in array array['friend_codes','acquaintances','friend_final_rankings'] loop execute format('alter table public.%I enable row level security',t);execute format('revoke all on public.%I from anon,authenticated',t);execute format('grant all on public.%I to service_role',t);end loop;end $$;
create function public.ensure_friend_code(p_participant uuid,p_event uuid) returns void language plpgsql security definer set search_path='' as $$
declare v_code text;begin
 if exists(select 1 from public.friend_codes where participant_id=p_participant) then return;end if;
 loop
  v_code:=upper(substr(replace(gen_random_uuid()::text,'-',''),1,6));
  begin insert into public.friend_codes values(p_participant,p_event,v_code);return;exception when unique_violation then if exists(select 1 from public.friend_codes where participant_id=p_participant) then return;end if;end;
 end loop;
end $$;
create function public.friend_code_on_registration() returns trigger language plpgsql security definer set search_path='' as $$begin perform public.ensure_friend_code(new.id,new.event_id);return new;end $$;
create trigger participant_friend_code after insert on public.participants for each row execute function public.friend_code_on_registration();
do $$declare p record;begin for p in select id,event_id from public.participants loop perform public.ensure_friend_code(p.id,p.event_id);end loop;end $$;
create function public.friend_leaderboard(p_event uuid) returns jsonb language sql stable security definer set search_path='' as $$
 select coalesce(jsonb_agg(jsonb_build_object('rank',s.rank,'nickname',s.nickname,'count',s.total) order by s.rank),'[]'::jsonb) from
 (select row_number() over(order by count(*) desc,max(a.created_at),p.id) rank,p.nickname,count(*) total from public.acquaintances a join public.participants p on p.id=a.participant_id where a.event_id=p_event and p.status<>'inactive' group by p.id,p.nickname order by count(*) desc,max(a.created_at),p.id limit 10)s
$$;
create function public.freeze_friend_ranking() returns trigger language plpgsql security definer set search_path='' as $$begin
 if new.quiz_ranking_state='revealed' and old.quiz_ranking_state<>'revealed' then insert into public.friend_final_rankings values(new.id,public.friend_leaderboard(new.id)) on conflict do nothing;end if;return new;end $$;
create trigger friend_ranking_final after update of quiz_ranking_state on public.events for each row execute function public.freeze_friend_ranking();
insert into public.friend_final_rankings select id,public.friend_leaderboard(id) from public.events where quiz_ranking_state='revealed';

create function public.get_friend_snapshot(p_event uuid,p_staff boolean default false) returns jsonb language plpgsql stable security definer set search_path='' as $$
declare v_participant uuid;e public.events;v_block text;begin
 select * into e from public.events where id=p_event;if not found then raise exception 'FORBIDDEN';end if;
 if p_staff then if not public.is_event_admin(p_event) then raise exception 'FORBIDDEN';end if;
 else
  select p.id into v_participant from public.participant_bindings b join public.participants p on p.id=b.participant_id where b.event_id=p_event and b.auth_user_id=auth.uid() and p.status<>'inactive';
  if v_participant is null or e.status in ('draft','archived') then raise exception 'REGISTRATION_REQUIRED';end if;
 end if;
 v_block:=public.quiz_block_reason(p_event);
 return jsonb_build_object('code',(select code from public.friend_codes where participant_id=v_participant),'canSubmit',v_block is null,'blockReason',v_block,
 'rankingState',e.quiz_ranking_state,'count',(select count(*) from public.acquaintances where participant_id=v_participant),
 'leaderboard',case when e.quiz_ranking_state='hidden' then '[]'::jsonb when e.quiz_ranking_state='revealed' then coalesce((select rankings from public.friend_final_rankings where event_id=p_event),'[]'::jsonb) else public.friend_leaderboard(p_event) end,
 'entries',coalesce((select jsonb_agg(jsonb_build_object('id',a.id,'nickname',p.nickname,'origin',a.origin,'hobby',a.hobby,'likes',a.likes,'dislikes',a.dislikes,'createdAt',a.created_at) order by a.created_at desc) from (select * from public.acquaintances where participant_id=v_participant order by created_at desc limit 200)a join public.participants p on p.id=a.friend_id),'[]'::jsonb));
end $$;
create function public.add_acquaintance(p_event uuid,p_payload jsonb) returns void language plpgsql security definer set search_path='' as $$
declare v_participant uuid;v_friend uuid;v_name text;v_code text;v_block text;begin
 perform 1 from public.events where id=p_event for share;
 select p.id into v_participant from public.participant_bindings b join public.participants p on p.id=b.participant_id where b.event_id=p_event and b.auth_user_id=auth.uid() and p.status<>'inactive' for update of p;
 if v_participant is null then raise exception 'REGISTRATION_REQUIRED';end if;
 v_block:=public.quiz_block_reason(p_event);if v_block is not null then raise exception 'QUIZ_BLOCKED_%',upper(v_block);end if;
 if p_payload is null or jsonb_typeof(p_payload)<>'object' or octet_length(p_payload::text)>4096 then raise exception 'VALIDATION_ERROR';end if;
 v_code:=upper(regexp_replace(trim(coalesce(p_payload->>'code','')),'^K[- ]?','','i'));
 select c.participant_id,p.nickname into v_friend,v_name from public.friend_codes c join public.participants p on p.id=c.participant_id where c.event_id=p_event and c.code=v_code and p.status<>'inactive';
 if v_friend is null or lower(trim(coalesce(p_payload->>'nickname','')))<>lower(v_name) then raise exception 'FRIEND_NOT_FOUND';end if;
 if v_friend=v_participant then raise exception 'SELF_FRIEND';end if;
 if length(trim(coalesce(p_payload->>'origin',''))) not between 2 and 120 or length(trim(coalesce(p_payload->>'hobby',''))) not between 2 and 160
  or length(trim(coalesce(p_payload->>'likes',''))) not between 2 and 160 or length(trim(coalesce(p_payload->>'dislikes',''))) not between 2 and 160 or (p_payload->>'met') is distinct from 'true' then raise exception 'VALIDATION_ERROR';end if;
 if not public.consume_registration_limit('friend:'||v_participant::text,100) then raise exception 'RATE_LIMITED';end if;
 insert into public.acquaintances(event_id,participant_id,friend_id,origin,hobby,likes,dislikes) values(p_event,v_participant,v_friend,trim(p_payload->>'origin'),trim(p_payload->>'hobby'),trim(p_payload->>'likes'),trim(p_payload->>'dislikes')) on conflict(participant_id,friend_id) do nothing;
end $$;
revoke all on function public.ensure_friend_code(uuid,uuid),public.friend_code_on_registration(),public.friend_leaderboard(uuid),public.freeze_friend_ranking(),public.get_friend_snapshot(uuid,boolean),public.add_acquaintance(uuid,jsonb) from public,anon,authenticated;
grant execute on function public.get_friend_snapshot(uuid,boolean),public.add_acquaintance(uuid,jsonb) to authenticated;
