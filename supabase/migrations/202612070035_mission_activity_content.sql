-- Refresh activity content without changing point limits, rubric keys, or review history.
create function public.mission_activity_content(p_code integer)
returns table(title text,instructions text,rubric jsonb)
language sql immutable set search_path='' as $$
 select v.title,v.instructions,v.rubric::jsonb from (values
 (2,'Pesan Terpisah','Susun rencana aksi pemuda di majlis menggunakan empat kartu digital: Sambut, Dengar, Sepakati, Bergerak. Bagikan petunjuk, lakukan tabayun dan musyawarah, lalu kirim urutan, alasan dari kartu, keterlibatan anggota, serta pelajaran ukhuwah. Durasi 15 menit; koreksi boleh selama sesi terbuka, tanpa batas tiga percobaan.','[]'),
 (3,'Tujuh Poin Ilmu','Dengarkan ceramah ustadz dengan tertib. Setelah kajian dan sesi dibuka, satukan catatan kelompok lalu tulis tepat tujuh poin penting yang benar-benar disampaikan, bernomor 1–7, satu poin per baris. Maksimal 1.000 karakter; jangan mengarang dalil atau menambah materi. Durasi rangkuman 15–20 menit.','[{"key":"action","label":"Kelengkapan tujuh poin","max":15},{"key":"empathy","label":"Kesesuaian dengan materi ustadz","max":15},{"key":"inclusion","label":"Kejelasan rangkuman kelompok","max":10}]'),
 (4,'Jembatan Amanah','Bangun jembatan dengan tepat dua kertas: satu rata sebagai alas, satu dilipat zigzag di atas alas. Kedua ujung kertas bertumpu pada dua penyangga rendah yang stabil, tanpa penyangga tengah atau bahan penguat lain. Tambahkan koin sejenis satu per satu di tengah dan uji 10 detik tanpa dipegang. Laporkan peran, rancangan, percobaan, dan jumlah koin yang bertahan. Durasi 15 menit.','[{"key":"function","label":"Uji fungsi","max":20},{"key":"roles","label":"Pembagian peran","max":10},{"key":"strategy","label":"Penjelasan strategi","max":10}]'),
 (5,'Kebaikan yang Menggerakkan','Pilih satu area kebersihan yang masih tersedia: aula majlis dan kamar mandi dalam aula; halaman samping; dapur; depan asrama dan tangga; toilet luar dan bawah tangga; ruang tamu depan dan ruang atas. Ambil tugas di aplikasi, bagi peran sesuai kemampuan, bersihkan dengan aman, lalu laporkan kondisi sebelum/sesudah. Durasi 10–15 menit.','[]')
 ) v(code,title,instructions,rubric) where v.code=p_code;
$$;
revoke all on function public.mission_activity_content(integer) from public,anon,authenticated;

-- The existing prepare command keeps its authorization and idempotency checks.
create function public.apply_mission_activity_content() returns trigger
language plpgsql security definer set search_path='' as $$
declare c record;begin
 select * into c from public.mission_activity_content(new.code);
 if found then new.title:=c.title;new.instructions:=c.instructions;new.rubric:=c.rubric;end if;
 return new;
end $$;
revoke all on function public.apply_mission_activity_content() from public,anon,authenticated;
create trigger mission_activity_defaults before insert on public.missions
 for each row execute function public.apply_mission_activity_content();

-- Keep missions that already have participant submissions as historical records.
update public.missions m set title=c.title,instructions=c.instructions,rubric=c.rubric
from (select code,c.* from generate_series(2,5) code
 cross join lateral public.mission_activity_content(code) c) c
where m.code=c.code and not exists(
 select 1 from public.mission_assignments a join public.mission_submissions s on s.assignment_id=a.id
 where a.mission_id=m.id
);

create function public.ensure_activity_care_tasks(p_event uuid) returns void
language sql security definer set search_path='' as $$
 insert into public.care_tasks(event_id,description)
 select p_event,d from unnest(array[
 'Bersih-bersih aula majlis + kamar mandi dalam aula.',
 'Kumpulkan dan buang sampah di area halaman samping ke tempat sampah yang ditentukan.',
 'Bersih-bersih area dapur.',
 'Bersih-bersih area depan asrama + tangga.',
 'Bersih-bersih toilet luar + bawah tangga.',
 'Bersih-bersih ruang tamu depan + ruang atas.'
 ]) d where not exists(select 1 from public.care_tasks t where t.event_id=p_event and t.description=d);
$$;
revoke all on function public.ensure_activity_care_tasks(uuid) from public,anon,authenticated;

-- One set per event, even when multiple groups receive Mission 5 assignments.
create or replace function public.seed_self_care_tasks() returns trigger
language plpgsql security definer set search_path='' as $$begin
 if exists(select 1 from public.missions where id=new.mission_id and code=5) then
  perform public.ensure_activity_care_tasks(new.event_id);
 end if;return new;
end $$;

-- Replace only unclaimed legacy defaults; preserve claimed and custom tasks.
delete from public.care_tasks where assignment_id is null and description in (
 'Rapikan satu area yang dipakai kelompok: kembalikan perlengkapan ringan ke tempatnya, lalu laporkan perubahan sebelum dan sesudah.',
 'Kumpulkan sampah ringan di satu area yang diizinkan. Jangan ambil benda tajam atau sampah berbahaya. Buang ke tempatnya dan laporkan hasilnya.',
 'Siapkan ulang area duduk kelompok: susun alas atau kursi ringan yang boleh dipindah, pastikan jalur lewat tidak terhalang, lalu laporkan hasilnya.',
 'Rapikan area kelompok dan kembalikan perlengkapan ringan ke tempatnya. Laporkan pembagian tugas dan perubahan sebelum/sesudah melalui aplikasi.'
);
select public.ensure_activity_care_tasks(event_id) from (
 select distinct event_id from public.mission_assignments a
 where exists(select 1 from public.missions m where m.id=a.mission_id and m.code=5)
) events;
