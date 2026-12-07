-- Personal quiz scores are independent of the cooperative Lentera ledger.
create table public.quiz_themes (
 id uuid primary key default gen_random_uuid(), event_id uuid not null references public.events,
 title text not null check(length(trim(title)) between 3 and 100),
 description text not null default '' check(length(description)<=500),
 published boolean not null default false, version integer not null default 1,
 seed_code text, unique(id,event_id), unique(event_id,seed_code)
);
create table public.quiz_questions (
 id uuid primary key default gen_random_uuid(),event_id uuid not null,theme_id uuid not null,
 prompt text not null check(length(trim(prompt)) between 5 and 1000),
 options text[] not null check(cardinality(options)=4 and array_ndims(options)=1),
 correct_index integer not null check(correct_index between 0 and 3),
 explanation text not null check(length(trim(explanation)) between 3 and 1500),
 source text not null default '' check(length(source)<=500),
 published boolean not null default false,version integer not null default 1,
 foreign key(theme_id,event_id) references public.quiz_themes(id,event_id),unique(id,event_id)
);
create table public.quiz_answers (
 participant_id uuid not null,event_id uuid not null,question_id uuid not null,
 selected_index integer not null check(selected_index between 0 and 3),
 is_correct boolean not null,points integer not null check(points in (0,10)),
 submitted_at timestamptz not null default clock_timestamp(),
 primary key(participant_id,question_id),
 foreign key(participant_id,event_id) references public.participants(id,event_id),
 foreign key(question_id,event_id) references public.quiz_questions(id,event_id),
 check(points=case when is_correct then 10 else 0 end)
);
create index quiz_questions_theme on public.quiz_questions(event_id,theme_id);
create index quiz_answers_event on public.quiz_answers(event_id,participant_id);
do $$ declare t text; begin
 foreach t in array array['quiz_themes','quiz_questions','quiz_answers'] loop
  execute format('alter table public.%I enable row level security',t);
  execute format('revoke all on public.%I from anon,authenticated',t);
  execute format('grant all on public.%I to service_role',t);
 end loop;
end $$;

create function public.get_quiz_snapshot(p_event uuid,p_staff boolean default false) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare v_participant uuid;v_status text;
begin
 select status into v_status from public.events where id=p_event;
 if not found then raise exception 'FORBIDDEN';end if;
 if p_staff then
  if not public.is_event_admin(p_event) then raise exception 'FORBIDDEN';end if;
 else
  select p.id into v_participant from public.participant_bindings b join public.participants p on p.id=b.participant_id
   where b.auth_user_id=auth.uid() and b.event_id=p_event and p.status<>'inactive';
  if v_participant is null or v_status in ('draft','archived') then raise exception 'REGISTRATION_REQUIRED';end if;
 end if;
 return jsonb_build_object('canPlay',v_status='live','score',
  (select coalesce(sum(points),0) from public.quiz_answers where participant_id=v_participant and event_id=p_event),
  'themes',coalesce((select jsonb_agg(jsonb_build_object('id',t.id,'title',t.title,'description',t.description,
   'published',t.published,'version',t.version) order by t.title) from public.quiz_themes t
   where t.event_id=p_event and (p_staff or t.published)),'[]'::jsonb),
  'questions',coalesce((select jsonb_agg(jsonb_build_object(
   'id',q.id,'themeId',q.theme_id,'prompt',q.prompt,'options',q.options,'published',q.published,'version',q.version,
   'hasAnswers',case when p_staff then exists(select 1 from public.quiz_answers a where a.question_id=q.id) else null end,
   -- The answer key and explanation are never sent before this participant answers.
   'correctIndex',case when p_staff or a.question_id is not null then q.correct_index else null end,
   'explanation',case when p_staff or a.question_id is not null then q.explanation else null end,
   'source',case when p_staff or a.question_id is not null then q.source else null end,
   'answer',case when a.question_id is not null then jsonb_build_object('selectedIndex',a.selected_index,
    'correct',a.is_correct,'points',a.points) else null end) order by q.id)
   from public.quiz_questions q join public.quiz_themes t on t.id=q.theme_id
   left join public.quiz_answers a on a.question_id=q.id and a.participant_id=v_participant
   where q.event_id=p_event and (p_staff or (t.published and q.published))),'[]'::jsonb));
end $$;

create function public.answer_quiz(p_event uuid,p_question uuid,p_selected integer) returns jsonb
language plpgsql security definer set search_path='' as $$
declare v_participant uuid;q public.quiz_questions;a public.quiz_answers;v_status text;
begin
 select status into v_status from public.events where id=p_event for share;
 select p.id into v_participant from public.participant_bindings b join public.participants p on p.id=b.participant_id
  where b.auth_user_id=auth.uid() and b.event_id=p_event and p.status<>'inactive' for update of p;
 if v_participant is null then raise exception 'REGISTRATION_REQUIRED';end if;
 -- Lock event -> participant -> question. Concurrent retries cannot earn twice.
 if p_selected is null or p_selected not between 0 and 3 then raise exception 'VALIDATION_ERROR';end if;
 select * into q from public.quiz_questions where id=p_question and event_id=p_event for update;
 if not found then raise exception 'QUESTION_UNAVAILABLE';end if;
 if v_status in ('draft','archived') then raise exception 'QUIZ_CLOSED';end if;
 select * into a from public.quiz_answers where participant_id=v_participant and question_id=p_question;
 if found then
  if a.selected_index<>p_selected then raise exception 'ALREADY_ANSWERED';end if;
  return jsonb_build_object('saved',true); -- Replay after a lost connection, without adding points.
 end if;
 if v_status<>'live' then raise exception 'QUIZ_CLOSED';end if;
 if not q.published or not exists(select 1 from public.quiz_themes t where t.id=q.theme_id and t.published) then
  raise exception 'QUESTION_UNAVAILABLE';end if;
 insert into public.quiz_answers(participant_id,event_id,question_id,selected_index,is_correct,points)
 values(v_participant,p_event,p_question,p_selected,p_selected=q.correct_index,case when p_selected=q.correct_index then 10 else 0 end);
 return jsonb_build_object('saved',true);
end $$;

create function public.manage_quiz(p_event uuid,p_action text,p_id uuid,p_version integer,p_payload jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare v_id uuid;v_theme public.quiz_themes;q public.quiz_questions;v_options text[];v_correct integer;v_status text;
begin
 if not public.is_event_admin(p_event) then raise exception 'FORBIDDEN';end if;
 if p_payload is null or jsonb_typeof(p_payload)<>'object' or octet_length(p_payload::text)>16384 then raise exception 'VALIDATION_ERROR';end if;
 select status into v_status from public.events where id=p_event for update;
 if v_status='archived' then raise exception 'QUIZ_CLOSED';end if;
 if p_action='theme' then
  if jsonb_typeof(p_payload->'title') is distinct from 'string' or length(trim(p_payload->>'title')) not between 3 and 100
   or jsonb_typeof(p_payload->'description') is distinct from 'string' or length(p_payload->>'description')>500
   or jsonb_typeof(p_payload->'published') is distinct from 'boolean' then raise exception 'VALIDATION_ERROR';end if;
  if p_id is null then
   insert into public.quiz_themes(event_id,title,description,published) values(p_event,trim(p_payload->>'title'),trim(p_payload->>'description'),(p_payload->>'published')::boolean) returning id into v_id;
  else
   select * into v_theme from public.quiz_themes where id=p_id and event_id=p_event for update;
   if not found then raise exception 'FORBIDDEN';end if;
   if p_version is distinct from v_theme.version then raise exception 'VERSION_CONFLICT';end if;
   update public.quiz_themes set title=trim(p_payload->>'title'),description=trim(p_payload->>'description'),published=(p_payload->>'published')::boolean,
    version=version+1 where id=p_id returning id into v_id;
  end if;
 elsif p_action='question' then
  select * into v_theme from public.quiz_themes where id=(p_payload->>'themeId')::uuid and event_id=p_event;
  if not found then raise exception 'FORBIDDEN';end if;
  if jsonb_typeof(p_payload->'prompt') is distinct from 'string' or length(trim(p_payload->>'prompt')) not between 5 and 1000
   or jsonb_typeof(p_payload->'explanation') is distinct from 'string' or length(trim(p_payload->>'explanation')) not between 3 and 1500
   or jsonb_typeof(p_payload->'source') is distinct from 'string' or length(p_payload->>'source')>500
   or jsonb_typeof(p_payload->'published') is distinct from 'boolean'
   or jsonb_typeof(p_payload->'options') is distinct from 'array' then raise exception 'VALIDATION_ERROR';end if;
  if jsonb_array_length(p_payload->'options')<>4 or exists(select 1 from jsonb_array_elements(p_payload->'options') x where jsonb_typeof(x)<>'string') then raise exception 'VALIDATION_ERROR';end if;
  select array_agg(trim(value) order by ord) into v_options from jsonb_array_elements_text(p_payload->'options') with ordinality as x(value,ord);
  if exists(select 1 from unnest(v_options) x where length(x) not between 1 and 300)
   or (select count(distinct lower(x)) from unnest(v_options) x)<>4
   or jsonb_typeof(p_payload->'correctIndex') is distinct from 'number' then raise exception 'VALIDATION_ERROR';end if;
  if (p_payload->>'correctIndex')::numeric not in (0,1,2,3) then raise exception 'VALIDATION_ERROR';end if;
  v_correct:=(p_payload->>'correctIndex')::integer;
  if p_id is null then
   insert into public.quiz_questions(event_id,theme_id,prompt,options,correct_index,explanation,source,published)
    values(p_event,v_theme.id,trim(p_payload->>'prompt'),v_options,v_correct,trim(p_payload->>'explanation'),trim(p_payload->>'source'),(p_payload->>'published')::boolean) returning id into v_id;
  else
   select * into q from public.quiz_questions where id=p_id and event_id=p_event for update;
   if not found then raise exception 'FORBIDDEN';end if;
   if p_version is distinct from q.version then raise exception 'VERSION_CONFLICT';end if;
   -- Once someone has answered, preserve the scored question and answer key. Admin can hide it or add a new question.
   if exists(select 1 from public.quiz_answers where question_id=q.id) and
    (q.theme_id<>v_theme.id or q.prompt<>trim(p_payload->>'prompt') or q.options<>v_options or q.correct_index<>v_correct
     or q.explanation<>trim(p_payload->>'explanation') or q.source<>trim(p_payload->>'source')) then raise exception 'QUESTION_FROZEN';end if;
   update public.quiz_questions set theme_id=v_theme.id,prompt=trim(p_payload->>'prompt'),options=v_options,correct_index=v_correct,
    explanation=trim(p_payload->>'explanation'),source=trim(p_payload->>'source'),published=(p_payload->>'published')::boolean,
    version=version+1 where id=p_id returning id into v_id;
  end if;
 else raise exception 'VALIDATION_ERROR';end if;
 insert into public.audit_logs(event_id,actor_id,action,target_id) values(p_event,auth.uid(),'quiz_'||p_action,v_id);
 return jsonb_build_object('id',v_id);
end $$;

create function public.get_quiz_leaderboard(p_event uuid) returns jsonb
language plpgsql stable security definer set search_path='' as $$
begin
 if not exists(select 1 from public.event_staff where event_id=p_event and auth_user_id=auth.uid() and active and role in ('admin','display')) then raise exception 'FORBIDDEN';end if;
 if exists(select 1 from public.events where id=p_event and game_mode='quiet') then return '[]'::jsonb;end if;
 return coalesce((select jsonb_agg(jsonb_build_object('rank',s.position,'nickname',s.nickname,'score',s.score,'correct',s.correct) order by s.position)
 from (select row_number() over(order by sum(a.points) desc,max(a.submitted_at) filter(where a.is_correct),p.id) as position,
  p.nickname,sum(a.points) as score,count(*) filter(where a.is_correct) as correct
  from public.quiz_answers a join public.participants p on p.id=a.participant_id
  where a.event_id=p_event and p.status<>'inactive'
  group by p.id,p.nickname having sum(a.points)>0
  order by sum(a.points) desc,max(a.submitted_at) filter(where a.is_correct),p.id limit 10) s),'[]'::jsonb);
end $$;

-- Keep the existing aggregate-only projector response; add the quiz nickname leaderboard.
create or replace function public.get_display_snapshot(p_event uuid) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare e public.events;f public.event_finales;v_total bigint;
begin
 if not exists(select 1 from public.event_staff where event_id=p_event and auth_user_id=auth.uid() and active and role in ('admin','display')) then raise exception 'FORBIDDEN';end if;
 select * into e from public.events where id=p_event;if not found then raise exception 'FORBIDDEN';end if;
 select * into f from public.event_finales where event_id=p_event;
 if e.game_mode='quiet' then return jsonb_build_object('title',e.title,'mode','quiet','phase','quiet','serverTime',statement_timestamp(),'total',null,'target',null,'teams','[]'::jsonb,'fragments','[]'::jsonb,'solution',null,'message',null,'quizLeaderboard','[]'::jsonb);end if;
 select coalesce(sum(delta),0) into v_total from public.score_transactions where event_id=p_event;
 return jsonb_build_object('title',e.title,'mode','active','serverTime',statement_timestamp(),
 'phase',case when f.capsule_unlocked_at is not null then 'unlocked' when f.puzzle_completed_at is not null and e.target_energy is not null and v_total>=e.target_energy then 'ready' when f.puzzle_started_at is not null then 'puzzle' else 'progress' end,
 'total',v_total,'target',e.target_energy,
 'teams',coalesce((select jsonb_agg(jsonb_build_object('name',t.companion_name||case when t.label='' then '' else ' · '||t.label end,
   'completed',(select count(*) from public.mission_assignments a where a.team_id=t.id and a.state='completed'),
   'score',(select coalesce(sum(delta),0) from public.score_transactions st where st.team_id=t.id)) order by t.companion_name,t.label)
   from public.teams t where t.event_id=p_event and exists(select 1 from public.mission_assignments a where a.team_id=t.id)),'[]'::jsonb),
 'fragments',coalesce((select jsonb_agg(jsonb_build_object('id',ff.id,'teamName',t.companion_name||case when t.label='' then '' else ' · '||t.label end,
   'body',case when ff.issued_at is not null then ff.body else null end,'issued',ff.issued_at is not null) order by array_position(f.board_order,ff.id))
   from public.finale_fragments ff join public.teams t on t.id=ff.team_id where ff.event_id=p_event),'[]'::jsonb),
 'solution',case when f.puzzle_completed_at is not null then f.puzzle_message else null end,
 'message',case when f.capsule_unlocked_at is not null then f.capsule_message else null end,
 'quizLeaderboard',public.get_quiz_leaderboard(p_event));
end $$;

revoke all on function public.get_quiz_snapshot(uuid,boolean),public.answer_quiz(uuid,uuid,integer),public.manage_quiz(uuid,text,uuid,integer,jsonb),public.get_quiz_leaderboard(uuid) from public,anon;
grant execute on function public.get_quiz_snapshot(uuid,boolean),public.answer_quiz(uuid,uuid,integer),public.manage_quiz(uuid,text,uuid,integer,jsonb),public.get_quiz_leaderboard(uuid) to authenticated;

-- Starter themes are available in existing and future events. All questions are everyday scenarios,
-- not tests of a participant's worship or claims about religious rulings.
create function public.seed_event_quiz(p_event uuid) returns void
language plpgsql security definer set search_path='' as $$
declare t uuid;item jsonb;question jsonb;
begin
 for item in select value from jsonb_array_elements('[
 {"code":"adab","title":"Adab sehari-hari","description":"Pilihan kecil yang bikin orang lain nyaman.","questions":[
 {"prompt":"Temanmu sedang cerita, tapi kamu ingin menanggapi. Apa yang paling pas?","options":["Potong sebelum lupa","Dengarkan sampai selesai, baru tanggapi","Langsung ganti topik","Sibuk lihat HP"],"correct":1,"explanation":"Mendengarkan sampai selesai bikin teman merasa dihargai dan membantu kita memahami ceritanya."},
 {"prompt":"Kamu beda pendapat saat diskusi kelompok. Apa yang sebaiknya kamu lakukan?","options":["Naikkan suara","Sindiri orangnya","Sampaikan alasan dengan sopan dan dengarkan pendapat lain","Tinggalkan kelompok"],"correct":2,"explanation":"Beda pendapat itu wajar. Bahas idenya dengan sopan tanpa merendahkan orangnya."},
 {"prompt":"Kamu tidak sengaja menumpahkan minuman teman. Langkah pertama yang baik?","options":["Minta maaf dan bantu membersihkan","Pura-pura tidak tahu","Salahkan meja","Pergi dulu"],"correct":0,"explanation":"Mengakui kesalahan dan membantu memperbaikinya adalah bentuk tanggung jawab."}]},
 {"code":"ukhuwah","title":"Ukhuwah & kerja bareng","description":"Biar semua teman dapat tempat di kelompok.","questions":[
 {"prompt":"Ada anggota baru yang belum kenal siapa-siapa. Apa yang bisa kamu lakukan?","options":["Tunggu dia mendekat sendiri","Langsung beri tugas paling berat","Abaikan karena sudah punya teman","Ajak kenalan dan kenalkan ke anggota lain"],"correct":3,"explanation":"Sapaan sederhana dan perkenalan membantu teman baru merasa diterima."},
 {"prompt":"Satu anggota kurang nyaman bicara di depan banyak orang. Bagaimana mengajaknya ikut?","options":["Paksa maju","Tawarkan menulis ide atau menyampaikan lewat teman","Beri nilai buruk","Jangan beri peran"],"correct":1,"explanation":"Orang punya cara ikut yang berbeda. Menulis, merancang, dan membantu teman juga berharga."},
 {"prompt":"Waktu tugas kelompok tinggal sedikit. Apa yang paling membantu?","options":["Semua mengerjakan bagian yang sama","Cari siapa yang salah","Sepakati prioritas dan bagi tugas sesuai kemampuan","Bekerja sendiri tanpa bicara"],"correct":2,"explanation":"Prioritas yang jelas dan pembagian tugas membantu kelompok bergerak bareng."}]},
 {"code":"amanah","title":"Amanah & tanggung jawab","description":"Latihan jadi teman yang bisa diandalkan.","questions":[
 {"prompt":"Kamu meminjam alat untuk misi. Setelah selesai, sebaiknya bagaimana?","options":["Kembalikan ke tempatnya dan laporkan kalau ada kerusakan","Tinggalkan di mana saja","Bawa pulang","Serahkan ke orang tanpa memberi tahu"],"correct":0,"explanation":"Menjaga barang pinjaman termasuk merawat, mengembalikan, dan jujur kalau ada masalah."},
 {"prompt":"Kamu menemukan dompet di lokasi mabit. Apa yang paling tepat?","options":["Ambil uangnya saja","Foto semua isinya ke grup umum","Tunggu sampai acara bubar","Serahkan ke panitia agar pemiliknya bisa dicari"],"correct":3,"explanation":"Panitia bisa membantu mengembalikan barang tanpa menyebarkan data pribadi pemiliknya."},
 {"prompt":"Tugasmu ternyata belum selesai sesuai janji. Apa yang sebaiknya kamu lakukan?","options":["Diam saja","Beri tahu kelompok lebih awal dan cari solusi bersama","Bilang sudah selesai","Salahkan teman"],"correct":1,"explanation":"Kabar yang jujur dan cepat memberi kelompok kesempatan untuk membantu mencari jalan keluar."}]},
 {"code":"digital","title":"Bijak di dunia digital","description":"Tetap asyik online sambil menjaga teman.","questions":[
 {"prompt":"Kamu menerima info mengejutkan yang belum jelas sumbernya. Apa langkah yang baik?","options":["Langsung sebar","Ubah judulnya supaya menarik","Cek sumber dan kebenarannya sebelum membagikan","Kirim ke semua grup"],"correct":2,"explanation":"Berhenti sebentar untuk memeriksa sumber membantu kita tidak ikut menyebarkan kabar yang keliru."},
 {"prompt":"Kamu mau unggah foto teman yang sedang tertidur saat istirahat. Apa yang paling pas?","options":["Minta izin dulu dan hormati kalau dia tidak mau","Unggah saja karena lucu","Tambahkan ejekan","Tandai semua akunnya"],"correct":0,"explanation":"Foto juga menyangkut kenyamanan dan privasi. Minta izin sebelum membagikannya."},
 {"prompt":"Ada pesan pribadi teman yang berisi masalahnya. Bagaimana menjaganya?","options":["Jadikan konten","Kirim tangkapan layar ke grup","Pakai untuk bercanda","Jaga privasinya; ajak cari bantuan tepercaya bila perlu"],"correct":3,"explanation":"Cerita pribadi perlu dijaga. Saat teman butuh pertolongan, dampingi untuk mencari orang yang tepat."}]},
 {"code":"kebiasaan","title":"Kebiasaan baik pemuda","description":"Langkah kecil yang bisa dibawa pulang.","questions":[
 {"prompt":"Kamu ingin mulai kebiasaan baik setelah mabit. Cara yang paling masuk akal?","options":["Bikin banyak target sekaligus","Pilih satu langkah kecil dan waktu yang jelas","Tunggu semangat datang","Bandingkan diri terus dengan teman"],"correct":1,"explanation":"Langkah kecil dengan waktu yang jelas lebih mudah dimulai dan diulang."},
 {"prompt":"Kamu melihat sampah tertinggal setelah sesi selesai. Apa yang bisa kamu lakukan?","options":["Tunggu orang lain","Pindahkan ke kursi teman","Buang ke tempatnya dan ajak teman bantu beres-beres","Foto untuk menyalahkan orang"],"correct":2,"explanation":"Peduli tempat bersama bisa dimulai dari tindakan sederhana, tanpa menunggu disuruh."},
 {"prompt":"Teman mengingatkan kesalahanmu dengan baik. Respons yang membantu?","options":["Dengarkan, ucapkan terima kasih, dan pikirkan perbaikannya","Langsung marah","Balas dengan kesalahan dia","Sebarkan ceritanya"],"correct":0,"explanation":"Menerima masukan memberi kita kesempatan untuk belajar. Kalau belum jelas, tanyakan baik-baik."}]}
 ]'::jsonb) loop
  insert into public.quiz_themes(event_id,title,description,published,seed_code)
   values(p_event,item->>'title',item->>'description',true,item->>'code') on conflict(event_id,seed_code) do nothing returning id into t;
  if t is not null then
   for question in select value from jsonb_array_elements(item->'questions') loop
    insert into public.quiz_questions(event_id,theme_id,prompt,options,correct_index,explanation,published)
    values(p_event,t,question->>'prompt',array(select jsonb_array_elements_text(question->'options')),(question->>'correct')::integer,question->>'explanation',true);
   end loop;
  end if;
 end loop;
end $$;
revoke all on function public.seed_event_quiz(uuid) from public,anon,authenticated;
create function public.seed_quiz_on_event() returns trigger language plpgsql security definer set search_path='' as $$
begin perform public.seed_event_quiz(new.id);return new;end $$;
revoke all on function public.seed_quiz_on_event() from public,anon,authenticated;
create trigger event_quiz_starter after insert on public.events for each row execute function public.seed_quiz_on_event();
do $$ declare e record;begin for e in select id from public.events loop perform public.seed_event_quiz(e.id);end loop;end $$;
