# Review Aplikasi Jejak Sahabat

> Tindak lanjut implementasi, keputusan rundown, bukti pengujian, dan batas verifikasi dicatat di [TINDAK-LANJUT-REVIEW-2026-12-06.md](TINDAK-LANJUT-REVIEW-2026-12-06.md). Isi di bawah adalah catatan temuan sebelum perbaikan.

Tanggal: 6 Desember 2026  
Cakupan: software engineering, isolasi antaracara, alur lima sesi/misi, peserta, panitia, proyektor, serta UI/UX dan bahasa.

## 1. Kesimpulan

Fondasi aplikasi sudah cukup kuat untuk sebuah MVP: sesi autentikasi tiap peran dipisahkan, banyak aturan penting dijaga di database, pendaftaran dibatasi per acara, dan transaksi permainan menggunakan versi serta idempotensi. Namun, aplikasi **belum dapat dinyatakan bebas konflik atau siap dipakai untuk operasional tanpa perbaikan**.

Temuan yang paling perlu ditangani:

1. Lima sesi saat ini berjalan **per kelompok**, bukan sebagai lima tahap acara yang wajib selesai bersama. Kelompok tertentu dapat masuk sesi 2 ketika kelompok lain masih di sesi 1.
2. Panitia memiliki dua tindakan bernama mirip, **Tutup sesi** dan **Akhiri sesi**, dengan akibat berbeda terhadap pembukaan sesi berikutnya.
3. Pemulihan tiket belum mencocokkan acara pada kode dengan acara pada halaman. Selain itu, jalur pemulihan tertutup ketika acara berakhir.
4. Kegagalan polling dan perpindahan ke mode hening dapat menghilangkan draf jawaban peserta.
5. Pengaktifan notifikasi pada acara kedua menimpa hubungan notifikasi acara pertama di perangkat yang sama.
6. Fungsi publik untuk membaca acara dapat mengembalikan metadata acara berstatus `draft`.

Review ini tidak mengubah kode aplikasi atau memperbaiki temuan. Skrip pemeriksaan dan tangkapan layar sementara disimpan di `.local`. Simulasi tambahan menggunakan database PGlite terpisah; tidak menulis data peserta atau mengubah konfigurasi acara pengguna di Supabase.

## 2. Metode dan batas pemeriksaan

Pemeriksaan meliputi:

- Struktur route, autentikasi, query cache, form, dan navigasi frontend.
- Migration database, RLS, pembatasan peran, RPC, Edge Functions pendaftaran, serta pemisahan data per acara.
- Alur misi, penyelesaian sesi, penilaian, kuis, penutup, kenangan, dan proyektor.
- Pengujian otomatis yang tersedia dalam proyek.
- Simulasi tambahan isolasi notifikasi, akses metadata draft, dan transisi lima sesi menggunakan seluruh migration saat ini.
- Pemeriksaan browser lokal pada halaman acara yang sudah berakhir, login panitia, dan login proyektor.
- Evaluasi visual melalui tangkapan layar baru serta inspeksi CSS dan komponen.

**Batasan:** seluruh perjalanan peserta–panitia–proyektor pada acara aktif belum dijalankan ulang melalui browser nyata dalam review ini. Acara lokal utama sudah berakhir saat diperiksa. Kamera QR, push lintas perangkat, jaringan HP, unduhan pada perangkat nyata, aksesibilitas dengan pembaca layar, dan keterbacaan dari jarak proyektor belum diverifikasi langsung. Temuan dari pembacaan kode dibedakan dari temuan yang direproduksi melalui simulasi.

Review ini bukan audit penetrasi, audit hukum, atau sertifikasi aksesibilitas. Tidak ada klaim bahwa seluruh kemungkinan kondisi balapan dan seluruh kombinasi peran telah terbukti aman.

### Hasil pemeriksaan

| Pemeriksaan | Hasil |
|---|---|
| Build produksi: `npm.cmd run build` | Berhasil; TypeScript frontend dan bundling selesai |
| Tes: `vitest run --maxWorkers=1 --testTimeout=15000` | **32 file, 180 tes lulus** |
| `npm.cmd run local:test-scripts` | **3 tes lulus** |
| Eksekusi tes default saat beban pemeriksaan paralel | Sempat mengalami 3 timeout; tidak terulang pada eksekusi satu worker |
| Simulasi notifikasi dua acara pada endpoint sama | Terbukti hanya satu hubungan acara tersisa; acara kedua menggantikan acara pertama |
| Pembacaan acara draft sebagai `anon` melalui RPC publik | Terbukti metadata draft dikembalikan |
| Pembukaan sesi 2 sebelum sesi 1 selesai untuk kelompok tersebut | Ditolak |
| Pembukaan sesi 3–5 sebelum pendahulunya selesai | Ditolak dalam simulasi |
| Akhiri sesi 1–5 lalu buka sesi berikutnya secara manual | Berhasil; tidak menambahkan nilai atau completion otomatis |
| Pembukaan sesi 2 ketika kelompok lain masih di sesi 1 | **Berhasil untuk satu kelompok yang sudah memenuhi syarat** |
| Pembukaan sesi 2 setelah tindakan `close` pada sesi 1 saja | Ditolak; `close` tidak menyelesaikan urutan |
| Browser: halaman acara selesai pada lebar 390 px | Tidak ditemukan overflow horizontal pada halaman yang diperiksa |
| Browser: login panitia 1440×900 dan proyektor 1920×1080 | Berhasil dirender; tidak ditemukan overflow horizontal pada halaman login |

Build mengeluarkan peringatan satu chunk JavaScript sekitar **513,54 kB** sebelum gzip. Ini bukan kegagalan build, tetapi perlu ditinjau bersama beban polling dan snapshot.

Artefak pemeriksaan lokal:

- `.local/review-tests-serial.log`
- `.local/review-build.log`
- `.local/review-scripts.log`
- `.local/review-isolation.mjs`
- `.local/review-sessions.mjs`
- `.local/review-ui.mjs` dan `.local/review-ui.json`
- `.local/review-registration.png`, `.local/review-staff.png`, `.local/review-display.png`

## 3. Definisi prioritas

| Prioritas | Arti |
|---|---|
| P1 | Perlu diselesaikan sebelum penggunaan operasional sesuai kebutuhan yang diminta; berpotensi menghambat perjalanan utama, menghilangkan pekerjaan, atau menimbulkan konteks acara yang salah |
| P2 | Perlu diperbaiki untuk konsistensi perilaku, keandalan, privasi metadata, atau kejelasan operasional |
| P3 | Penyempurnaan mutu dan pemeliharaan setelah perilaku utama benar |

Prioritas pada urutan sesi global bergantung pada definisi produk: apabila lima sesi memang merupakan rundown bersama untuk seluruh acara, perilaku saat ini merupakan ketidaksesuaian P1. Apabila rotasi per kelompok memang diinginkan, perilaku tersebut perlu dipertahankan dan dijelaskan secara eksplisit di UI.

## 4. Audit lima sesi

### 4.1 Aturan yang benar-benar diimplementasikan

Ada dua konsep berbeda di database:

- **Misi disetujui:** assignment menjadi `completed`; completion dan nilai dicatat.
- **Sesi diakhiri panitia:** `session_ended_at` diisi; waktu pengerjaan ditutup; tidak otomatis menghasilkan completion atau nilai.

Sesi berikutnya memenuhi syarat urutan apabila seluruh misi sebelumnya **untuk kelompok yang sama** sudah `completed` atau memiliki `session_ended_at`.

Berakhirnya timer saja tidak memenuhi syarat tersebut. Begitu juga tindakan `close`, yang hanya memperpendek batas waktu.

Sumber utama:

- [Aturan server penyelesaian sesi](../supabase/migrations/202611220022_explicit_mission_session_completion.sql), terutama baris 26–68.
- [Aturan pembukaan tab frontend](../src/features/game/MissionTabs.tsx), baris 4–39.
- [Perilaku penutupan waktu lama](../supabase/migrations/202611140003_missions.sql), baris 169–182.
- [Tes perjalanan acara](../supabase/tests/event-flow.test.ts), baris 152–280.

### 4.2 Matriks perilaku saat ini

| Kondisi sesi sebelumnya pada kelompok | Boleh membuka sesi berikutnya? | Catatan |
|---|---|---|
| Belum dibuka | Tidak | Benar |
| Siap dimulai atau sedang dikerjakan | Tidak | Benar |
| Jawaban sudah dikirim, belum disetujui | Tidak | Benar kecuali panitia mengakhiri sesi secara eksplisit |
| Jawaban disetujui | Ya, setelah panitia membuka sesi berikutnya | Tidak perlu menunggu timer habis |
| Timer habis tanpa approval atau `finish_session` | Tidak | Perlu arahan lanjutan yang jelas |
| Panitia menekan `Tutup sesi` (`close`) | Tidak | Berbeda dari ekspektasi umum terhadap namanya |
| Panitia menekan `Akhiri sesi` (`finish_session`) | Ya, setelah pembukaan berikutnya | Tanpa nilai otomatis |
| Kelompok A selesai, kelompok B belum selesai | A dapat masuk sesi berikutnya | Tidak ada penguncian tahap global seluruh acara |

### R01 — P1 bersyarat: urutan sesi dijaga per kelompok, belum sebagai tahap global acara

**Bukti:** direproduksi melalui `.local/review-sessions.mjs`.

Skenario:

1. Sesi 1 dibuka untuk dua kelompok.
2. Panitia mengakhiri sesi 1 untuk kelompok A saja.
3. Kelompok B tetap berada pada sesi 1.
4. Panitia memulai sesi 2.
5. Server berhasil membuka sesi 2 untuk kelompok A dengan respons `groups: 1`.

Implementasi ini konsisten dengan pesan saat ini, “Urutan berlaku per kelompok”. Namun, apabila kebutuhan acara adalah lima sesi bersama secara berurutan, hasilnya belum sesuai: sebagian peserta dapat mengerjakan sesi berbeda pada waktu yang sama.

**Rekomendasi:** untuk rundown bersama, tambahkan status sesi tingkat acara. Pembukaan sesi N harus memerlukan penutupan sesi N−1 di server, terlepas dari kecepatan approval kelompok. Approval tetap boleh membuka kuis sebagai kegiatan pengisi waktu, tanpa membuka tahap acara berikutnya. Seluruh pemeriksaan tetap dibatasi `event_id`.

**Kriteria penerimaan:** selama sesi 1 acara A belum diakhiri panitia, semua permintaan membuka sesi 2 acara A ditolak, termasuk permintaan langsung ke RPC dan permintaan untuk satu kelompok. Sesi acara B tetap independen.

### R02 — P1: `Tutup sesi` dan `Akhiri sesi` menghasilkan transisi berbeda

**Bukti:** direproduksi melalui simulasi SQL dan dibaca pada komponen panitia.

- `Tutup sesi` mengirim tindakan `close`: hanya menghentikan batas waktu.
- `Akhiri sesi Misi N` mengirim `finish_session`: mencatat sesi selesai dan membuka kelayakan urutan berikutnya.

Panitia dapat menutup sesi lewat pengaturan kelompok, lalu mendapati sesi berikutnya masih terkunci. Nama tombol tidak menjelaskan perbedaan yang cukup penting ini.

Sumber: [kontrol sesi panitia](../src/features/game/StaffGamePanel.tsx), baris 430–459 dan 771–792; [aksi close di server](../supabase/migrations/202611140003_missions.sql), baris 179–182.

**Rekomendasi:** sediakan satu tindakan utama **Akhiri sesi** untuk melanjutkan perjalanan. Jika pembatasan waktu sementara masih dibutuhkan, beri nama yang menerangkan akibatnya, misalnya **Hentikan waktu pengerjaan**, disertai penjelasan “Sesi berikutnya tetap terkunci”. Jangan menggunakan dua label yang seolah sinonim.

Konfirmasi perlu menyebut acara, nomor sesi, dan cakupan kelompok: “Akhiri Sesi 1 untuk seluruh kelompok di Mabit Desember? Jawaban yang sudah dikirim tetap tersimpan dan bisa dinilai.”

### R03 — P2: sesi selesai dan transisi berikutnya belum dipresentasikan secara konsisten

**Bukti:** inspeksi komponen.

- Tab mengenali `sessionEndedAt` sebagai “Sesi selesai”.
- Judul panel peserta masih menggunakan `states[a.state]`, sehingga sesi yang diakhiri dapat sekaligus terlihat berstatus waktu habis atau menunggu validasi.
- Pilihan tab peserta yang tersimpan masih diprioritaskan. Setelah panitia mengakhiri sesi, peserta dapat tetap melihat panel lama.
- Tombol menuju misi berikutnya tersedia pada cabang `completed`; penyelesaian melalui `sessionEndedAt` hanya mendapatkan instruksi teks.
- Pemilihan tab otomatis panitia mencari assignment yang belum `completed`, tanpa mengecualikan `sessionEndedAt`, sehingga dapat kembali memilih misi yang sesinya telah diakhiri tetapi belum dinilai.

Sumber: [halaman peserta](../src/features/game/ParticipantGame.tsx), baris 145–156, 230–265; [pemilihan tab panitia](../src/features/game/StaffGamePanel.tsx), baris 54–66; [label status tab](../src/features/game/MissionTabs.tsx), baris 27–39.

**Rekomendasi:** gunakan satu pemetaan status yang dipakai tab, judul, kartu, tombol, dan ringkasan panitia. Tampilkan status pengerjaan dan penilaian sebagai informasi terpisah. Saat sesi selesai, sediakan CTA yang jelas, misalnya **Lihat Sesi 2** dengan status **Menunggu panitia membuka sesi**.

### R04 — P2: permintaan revisi setelah sesi diakhiri dapat menjadi jalan buntu

**Bukti:** inspeksi aturan server; skenario ini belum direproduksi lewat browser.

`review` tetap diizinkan setelah `session_ended_at` diisi. Jika hasil review adalah `revise`, assignment berubah menjadi `revision_requested`. Namun, tindakan `start`, `submit`, dan `reopen` ditolak karena sesi sudah diakhiri. UI peserta juga menyembunyikan form dan tombol pengerjaan untuk sesi tersebut.

Akibatnya, panitia dapat meminta revisi yang tidak bisa dikerjakan melalui alur normal.

Sumber: [pembatasan sesi selesai](../supabase/migrations/202611220022_explicit_mission_session_completion.sql), baris 55–68; [hasil penilaian revise](../supabase/migrations/202611140003_missions.sql), baris 235–266; [form peserta](../src/features/game/ParticipantGame.tsx), baris 287–317.

**Rekomendasi:** setelah sesi ditutup, batasi penilaian ke keputusan yang memang bisa diselesaikan, atau sediakan pembukaan revisi khusus yang eksplisit, diaudit, dan tidak bertabrakan dengan sesi aktif. Jangan menampilkan “Perlu diperbaiki” tanpa menyediakan tindakan yang dapat dilakukan peserta.

### 4.3 Alur lima sesi yang disarankan untuk rundown bersama

```mermaid
stateDiagram-v2
    [*] --> MenungguSesi1
    MenungguSesi1 --> Sesi1: Panitia membuka
    Sesi1 --> Jeda1: Panitia mengakhiri
    Jeda1 --> Sesi2: Panitia membuka
    Sesi2 --> Jeda2: Panitia mengakhiri
    Jeda2 --> Sesi3: Panitia membuka
    Sesi3 --> Jeda3: Panitia mengakhiri
    Jeda3 --> Sesi4: Panitia membuka
    Sesi4 --> Jeda4: Panitia mengakhiri
    Jeda4 --> Sesi5: Panitia membuka
    Sesi5 --> Penutup: Panitia mengakhiri
```

Approval jawaban dan nilai berjalan terpisah dari diagram ini. Kelompok yang selesai lebih dahulu dapat mengisi waktu dengan kuis jika aturan acara mengizinkan. Timer habis menghentikan pengiriman, tetapi UI harus menyebut apakah menunggu penutupan panitia atau membutuhkan perpanjangan.

### 4.4 Informasi yang harus terlihat pada setiap peran

| Keadaan | Peserta | Panitia | Proyektor |
|---|---|---|---|
| Sebelum sesi 1 | “Sesi 1 belum dimulai. Tunggu arahan panitia, ya.” | Sesi 1 siap dibuka; jumlah kelompok dan operator yang siap | Nama acara dan agenda berikutnya |
| Sesi N berjalan | “Sesi N dari 5”, judul, lokasi, batas waktu, peran pengirim | Status aktif, waktu, cakupan kelompok, jumlah belum mulai/dikerjakan/dikirim | Sesi N, instruksi singkat, waktu bila dibutuhkan |
| Jawaban terkirim | “Jawaban kelompokmu sudah masuk. Tunggu panitia mengecek, ya.” | Antrean pemeriksaan dan identitas kelompok | Progres agregat |
| Kelompok disetujui | “Misi selesai. Kamu bisa main kuis sambil menunggu sesi berikutnya.” | Kelompok selesai dan nilai tercatat | Progres agregat; tahap acara tetap sama |
| Timer habis | “Waktu pengerjaan habis. Tunggu arahan panitia, ya.” | Tindakan akhiri/perpanjang yang dibedakan jelas | Masa transisi, bukan instruksi mengerjakan sesi lama |
| Panitia mengakhiri sesi N | “Sesi N sudah selesai. Berikutnya Sesi N+1.” | Konfirmasi selesai, jumlah kelompok terdampak, tombol buka berikutnya | “Sesi N selesai. Bersiap untuk sesi berikutnya.” |
| Sesi N+1 belum dibuka | Peserta boleh membaca arahan jika diizinkan, tetapi tidak mulai/kirim | Tombol mulai sesi berikutnya dengan prasyarat yang terlihat | Agenda berikutnya |
| Sesi 5 selesai | “Lima sesi sudah dilalui. Yuk, ikuti penutup bersama.” | Pemeriksaan penilaian tertunda, puzzle, ranking, dan kapsul | Tahap penutup yang mengikuti keputusan panitia |

## 5. Audit isolasi antaracara

### Bagian yang sudah benar

- Binding peserta unik berdasarkan `(event_id, auth_user_id)`.
- Klaim nomor HP unik berdasarkan `(event_id, phone_lookup_hash)`.
- Orang, nomor HP, dan identitas browser yang sama dapat terdaftar pada acara berbeda. Perilaku ini memiliki tes yang lulus.
- Panitia harus memiliki penugasan aktif pada acara yang diminta; admin acara A tidak otomatis memiliki akses acara B.
- Pembagian kelompok dan check-in memeriksa kecocokan acara.
- Banyak relasi memakai foreign key gabungan identitas dan `event_id`, sehingga objek asing tidak mudah tertaut lintas acara.
- Mayoritas query peserta/panitia memakai identitas pengguna dan acara pada cache key.
- Dashboard utama diberi React `key` berdasarkan pengguna dan acara, sehingga pergantian acara mereset state dashboard.
- Pembuatan acara menambahkan pembuat sebagai admin acara baru; pemberian akses ke akun panitia lama tersedia tanpa mengganti password.

Sumber: [schema pendaftaran](../supabase/migrations/202611140001_registration.sql), [tes pendaftaran lintas acara](../supabase/tests/registration.test.ts), [pembatasan admin dan kelompok](../supabase/migrations/202611140002_staff_dashboard.sql), [tes panitia](../supabase/tests/staff.test.ts), [pengelolaan acara](../supabase/migrations/202611220023_event_console.sql).

### R05 — P1: pemulihan tiket dapat menampilkan tiket dengan konteks acara yang salah

**Bukti:** inspeksi frontend dan Edge Function.

`recover` hanya menerima kode. Server mencari token secara global, lalu memulihkan peserta pemilik token tersebut. Respons tidak membawa slug acara untuk navigasi. Callback frontend kemudian membuka `/e/${slug}/ticket` menggunakan slug halaman saat ini.

Skenario: peserta membuka acara B, lalu memasukkan kode milik acara A. Binding yang dipulihkan adalah milik A, tetapi halaman keberhasilan berada di B. Karena `result` sudah terisi, UI dapat menampilkan QR milik A bersama konteks B. Panitia B seharusnya tetap menolak check-in tiket tersebut; masalahnya adalah perjalanan dan representasi acara yang menyesatkan, bukan bukti bypass check-in.

Sumber: [API pemulihan](../src/features/registration/api.ts), baris 144–147; [callback keberhasilan tiket](../src/App.tsx), sekitar baris 193; [lookup token global](../supabase/functions/registration/index.ts), baris 154–186.

**Rekomendasi:** ikat pemulihan ke `eventId` dan tolak kode dari acara berbeda sebelum rotasi; atau kembalikan identitas acara yang sebenarnya lalu arahkan secara eksplisit ke acara tersebut. Tampilkan nama acara pada tiket dan halaman konfirmasi pemulihan.

### R06 — P1: pemulihan akses kenangan terblokir setelah acara berakhir

**Bukti:** inspeksi route dan konfirmasi browser bahwa halaman tiket acara selesai digantikan layar penutupan.

`EventBoundary` hanya meneruskan halaman `memories` dan `capsule` setelah acara selesai. Halaman tiket dan pendaftaran, yang memuat form pemulihan, tidak diteruskan. Peserta dengan perangkat baru diarahkan membuka tiket, tetapi tujuan tersebut hanya menampilkan “Acara sudah usai”.

Sumber: [EventBoundary](../src/features/EventBoundary.tsx), terutama baris 60–92; [arahan pemulihan pada kapsul](../src/features/finale/CapsulePage.tsx), sekitar baris 101–114; [gate fitur peserta](../src/features/ParticipantFeature.tsx).

**Rekomendasi:** pisahkan penutupan aktivitas dari pemulihan akses baca. Selama masa akses kenangan masih berlaku, peserta harus tetap bisa memasukkan kode dan memulihkan identitas, tanpa membuka kembali pendaftaran atau permainan.

### R07 — P2: notifikasi antaracara saling menimpa pada perangkat yang sama

**Bukti:** direproduksi melalui database terpisah menggunakan seluruh migration.

Tabel `push_subscriptions` menetapkan `endpoint` unik secara global. `set_push_subscription` melakukan upsert berdasarkan endpoint lalu mengganti `event_id` dan `participant_id`. Mengaktifkan notifikasi acara B setelah A menyisakan satu baris milik B.

Selain itu, UI memanggil `subscription.unsubscribe()` ketika notifikasi dimatikan. Subscription browser berlaku untuk registrasi service worker aplikasi; tindakan ini dapat menghentikan penerimaan untuk acara lain di perangkat tersebut.

Sumber: [schema dan upsert push](../supabase/migrations/202611220020_web_push.sql), baris 1–13; [pengaturan notifikasi frontend](../src/features/PushSettings.tsx), sekitar baris 38–49.

**Rekomendasi:** pisahkan subscription perangkat dari keikutsertaan/pilihan notifikasi per acara. Endpoint dapat memiliki beberapa hubungan peserta–acara. Menonaktifkan satu acara cukup mematikan hubungan tersebut; unsubscribe global hanya dilakukan bila memang tidak ada acara lain yang menggunakannya.

### R08 — P2: RPC publik mengembalikan metadata acara draft

**Bukti:** direproduksi dengan role `anon`.

RLS tabel `events` menyembunyikan `draft` dan `archived`, tetapi `get_public_event` menggunakan `security definer` dan hanya menyaring berdasarkan slug. Hasil simulasi mengembalikan judul, deskripsi, lokasi, dan status acara draft.

Sumber: [kebijakan publik tabel](../supabase/migrations/202611140001_registration.sql), baris 70; [RPC publik terbaru](../supabase/migrations/202612060026_event_closure.sql), baris 2–8.

**Rekomendasi:** endpoint publik harus mempunyai aturan publikasi eksplisit yang konsisten dengan kebijakan tabel. Halaman panitia sebaiknya mengambil metadata melalui jalur yang memeriksa penugasan, agar penyembunyian draft dari publik tidak menghilangkan akses sah panitia.

### R13 — P2: konteks acara aktif perlu lebih tegas

**Bukti:** inspeksi route dan komponen.

- Panel “Acara & jadwal” menampilkan beberapa acara, tetapi tidak menerima identitas acara yang sedang dikelola untuk memberi penanda aktif.
- Seusai membuat acara, UI memberi link pendaftaran dan tombol dashboard. Pengguna tidak otomatis berpindah ke dashboard acara baru.
- Route `/staff` dan `/display` menggunakan slug default dari environment; route ini tidak otomatis memilih acara yang sedang berlangsung.
- Landing page banyak memakai identitas dan narasi statis. Nama acara aktual tidak ditampilkan secara menonjol pada form maupun ringkasan registrasi.
- Cabang validasi `gameOnly` tidak diberi key acara seperti dashboard utama. State pilihan assignment dan snapshot kontrol perlu ikut direset saat konteks acara berubah.

Sumber: [EventConsole](../src/features/staff/EventConsole.tsx), [StaffDashboard](../src/features/staff/StaffDashboard.tsx), sekitar baris 164 dan 173; [landing dan tiket](../src/App.tsx); [identitas statis](../src/lib/eventIdentity.ts).

**Rekomendasi:** gunakan URL dengan slug sebagai konteks eksplisit, tampilkan “Sedang mengelola: [nama acara]” beserta status/jadwal, beri penanda acara aktif pada daftar, dan sertakan nama acara pada tindakan penting. Setelah pembuatan acara, sediakan CTA utama **Kelola acara ini**. Reset seluruh form dan pilihan entitas pada pergantian acara, termasuk halaman validasi.

**Catatan:** kekurangan penanda konteks tidak berarti pemeriksaan izin server dapat dilewati. Risikonya adalah panitia yang sah pada beberapa acara melakukan tindakan pada acara yang keliru.

## 6. Keandalan perjalanan peserta dan konflik antarperan

### R09 — P1: kegagalan polling dapat menghapus draf dan mengganggu soal bertimer

**Bukti:** inspeksi alur render.

`EventBoundary` mengganti seluruh isi halaman dengan error ketika query jadwal mengalami error, termasuk kegagalan refetch setelah data sebelumnya tersedia. Komponen form di bawahnya dilepas. Halaman perjalanan misi juga mengganti isinya pada `query.error`.

Isian misi disimpan pada state komponen, sehingga gangguan jaringan dapat menghilangkan pekerjaan yang belum dikirim. Pada kuis, timer server tetap berjalan walaupun UI sempat terlepas.

Sumber: [EventBoundary](../src/features/EventBoundary.tsx), baris 39–49; [TeamJourney](../src/features/game/ParticipantGame.tsx), sekitar baris 132–142; [state jawaban](../src/features/game/ParticipantGame.tsx), sekitar baris 345–358.

**Rekomendasi:** bedakan kegagalan pemuatan awal dengan kegagalan pembaruan data. Ketika snapshot sebelumnya masih ada, pertahankan halaman dan tampilkan status koneksi. Server tetap menjadi otoritas penerimaan jawaban. Pertahankan draf secara terkontrol berdasarkan acara, pengguna, dan assignment; jika memakai penyimpanan perangkat, tentukan masa hidup dan pembersihan saat logout/pemulihan identitas.

### R10 — P2: mode hening belum konsisten pada form dan tombol peserta

**Bukti:** inspeksi komponen dan aturan server.

Form jawaban hanya dirender ketika mode `active`. Saat mode menjadi `quiet`, form dilepas dan state drafnya hilang. Sebaliknya, tombol “Mulai misi”/“Perbaiki jawaban” tidak memeriksa mode yang sama dan dapat tetap terlihat aktif, walaupun server menolak tindakan dengan `GAME_PAUSED`.

Sumber: [kondisi tombol dan form misi](../src/features/game/ParticipantGame.tsx), baris 287–317; [penolakan server selama hening](../supabase/migrations/202611140003_missions.sql), baris 196–199.

**Rekomendasi:** pertahankan draf, nonaktifkan pengiriman saat hening, dan tampilkan satu pesan yang jelas: “Sesi sedang dijeda. Jawabanmu tetap tersimpan di halaman ini. Kita lanjut setelah arahan panitia, ya.” Pesan tentang penyimpanan baru boleh dipakai setelah perilakunya benar-benar diimplementasikan.

### R11 — P2: pilihan layar proyektor dapat bertentangan dengan fase acara

**Bukti:** inspeksi komponen.

Saat mode otomatis aktif dan fase bukan `progress`, UI memaksa layar `event`. Hasilnya, peringkat akhir tidak otomatis mendapat giliran ketika penutup sudah dimulai. Sebaliknya, jika operator memilih kuis secara manual, pilihan `screen='quiz'` dapat dipertahankan ketika fase berganti ke puzzle atau kapsul. Proyektor kemudian tidak menampilkan materi penutup tersebut sampai operator mengganti layar.

Sumber: [pemilihan tampilan proyektor](../src/features/finale/ProjectorPage.tsx), baris 250–255; percabangan `view !== 'quiz'` pada komponen `ProjectorScreen`.

**Rekomendasi:** tetapkan prioritas yang eksplisit: mode hening, agenda/penutup yang diarahkan panitia, pengumuman ranking, lalu rotasi progres. Saat override manual aktif, tampilkan status itu kepada operator dan sediakan **Ikuti tahap acara**. Jangan membiarkan perubahan fase penting tersembunyi oleh pilihan layar lama tanpa indikator.

### R12 — P2: akses Buku Kenangan dan Kapsul Fajar tidak konsisten untuk peserta yang pernah hadir

**Bukti:** inspeksi frontend dan migration.

Kapsul menerima peserta yang masih `checked_in` atau pernah memiliki `checked_in_at`. Buku Kenangan dibungkus `CheckInGate` dan RPC-nya juga mensyaratkan status saat ini `checked_in`. Peserta yang pernah hadir lalu dibuat `inactive` dapat memenuhi syarat kartu kapsul, tetapi ditolak saat membaca Buku Kenangan.

Sumber: [CheckInGate](../src/features/CheckInGate.tsx), [pembatasan snapshot memory](../supabase/migrations/202612060025_check_in_activities.sql), baris 75–82; [syarat kapsul](../supabase/migrations/202611140004_finale_capsule.sql), sekitar baris 220.

**Rekomendasi:** pisahkan syarat untuk aktivitas berjalan dari hak membaca kenangan setelah acara. Jika pernah hadir menjadi syarat produk, gunakan pemeriksaan yang sama untuk dua fitur tersebut, tetap dengan binding pengguna dan batas masa akses.

## 7. Standar software engineering

### Hal yang sudah baik

- TypeScript menggunakan `strict`.
- Validasi registrasi dibagi antara browser dan Edge Function melalui schema bersama.
- Banyak respons RPC divalidasi dengan Zod sebelum dipakai UI.
- Pemeriksaan izin tidak hanya mengandalkan menyembunyikan tombol frontend.
- Operasi penting memakai transaksi, versi, dan/atau idempotensi untuk menghadapi tindakan ganda serta perubahan bersamaan.
- Token tiket disimpan dalam bentuk hash di server, bukan biodata pada QR.
- Sesi peserta, staf, dan display menggunakan storage autentikasi berbeda.
- Query cache umumnya memuat konteks peran, pengguna, dan acara.
- Migration menyimpan perubahan schema dan pembatasan akses secara eksplisit.
- Tes mencakup pendaftaran, izin panitia, penilaian, kuis, puzzle, check-in, dan akhir acara.
- Preferensi reduced motion telah ditangani pada gaya animasi.

### R14 — P2: snapshot dan polling berpotensi membebani jaringan acara

**Bukti:** inspeksi interval query, struktur RPC, dan hasil build. Ini merupakan risiko kapasitas; belum dibuktikan dengan load test.

- Kuis melakukan polling setiap 2 detik dan mengirim snapshot yang mencakup kumpulan soal.
- `EventBoundary` memuat ulang metadata setiap 5 detik; RPC publik juga menjalankan penyelesaian seluruh acara yang jatuh tempo.
- Foto berupa data URL/base64 tersimpan dalam snapshot Buku Kenangan. Komponen foto profil memakai snapshot buku yang sama, bukan endpoint foto kecil.
- Pada halaman tiket, beberapa komponen menggunakan participant ID sebagai `userId`, sedangkan halaman fitur memakai auth user ID. Kedua nilai bisa menghasilkan cache berbeda untuk data yang sama.
- Pagination daftar peserta 20 baris dilakukan setelah daftar peserta diterima di browser. Ini bukan pagination server.
- Build memiliki satu chunk di atas 500 kB sebelum gzip.

Sebagai ilustrasi, 100 pengguna pada halaman kuis dengan interval 2 detik dapat menghasilkan sekitar **50 request snapshot kuis per detik**, sebelum polling lain. Ini perhitungan frekuensi konfigurasi, bukan hasil pengukuran throughput.

Sumber: [QuizContent](../src/features/quiz/QuizContent.tsx), baris 29–34; [EventBoundary](../src/features/EventBoundary.tsx), baris 25–32; [ProfilePhoto](../src/features/memory/ProfilePhoto.tsx); [snapshot foto](../supabase/migrations/202611140013_memory_book.sql), sekitar baris 86; [pagination frontend](../src/features/staff/StaffDashboard.tsx), sekitar baris 590.

**Rekomendasi:** ukur payload dan latensi pada ukuran acara sasaran; pisahkan metadata ringan, progres, dan media; gunakan pagination server untuk roster; konsistenkan identitas pada cache key; gunakan cache media privat atau URL bertanda tangan jika foto dipindahkan ke storage. Pilih interval adaptif atau pembaruan berbasis event setelah pengukuran, tanpa mengorbankan ketepatan timer server.

### R15 — P1 untuk kesiapan data nyata: janji retensi belum didukung mekanisme yang terverifikasi

UI menyatakan biodata disimpan paling lama 90 hari setelah acara. README menjelaskan otomatisasi penghapusan belum diimplementasikan dan operator/job serta kebijakan backup harus ditetapkan sebelum menerima data nyata.

Sumber: [pemberitahuan registrasi](../src/features/registration/RegistrationForm.tsx), sekitar baris 236; bagian “Privasi dan operasi” pada [README](../README.md).

**Rekomendasi:** implementasikan prosedur penghapusan yang bisa dijalankan dan diaudit, dengan batas acara yang jelas serta cakupan foto, jawaban, kontak, dan backup. Jika dijalankan manual, tetapkan penanggung jawab dan bukti eksekusi. Kedaluwarsa tiket tidak sama dengan penghapusan data. Teks UI harus sesuai dengan mekanisme operasional yang benar-benar tersedia.

### Penyempurnaan pemeliharaan — P3

1. **Kontrak data konsisten.** API memory dan daftar acara masih menggunakan type assertion, sementara modul lain memakai Zod. Tambahkan validasi runtime pada batas jaringan, terutama field yang mengendalikan status dan izin.
2. **Pengetikan tindakan.** `action: string` dan payload generik memudahkan kombinasi tindakan–payload yang tidak valid. Gunakan union bertipe untuk perintah frontend, sambil tetap memvalidasi ulang di server.
3. **Pecah komponen besar.** `App.tsx` memuat landing, registrasi, pemulihan, dan tiket; `StaffDashboard.tsx` serta `StaffGamePanel.tsx` memuat banyak tanggung jawab. Pisahkan berdasarkan alur dan otoritas untuk memudahkan review perubahan.
4. **Kurangi duplikasi gate autentikasi.** Beberapa halaman mengulang pembacaan sesi dan pembersihan cache. Gunakan abstraksi bersama yang mempertahankan pemisahan sesi tiap peran.
5. **Pemeriksaan lintas runtime.** Build TypeScript saat ini mencakup `src`, `shared`, dan konfigurasi Vite; tes dan Edge Functions tidak ikut type-check build tersebut. Tambahkan pemeriksaan tersendiri untuk kode tes dan runtime Deno.
6. **Penanganan kegagalan render.** Belum ditemukan React Error Boundary. `EventBoundary` adalah gate jadwal, bukan penangkap exception render. Tambahkan pemulihan untuk error render dan kegagalan lazy import.
7. **Pemeriksaan otomatis proyek.** `package.json` belum mempunyai perintah lint atau pemeriksaan format. Tambahkan pemeriksaan yang proporsional, termasuk migration terbaru, tanpa mengandalkan build saja.
8. **Keterbacaan SQL.** Banyak fungsi ditulis padat dan berlapis melalui rename wrapper. Dokumentasikan entry point yang aktif dan pisahkan aturan status agar perubahan berikutnya tidak mengubah perilaku endpoint yang tidak dimaksud.

## 8. Review UI/UX dan gaya bahasa

### Arah visual

Identitas hijau gelap, krem, dan emas serta kombinasi judul serif dengan teks sans-serif memberi kesan hangat dan cukup matang. Tampilan login panitia yang diperiksa terlihat rapi, mempunyai ruang yang cukup, serta hierarki judul–form–tindakan utama yang jelas.

Untuk produk pemuda muslim Indonesia, pendekatan ini relevan: nuansa kebersamaan terasa tanpa menjadikan seluruh antarmuka terlalu formal. Istilah ukhuwah, amanah, dan kepedulian digunakan dalam konteks yang mudah dipahami. Penjelasan bahwa nilai permainan bukan ukuran kualitas ibadah merupakan keputusan produk yang baik.

Penilaian visual lengkap untuk halaman aktif masih perlu dikonfirmasi dengan browser dan proyektor nyata. Screenshot lama di workspace tidak dipakai sebagai bukti bahwa implementasi terbaru seluruh halaman sudah benar.

### R16 — P2: ukuran teks dan keterbacaan belum merata untuk kebutuhan operasional

**Bukti:** inspeksi CSS dan screenshot login terbaru; belum dilakukan audit kontras atau pengujian jarak pandang.

Beberapa label dan informasi sekunder panitia menggunakan ukuran 9–12 px. Pada proyektor, beberapa keterangan progres/kelompok memakai 10–12 px, walaupun angka Lentera sudah besar. Informasi seperti jumlah misi, arahan transisi, dan identitas kelompok berisiko sulit dibaca dari jarak jauh.

Sumber: [CSS panitia](../src/features/staff/staff.css), [CSS proyektor](../src/features/finale/finale.css), terutama baris 317–368.

**Rekomendasi:** tetapkan skala teks berdasarkan fungsi dan jarak pandang. Prioritaskan nama sesi, tindakan berikutnya, status, serta waktu. Uji ukuran dan kontras pada laptop panitia, HP kecil, proyektor 1366×768, dan layar 1920×1080. Informasi utama harus tetap terbaca ketika terdapat enam hingga dua puluh kelompok; gunakan halaman bergilir bila konten melebihi layar.

### Navigasi peserta

Tiket setelah check-in memuat banyak tujuan: kuis pribadi, Tantangan Kenalan, kuis wajib, buku, foto, misi, dan kapsul. Urutan tombol belum selalu mewakili aktivitas acara saat ini. Peserta baru perlu menafsirkan sendiri tombol mana yang relevan.

**Rekomendasi:** tampilkan kartu utama **Kegiatan sekarang** yang mengikuti sesi aktif. Berikan satu CTA dominan. Tempatkan kegiatan pengisi waktu dan kenangan sebagai tindakan sekunder. Informasi operator kelompok tetap jelas, sehingga anggota biasa tidak mengira semua orang perlu mengirim jawaban.

### Ruang kerja panitia

Panel pengelolaan seluruh acara terbuka di atas dashboard. Ketika jumlah acara bertambah, panel ini dapat menggeser pekerjaan check-in dan pengendalian sesi jauh ke bawah.

**Rekomendasi:** pisahkan pemilihan/pengelolaan acara dari ruang kerja acara yang dipilih. Pertahankan nama acara aktif, status sesi, dan tindakan utama pada posisi yang konsisten. Fasilitator cukup melihat tugas penilaian yang menjadi wewenangnya, disertai tautan langsung menuju halaman validasi.

### Konsistensi bahasa

Bahasa seperti “Yuk”, “bareng”, “tiketmu”, dan “Tunggu panitia, ya” cukup natural. Pertahankan kehangatan tersebut pada peserta. Gunakan kalimat lebih langsung pada tindakan operasional panitia, terutama yang menutup sesi atau mengunci hasil.

Beberapa istilah perlu disatukan:

| Istilah saat ini | Saran |
|---|---|
| Sesi / misi dipakai bergantian | “Sesi 2 dari 5” untuk tahap; nama misi sebagai judul aktivitas; pisahkan dari status penilaian |
| Tutup sesi / Akhiri sesi | “Akhiri sesi” untuk transisi; tindakan waktu sementara harus bernama berbeda |
| Kuis / kuis pribadi / trivia | Pilih satu label navigasi, misalnya “Kuis santai”; jelaskan skor pribadi di dalam halaman |
| Kuis wajib | “Kuis sesi” atau “Kuis setelah kajian”; jika wajib, jelaskan kewajibannya dengan singkat |
| Validasi | “Cek jawaban” atau “Penilaian” pada UI yang ditujukan untuk panitia umum |
| Admin console | “Kelola panitia” |
| Scan QR | “Pindai QR” atau tetap “Scan QR” secara konsisten di seluruh halaman |

Contoh microcopy yang disarankan:

- **Sesi belum dibuka:** “Sesi 2 belum dimulai. Tunggu arahan panitia, ya.”
- **Sedang berjalan:** “Sesi 2 dari 5 · Diskusi kelompok. Kirim jawaban sebelum 21.15 WIB.”
- **Bukan operator:** “Diskusikan jawabannya bareng kelompokmu. Rafi yang akan mengirim lewat aplikasi.”
- **Menunggu pemeriksaan:** “Jawaban kelompokmu sudah masuk. Panitia sedang mengecek.”
- **Sesi diakhiri:** “Sesi 2 sudah selesai. Bersiap untuk Sesi 3, ya.”
- **Gangguan koneksi:** “Koneksi terputus. Halaman terakhir masih ditampilkan. Coba hubungkan lagi sebelum mengirim.”
- **Panitia akan mengakhiri:** “Akhiri Sesi 2 untuk 6 kelompok di Mabit Desember? Jawaban yang sudah masuk tetap tersimpan.”
- **Acara selesai:** “Terima kasih sudah ikut mabit! Kamu masih bisa membuka kenangan. Pindah HP? Buka akses dengan kode peserta.”

Jangan menulis bahwa draf atau jawaban sudah tersimpan sebelum server atau mekanisme draf benar-benar mengonfirmasinya.

### Bahasa dan materi keislaman

Pertahankan sapaan yang ramah, hindari penilaian moral berdasarkan skor, dan jangan menambah istilah Arab yang tidak membantu peserta memahami tindakan. Rujukan soal keislaman sudah menjadi bagian struktur kuis; kebenaran seluruh 100 butir trivia dan kesesuaian kajiannya tetap memerlukan review substansi tersendiri oleh penanggung jawab materi. Review engineering ini tidak menyatakan seluruh isi keagamaan telah diverifikasi.

## 9. Pengujian tambahan yang perlu menjadi syarat penerimaan

Tes yang sudah lulus merupakan fondasi, tetapi belum membuktikan temuan di atas telah selesai. Tambahkan pengujian yang memeriksa kontrak perilaku berikut.

### Antaracara

1. Satu auth user dan nomor HP mendaftar A serta B; tiket, kelompok, jawaban, dan skor terpisah.
2. Admin A ditolak membaca/mengubah B tanpa penugasan, termasuk saat menggunakan ID kelompok, assignment, fragmen, dan peserta A pada endpoint B.
3. Panitia yang sah di A dan B berpindah acara; form, pilihan kelompok, snapshot kontrol, dan status mutasi lama tidak terbawa.
4. Pemulihan kode A pada halaman B ditolak sebelum rotasi atau diarahkan ke A secara eksplisit.
5. Penutupan A tidak memblokir aktivitas B yang masih berlangsung.
6. Perubahan jadwal dan kapasitas A tidak mengubah B.
7. Notifikasi A dan B aktif bersamaan pada endpoint perangkat sama; mematikan A tidak mematikan B.
8. Acara draft tidak terbaca melalui endpoint publik, tetapi tetap bisa dikelola panitia yang sah.

### Lima sesi

1. Untuk setiap pasangan 1→2, 2→3, 3→4, 4→5, pembukaan berikutnya ditolak sebelum prasyarat terpenuhi.
2. Jika memakai rundown global, satu kelompok selesai tidak membuka sesi acara berikutnya sebelum panitia mengakhiri tahap tersebut.
3. Jika mempertahankan rotasi kelompok, UI harus menunjukkan dengan jelas bahwa tahap berbeda dapat berjalan antar kelompok.
4. Tombol akhiri sesi menghasilkan transisi yang sama dengan aturan server dan tidak memberi nilai otomatis.
5. Timer habis, close sementara, dan finish eksplisit mempunyai label serta tindakan lanjutan yang berbeda dan benar.
6. Jawaban terkirim dapat disetujui setelah sesi selesai; permintaan revisi tidak menghasilkan status yang mustahil dikerjakan.
7. Klik ganda, dua panitia bertindak bersamaan, dan versi lama tidak menggandakan pembukaan/penutupan maupun nilai.
8. Pergantian sesi tidak mengubah kelompok pada acara lain.
9. Peserta yang sedang membaca sesi lama mendapat penanda sesi sudah selesai dan CTA menuju tahap berikutnya.
10. Tombol peserta selama hening sesuai izin server; draf tidak hilang saat jeda dan dilanjutkan.
11. Selesainya lima sesi tanpa approval tidak ditampilkan sebagai lima misi bernilai yang telah tervalidasi. Puzzle/penutup menjelaskan prasyarat yang belum terpenuhi atau jalur pembukaan khusus.

### Setelah acara dan proyektor

1. Peserta pada perangkat baru dapat memulihkan akses kenangan selama masa akses berlaku, meskipun pendaftaran sudah ditutup.
2. Hak membaca Buku Kenangan konsisten dengan hak membaca kapsul untuk peserta yang pernah hadir.
3. Mode hening mengalahkan seluruh pilihan layar dan tidak membocorkan skor/puzzle.
4. Perubahan ke puzzle, pengumuman ranking, dan pembukaan kapsul tetap terlihat sesuai prioritas yang diputuskan produk, termasuk saat override manual aktif.
5. Gangguan jaringan tidak menghapus draf, tidak menampilkan keberhasilan palsu, dan tidak mengulang timer soal.
6. Tampilan sesi dan proyektor tetap terbaca pada ukuran layar sasaran serta jumlah kelompok maksimum yang diizinkan.

## 10. Urutan perbaikan yang disarankan

1. **Tetapkan dan implementasikan model lima sesi.** Untuk kebutuhan rundown bersama, gunakan status sesi tingkat acara; selaraskan endpoint dan UI peserta–panitia–proyektor. Selesaikan R01–R04.
2. **Benahi konteks dan pemulihan acara.** Ikat kode dengan acara yang benar, pertahankan akses baca setelah acara, dan tampilkan acara aktif secara jelas. Selesaikan R05, R06, dan R13.
3. **Lindungi pekerjaan peserta.** Pertahankan snapshot saat refetch gagal, simpan draf secara terkontrol, dan selaraskan mode hening. Selesaikan R09–R10.
4. **Tutup konflik isolasi dan publikasi.** Perbaiki hubungan notifikasi multiacara dan filter metadata publik. Selesaikan R07–R08.
5. **Selaraskan penutup dan hak kenangan.** Perjelas prioritas layar proyektor serta konsistensi peserta yang pernah hadir. Selesaikan R11–R12.
6. **Lengkapi kesiapan operasional.** Retensi data yang dapat dibuktikan, pengukuran beban, skala tipografi, dan simulasi perangkat nyata. Selesaikan R14–R16.

Status akhir review: **fondasi baik, pengujian yang tersedia lulus pada eksekusi terkontrol, tetapi masih ada ketidaksesuaian alur serta konflik multiacara yang harus diperbaiki dan diuji ulang sebelum dinyatakan memenuhi seluruh kebutuhan.**
