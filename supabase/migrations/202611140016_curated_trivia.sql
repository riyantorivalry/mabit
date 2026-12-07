-- Curated references checked against Quran.com and Sahih al-Bukhari/Muslim on 2026-11-14.
alter table public.quiz_questions add column starter_code text;
create unique index quiz_starter_once on public.quiz_questions(event_id,starter_code) where starter_code is not null;
create or replace function public.seed_event_quiz(p_event uuid) returns void language plpgsql security definer set search_path='' as $$
declare item jsonb;question jsonb;t uuid;begin
 perform 1 from public.events where id=p_event for update;
 if exists(select 1 from public.events where id=p_event and quiz_ranking_state='revealed') then return;end if;
 for item in select value from jsonb_array_elements($catalog$[
  {"code":"adab","title":"Adab sehari-hari","description":"Trivia adab dari hadis sahih dan keseharian Nabi.","questions":[
    {"code":"adab-makan","prompt":"Saat tangan Umar bin Abi Salamah bergerak ke berbagai sisi hidangan, Nabi mengajarinya makan dari bagian mana?","options":["Bagian paling tengah","Bagian yang paling dekat","Bagian di depan orang lain","Bagian yang paling banyak"],"correct":1,"explanation":"Umar yang masih kecil diajari menyebut nama Allah, memakai tangan kanan, dan mengambil makanan yang dekat. Adab makan diajarkan lewat bimbingan langsung yang sederhana.","source":"Sahih al-Bukhari 5376 — https://sunnah.com/bukhari:5376"},
    {"code":"adab-kuat","prompt":"Menurut Nabi dalam hadis Bukhari 6114, siapa yang disebut benar-benar kuat?","options":["Yang selalu menang bergulat","Yang paling keras berbicara","Yang mampu mengendalikan diri saat marah","Yang tidak pernah berbeda pendapat"],"correct":2,"explanation":"Kekuatan dalam hadis ini dikaitkan dengan pengendalian diri saat marah. Ukurannya ternyata bukan sekadar kemampuan menjatuhkan lawan.","source":"Sahih al-Bukhari 6114 — https://sunnah.com/bukhari:6114"},
    {"code":"adab-rumah","prompt":"Aisyah ditanya apa yang Nabi lakukan di rumah. Apa jawabannya?","options":["Membantu keluarganya","Selalu menyendiri sepanjang hari","Hanya menerima tamu","Menyerahkan semua urusan rumah kepada orang lain"],"correct":0,"explanation":"Aisyah menceritakan Nabi membantu keluarganya. Ketika waktu salat tiba, beliau keluar untuk salat. Sirah keseharian ini dekat sekali dengan adab di rumah.","source":"Sahih al-Bukhari 676 — https://sunnah.com/bukhari:676"}
  ]},
  {"code":"ukhuwah","title":"Ukhuwah & kerja bareng","description":"Hal menarik tentang saling menguatkan dalam hadis dan sirah.","questions":[
    {"code":"ukhuwah-zalim","prompt":"Nabi mengajarkan menolong saudara yang berbuat zalim juga. Bagaimana caranya?","options":["Membela semua tindakannya","Membantu menyembunyikan kesalahannya","Membiarkannya sampai sadar sendiri","Mencegahnya berbuat zalim"],"correct":3,"explanation":"Para sahabat juga bertanya tentang hal ini. Nabi menjelaskan bahwa mencegah seseorang berbuat zalim adalah bentuk pertolongan kepadanya. Saling mendukung tetap punya arah yang benar.","source":"Sahih al-Bukhari 2444 — https://sunnah.com/bukhari:2444"},
    {"code":"ukhuwah-jari","prompt":"Saat mengumpamakan orang beriman sebagai bangunan yang saling menguatkan, gerakan apa yang Nabi lakukan?","options":["Menunjuk ke langit","Menautkan jari-jari kedua tangan","Mengangkat satu jari saja","Menepuk lantai"],"correct":1,"explanation":"Nabi menautkan jari-jari sebagai gambaran bagian bangunan yang saling menguatkan. Pesan kerja bareng dijelaskan dengan gerakan yang mudah diingat.","source":"Sahih al-Bukhari 481 — https://sunnah.com/bukhari:481"},
    {"code":"ukhuwah-tamu","prompt":"Dalam kisah tamu Nabi di rumah seorang Ansar, mengapa tuan rumah memadamkan lampu saat makan?","options":["Agar tamunya segera pulang","Karena semua orang sudah selesai makan","Agar tampak ikut makan padahal mendahulukan tamunya","Agar tidak perlu menyiapkan hidangan"],"correct":2,"explanation":"Pasangan Ansar itu berpura-pura ikut makan sambil mendahulukan tamunya saat makanan terbatas. Riwayat ini menggambarkan sikap mengutamakan orang lain, terkait QS Al-Hasyr 59:9.","source":"Sahih al-Bukhari 3798 — https://sunnah.com/bukhari:3798"}
  ]},
  {"code":"amanah","title":"Amanah & tanggung jawab","description":"Amanah dalam kisah Al-Qur’an dan perjalanan Nabi.","questions":[
    {"code":"amanah-pemandu","prompt":"Saat hijrah, Nabi dan Abu Bakar mempercayai pemandu ahli yang saat itu masih mengikuti agama siapa?","options":["Kaum musyrik Quraisy","Kaum Nasrani Najran","Kaum Yahudi Madinah","Kaum Majusi Persia"],"correct":0,"explanation":"Riwayat hijrah menyebut seorang pemandu ahli yang masih menganut agama kaum musyrik Quraisy. Nabi dan Abu Bakar mempercayakan kendaraan kepadanya. Keahlian dan kepercayaan hadir dalam perencanaan perjalanan itu.","source":"Sahih al-Bukhari 3905 — https://sunnah.com/bukhari:3905"},
    {"code":"amanah-upah","prompt":"Dalam kisah tiga orang terkurung di gua, upah pekerja yang tertinggal dikembangkan. Apa yang akhirnya diberikan kepada pekerja itu?","options":["Upah awalnya saja","Separuh hasilnya","Seluruh hasil pengembangan upahnya","Hadiah kecil sebagai pengganti"],"correct":2,"explanation":"Salah seorang menceritakan upah yang dikembangkan hingga menjadi banyak harta. Ketika pekerjanya kembali, seluruh hasil itu diserahkan kepadanya. Amanah menjadi inti kisah, bukan sekadar menyimpan upah awal.","source":"Sahih al-Bukhari 2272 — https://sunnah.com/bukhari:2272"},
    {"code":"amanah-yusuf","prompt":"Saat meminta mengelola perbendaharaan negeri, dua kualitas apa yang Yusuf sebut dalam QS Yusuf 12:55?","options":["Kuat dan kaya","Pandai berbicara dan terkenal","Muda dan terpandang","Pandai menjaga dan berpengetahuan"],"correct":3,"explanation":"Yusuf menyebut dirinya hafiz dan alim: mampu menjaga serta berpengetahuan. Tanggung jawab besar dikaitkan dengan kemampuan menjaga amanah dan kecakapan mengerjakannya.","source":"QS Yusuf 12:55 — https://quran.com/12/55"}
  ]},
  {"code":"digital","title":"Bijak di dunia digital","description":"Trivia tentang kabar, prasangka, dan menjaga ucapan; dekat dengan dunia online.","questions":[
    {"code":"digital-tabayun","prompt":"QS Al-Hujurat 49:6 memerintahkan memeriksa berita dari orang fasik. Kerugian apa yang disebut sebagai alasannya?","options":["Kehilangan kesempatan menjadi terkenal","Mencelakai suatu kaum tanpa tahu lalu menyesal","Tidak menjadi orang pertama yang menyebarkan","Kabar menjadi kurang menarik"],"correct":1,"explanation":"Ayat itu mengingatkan akibat mencelakai orang karena ketidaktahuan, lalu menyesal. Memeriksa kabar sebelum meneruskannya di grup adalah penerapan nilai ini; ayatnya tidak khusus membahas internet.","source":"QS Al-Hujurat 49:6 — https://quran.com/49/6"},
    {"code":"digital-ghibah","prompt":"Dalam QS Al-Hujurat 49:12, menggunjing diumpamakan dengan tindakan apa?","options":["Memakan daging saudara yang sudah mati","Membakar kebun sendiri","Meminum air laut","Membangun rumah tanpa pintu"],"correct":0,"explanation":"Ayat ini memakai perumpamaan yang kuat untuk menunjukkan buruknya menggunjing, sekaligus melarang prasangka berdosa dan mencari-cari kesalahan. Menjaga percakapan digital adalah salah satu penerapan nilainya.","source":"QS Al-Hujurat 49:12 — https://quran.com/49/12"},
    {"code":"digital-hudhud","prompt":"Setelah mendengar kabar hudhud, apa tanggapan Sulaiman dalam QS An-Naml 27:27?","options":["Langsung mengumumkan kabar itu","Melarang semua kabar baru","Memeriksa apakah hudhud berkata benar","Mengabaikan tanpa memeriksa"],"correct":2,"explanation":"Sulaiman menyatakan akan memeriksa kebenaran kabar itu. Kisah ini menarik sebagai pengingat untuk menilai informasi sebelum bertindak, termasuk saat menerima kabar online. Konteks ayatnya adalah kabar hudhud.","source":"QS An-Naml 27:27 — https://quran.com/27/27"}
  ]},
  {"code":"kebiasaan","title":"Kebiasaan baik pemuda","description":"Kebiasaan kecil dan merawat diri dalam Al-Qur’an serta hadis sahih.","questions":[
    {"code":"kebiasaan-maryam","prompt":"Dalam QS Maryam 19:26, setelah melahirkan, Maryam diperintahkan melakukan tiga hal apa?","options":["Pergi, berdagang, dan bekerja","Berbicara, berdebat, dan menjelaskan","Berjalan, berlari, dan mendaki","Makan, minum, dan menenangkan hati"],"correct":3,"explanation":"Ayat 26 menyebut makan, minum, dan menenangkan hati. Pertanyaan ini khusus tentang ayat 26: ayat 25 sebelumnya menyebut menggoyang pangkal pohon kurma. Jadi, jangan menyebut makan sebagai perintah paling pertama dalam seluruh rangkaian kisah.","source":"QS Maryam 19:25–26 — https://quran.com/19/26"},
    {"code":"kebiasaan-rutin","prompt":"Menurut hadis Bukhari 6464, amal seperti apa yang paling dicintai Allah?","options":["Yang paling ramai dibicarakan","Yang rutin dilakukan meskipun sedikit","Yang banyak tetapi langsung ditinggalkan","Yang selalu terlihat orang lain"],"correct":1,"explanation":"Nabi menyebut amal yang terus dilakukan meskipun sedikit. Ini memberi arah untuk membangun kebiasaan baik yang mampu dijaga, sambil tetap berbuat dengan benar dan tidak berlebihan.","source":"Sahih al-Bukhari 6464 — https://sunnah.com/bukhari:6464"},
    {"code":"kebiasaan-jalan","prompt":"Dalam hadis tentang cabang iman, tindakan sederhana di jalan apa yang Nabi sebut?","options":["Berjalan paling cepat","Menghitung orang yang lewat","Menyingkirkan sesuatu yang mengganggu jalan","Selalu berjalan sendirian"],"correct":2,"explanation":"Menyingkirkan sesuatu yang membahayakan atau mengganggu jalan disebut sebagai cabang iman. Tindakan yang terlihat kecil pun punya tempat dalam ajaran kebaikan.","source":"Sahih Muslim 35b — https://sunnah.com/muslim:35b"}
  ]}
]
$catalog$::jsonb) loop
  insert into public.quiz_themes(event_id,title,description,published,seed_code) values(p_event,item->>'title',item->>'description',true,item->>'code') on conflict(event_id,seed_code) do nothing;
  select id into t from public.quiz_themes where event_id=p_event and seed_code=item->>'code';
  for question in select value from jsonb_array_elements(item->'questions') loop
   insert into public.quiz_questions(event_id,theme_id,prompt,options,correct_index,explanation,source,published,starter_code)
   values(p_event,t,question->>'prompt',array(select jsonb_array_elements_text(question->'options')),(question->>'correct')::int,question->>'explanation',question->>'source',true,question->>'code') on conflict do nothing;
  end loop;
 end loop;
 -- Only retire untouched scenario fixtures that nobody has opened; retain scored history and admin edits.
 update public.quiz_questions q set published=false,version=version+1 where q.event_id=p_event and q.starter_code is null and q.version=1
 and q.prompt in(select jsonb_array_elements_text($old$["Temanmu sedang cerita, tapi kamu ingin menanggapi. Apa yang paling pas?","Kamu beda pendapat saat diskusi kelompok. Apa yang sebaiknya kamu lakukan?","Kamu tidak sengaja menumpahkan minuman teman. Langkah pertama yang baik?","Ada anggota baru yang belum kenal siapa-siapa. Apa yang bisa kamu lakukan?","Satu anggota kurang nyaman bicara di depan banyak orang. Bagaimana mengajaknya ikut?","Waktu tugas kelompok tinggal sedikit. Apa yang paling membantu?","Kamu meminjam alat untuk misi. Setelah selesai, sebaiknya bagaimana?","Kamu menemukan dompet di lokasi mabit. Apa yang paling tepat?","Tugasmu ternyata belum selesai sesuai janji. Apa yang sebaiknya kamu lakukan?","Kamu menerima info mengejutkan yang belum jelas sumbernya. Apa langkah yang baik?","Kamu mau unggah foto teman yang sedang tertidur saat istirahat. Apa yang paling pas?","Ada pesan pribadi teman yang berisi masalahnya. Bagaimana menjaganya?","Kamu ingin mulai kebiasaan baik setelah mabit. Cara yang paling masuk akal?","Kamu melihat sampah tertinggal setelah sesi selesai. Apa yang bisa kamu lakukan?","Teman mengingatkan kesalahanmu dengan baik. Respons yang membantu?"]$old$::jsonb))
 and not exists(select 1 from public.quiz_attempts a where a.question_id=q.id)
 and not exists(select 1 from public.quiz_answers a where a.question_id=q.id);
end $$;
revoke all on function public.seed_event_quiz(uuid) from public,anon,authenticated;
do $$declare e record;begin for e in select id from public.events where quiz_ranking_state<>'revealed' loop perform public.seed_event_quiz(e.id);end loop;end $$;

alter function public.manage_quiz(uuid,text,uuid,integer,jsonb) rename to manage_quiz_before_content_policy;
create function public.manage_quiz(p_event uuid,p_action text,p_id uuid,p_version integer,p_payload jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
declare t public.quiz_themes;begin
 if not public.is_event_admin(p_event) then raise exception 'FORBIDDEN';end if;
 perform 1 from public.events where id=p_event for update;
 if p_action='theme' then
  select * into t from public.quiz_themes where id=p_id and event_id=p_event;
  if p_id is null or t.id is null or t.seed_code is null or t.seed_code not in ('adab','ukhuwah','amanah','digital','kebiasaan') or t.title is distinct from trim(p_payload->>'title') then raise exception 'THEME_FIXED';end if;
 elsif p_action='question' then
  select * into t from public.quiz_themes where id=(p_payload->>'themeId')::uuid and event_id=p_event;
  if t.id is null or t.seed_code is null or t.seed_code not in ('adab','ukhuwah','amanah','digital','kebiasaan') then raise exception 'THEME_FIXED';end if;
  if p_payload->>'published'='true' then
   if length(trim(coalesce(p_payload->>'source','')))<8 or coalesce(p_payload->>'source','')!~'https://[^[:space:]]+' then raise exception 'SOURCE_REQUIRED';end if;
   if p_payload->>'themeFit' is distinct from 'true' or p_payload->>'sourceChecked' is distinct from 'true' then raise exception 'CONTENT_REVIEW_REQUIRED';end if;
  end if;
 end if;
 return public.manage_quiz_before_content_policy(p_event,p_action,p_id,p_version,p_payload);
end $$;
revoke all on function public.manage_quiz_before_content_policy(uuid,text,uuid,integer,jsonb),public.manage_quiz(uuid,text,uuid,integer,jsonb) from public,anon,authenticated;
grant execute on function public.manage_quiz(uuid,text,uuid,integer,jsonb) to authenticated;
