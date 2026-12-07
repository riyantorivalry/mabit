# Software Design Document — Jejak Sahabat

Versi: 1.0 · 14 November 2026 · Status: rancangan, belum berupa implementasi.

Spesifikasi pengalaman: [FLOW-GAME.md](./FLOW-GAME.md). Nilai misi dan istilah produk mengikuti dokumen tersebut.

Migrasi `202612060025_check_in_activities.sql` mensyaratkan binding peserta pada acara yang sama dengan status `checked_in` untuk RPC kuis pribadi, kuis wajib, Tantangan Kenalan, dan kenangan/foto. RPC snapshot panitia tetap memakai otorisasi semula; administrasi foto tetap memerlukan admin. Implementasi RPC sebelumnya tidak dapat dipanggil langsung oleh role peserta. UI menyembunyikan tombol aktivitas di tiket sebelum check-in; halaman aktivitas memeriksa status setiap 10 detik, saat fokus kembali, atau ketika peserta menekan cek ulang.

## 1. Ruang lingkup dan keputusan

Migrasi `202612060026_event_closure.sql` menambah `get_public_event` untuk status efektif berbasis waktu server sekaligus menyimpan penutupan otomatis. UI peserta memperbarui status setiap 5 detik dan memakai timer lokal dengan selisih waktu server untuk menghentikan aktivitas tepat di tenggat. RPC penulisan peserta dan check-in memeriksa status `live` serta `ends_at` sebelum memproses, termasuk jawaban untuk soal yang sedang berjalan. Kenangan tetap dapat dibaca setelah acara selesai. Transisi ke `finished` mengantrekan satu push penutupan per peserta tanpa membuka ranking; resolver menolak notifikasi permainan lama setelah tenggat. Worker push ikut memanggil penutupan otomatis sebelum mengambil antrean.

Web app React berorientasi perangkat mobile untuk registrasi dan pelaksanaan mabit 30–100 peserta. Mendukung beberapa acara dengan isolasi data per acara, tetapi pengelolaan organisasi SaaS dan billing bukan cakupan MVP.

MVP mencakup registrasi, check-in, kelompok, agenda, misi, penilaian, skor, pause/resume, proyektor, kapsul dasar, dan survei. Refleksi privat digital, galeri, dan pertanyaan moderator adalah fase berikutnya; rancangan aksesnya dicantumkan agar tidak tercampur dengan data permainan.

| Komponen | Pilihan |
|---|---|
| UI | React, TypeScript, Vite |
| Style | Tailwind CSS, komponen aksesibel |
| Routing dan data | React Router, TanStack Query |
| Form | React Hook Form + Zod; validasi server tetap wajib |
| Backend | Supabase Auth, PostgreSQL, Edge Functions, Realtime, Storage |
| PWA | Manifest, service worker untuk aset dan snapshot agenda/misi |
| Pengujian | Vitest, React Testing Library, Playwright, SQL/pgTAP untuk kebijakan akses |
| Hosting | Hosting statis HTTPS yang mendukung fallback SPA; konfigurasi provider diputuskan saat deploy |

Versi dependency dipilih dari rilis stabil yang kompatibel saat implementasi dan dikunci melalui lockfile. Tidak menambahkan Redis, microservices, atau backend Node terpisah pada MVP.

## 2. Arsitektur

```mermaid
flowchart LR
    P[Peserta / operator] --> UI[React PWA]
    A[Panitia / fasilitator] --> UI
    UI --> AUTH[Supabase Auth]
    UI --> EDGE[Edge Functions: registrasi, token, recovery]
    UI --> RPC[PostgreSQL RPC dan API ber-RLS]
    EDGE --> RPC
    RPC --> DB[(PostgreSQL)]
    DB --> RT[Realtime: notifikasi invalidasi]
    RT --> UI
    UI --> ST[Storage privat: fase galeri]
    D[Proyektor terautentikasi] --> RPC
```

Database adalah sumber kebenaran. Browser tidak menghitung skor resmi, menentukan peran, atau memutuskan deadline. Realtime memicu pengambilan ulang data terotorisasi; kehilangan pesan tidak merusak hasil. Semua mutasi kritis dilakukan dalam transaksi database.

## 3. Identitas dan registrasi

### 3.1 Sesi

- Panitia memakai akun permanen Supabase Auth; aktivasi peran melalui undangan admin, bukan metadata yang diedit pengguna.
- Peserta menggunakan anonymous sign-in Supabase, kemudian identitas Auth diikat ke pendaftaran melalui endpoint registrasi. Akun anonim tetap harus memiliki membership acara; autentikasi saja tidak memberi akses.
- Sesuai penyederhanaan alur peserta, gunakan Kode peserta acak delapan karakter base32 (40 bit), ditampilkan `ABCD-EFGH` tanpa karakter 0/1/I/O. Kode berfungsi untuk pemulihan akses dan check-in oleh panitia; simpan hanya hash di server. Recovery tetap dibatasi percobaan per akun/IP dan merotasi kode setelah berhasil. Input dinormalisasi huruf besar tanpa pemisah. Kode panjang lama tetap diterima sampai dirotasi. Kode tidak dimasukkan URL, log, atau analytics.
- Pemulihan mengikat membership ke sesi baru secara atomik dan mencabut binding lama. RLS memeriksa binding aktif, sehingga JWT perangkat lama tidak lagi mengakses data peserta.
- Jika kode hilang, bantuan admin setelah verifikasi langsung. Nomor HP dan nama saja tidak cukup untuk pemulihan mandiri. Belum ada OTP atau klaim nomor terverifikasi.
- Perangkat kelompok menggunakan sesi operator yang ditunjuk. Mode kelompok menyembunyikan seluruh halaman profil pribadi; tidak menyimpan refleksi atau biodata anggota dalam cache bersama.

### 3.2 Payload dan validasi

```ts
type RegistrationInput = {
  eventId: string;
  fullName: string;       // 2..120
  nickname: string;       // 2..40
  phone: string;          // normalisasi E.164
  origin: string;         // 2..120, kota/daerah
  isStudying: boolean;
  studyMajor: string | null; // 1..120 jika isStudying
  institution: string | null; // 1..160 jika isStudying
  isWorking: boolean;
  occupation: string | null; // 1..160 jika isWorking
  privacyNoticeVersion: string;
  photoConsent: boolean; // opsional, default false
  requestId: string;     // UUID idempotensi
};
```

Trim teks, tolak karakter kontrol, dan tampilkan sebagai plain text. Jangan melarang nama dengan apostrof atau aksara non-Latin. Nomor lokal diawali 0 dinormalisasi dengan negara default Indonesia; nomor internasional menerima kode negara valid melalui library telepon. Jangan mengarang batas digit khusus operator.

Constraint database memastikan pasangan jurusan/kampus hanya terisi jika kuliah, dan pekerjaan hanya jika bekerja. Boolean kuliah dan bekerja independen. `origin` bukan alamat lengkap. Field yang berubah status menjadi false dihapus server.

### 3.3 Duplikasi, kapasitas, dan tiket

Registrasi mengunci baris kapasitas acara, memastikan pendaftaran terbuka dan kuota tersedia, lalu membuat participant, binding, tiket, dan catatan idempotensi dalam satu transaksi. Jika gagal seluruhnya rollback.

Untuk pendaftaran mandiri, nomor sama per acara ditolak dengan pesan generik yang tidak mengungkap data lama. Gunakan tabel `registration_phone_claims` dengan unique `(event_id, phone_lookup_hash)` untuk menserialisasi klaim mandiri; hash berupa HMAC server, bukan hash nomor tanpa secret. Admin dapat membuat anggota keluarga dengan nomor sama melalui jalur terotorisasi dengan alasan audit dan tanpa klaim mandiri tambahan. Pengubahan nomor harus memperbarui klaim dalam transaksi. Nilai nomor asli tetap privat.

QR tiket tetap memakai secret acak minimal 128-bit, hash tersimpan, dapat dirotasi/dicabut. QR tiket berbeda dari Kode peserta singkat dan QR pos. Endpoint check-in panitia menerima hash token QR atau hash Kode peserta/pemulihan, dibatasi acara, masa berlaku, dan hak admin. Check-in tidak merotasi kode atau mengubah binding Auth. Jangan memasukkan nomor HP atau UUID Auth pada QR. Tidak ada OTP SMS/email pada alur peserta.

Rate limit registrasi/recovery berdasarkan sesi dan IP pada server; CAPTCHA untuk sign-in anonim bila diperlukan. Error tidak membocorkan apakah seseorang terdaftar. Pendaftaran penuh mengembalikan `CAPACITY_FULL`; daftar tunggu belum tersedia.

## 4. Model data

Semua waktu `timestamptz` UTC, tampilan melalui zona waktu acara. ID UUID, teks panjang dibatasi. Tabel berlingkup acara membawa `event_id`; foreign key komposit memastikan objek anak dan induk berasal dari acara sama.

| Tabel | Kolom penting dan relasi |
|---|---|
| `events` | id, slug unik, title, timezone, capacity, registration_open, status draft/live/finished/archived, game_mode active/quiet, paused_at, target_energy, target_locked_at, finale_puzzle_completed_at, capsule_unlocked_at, version |
| `event_staff` | event_id, auth_user_id, role admin/facilitator/station_guard/moderator/display, active; unique event/user/role |
| `participants` | id, event_id, nickname, status registered/checked_in/inactive, checked_in_at, photo_consent |
| `participant_private` | participant_id, event_id, full_name, phone_e164, origin, is_studying, study_major, institution, is_working, occupation, notice_version |
| `participant_bindings` | participant_id, event_id, auth_user_id, revoked_at; satu binding aktif per participant |
| `participant_recovery` | participant_id, code_hash, expires_at, consumed_at; hanya server |
| `registration_phone_claims` | event_id, phone_lookup_hash, participant_id; unique event/hash |
| `tickets` | participant_id, token_hash unik, expires_at, revoked_at; hanya server |
| `teams` | id, event_id, companion_name, color, introduction, facilitator_id |
| `team_members` | event_id, team_id, participant_id, active; satu keanggotaan aktif per peserta/acara |
| `team_operators` | event_id, team_id, participant_id, assigned_at, revoked_at; satu operator aktif per tim |
| `agenda_items` | event_id, title, starts_at, ends_at, location, mode, sort_order |
| `stations` | id, event_id, name, location, capacity, qr_token_hash |
| `station_staff` | event_id, station_id, staff_user_id; penugasan petugas |
| `missions` | id, event_id, code, type, instructions, max_points, rubric_json, requires_station, published_at; unique event/code |
| `mission_secrets` | mission_id, answer_key; hanya petugas terkait/server |
| `mission_assignments` | id, event_id, mission_id, team_id, station_id nullable, opens_at, closes_at, paused_at, state, attempt_count, version; unique mission/team |
| `mission_submissions` | id, event_id, assignment_id, revision_no, submitted_by, answer_json, submitted_at; unique assignment/revision |
| `mission_reviews` | id, event_id, submission_id, reviewer_id, decision, rubric_scores, note; immutable |
| `mission_completions` | assignment_id unik, event_id, effective_score, approved_review_id, version; sumber nilai efektif |
| `score_transactions` | id, event_id, team_id, assignment_id, delta, reason, actor_id, request_id; append-only |
| `care_tasks` | event_id, description, assignment_id nullable, claimed_at; satu tugas diklaim satu penugasan secara atomik |
| `announcements` | event_id, body, published_at, audience |
| `capsules` | event_id, message, published_at; pembukaan melalui events |
| `survey_responses` | event_id, participant_id, answers_json; unique event/participant |
| `idempotency_keys` | event_id nullable, actor_id, operation, request_id, payload_hash, response_json, created_at; unique actor/operation/request |
| `audit_logs` | event_id, actor_id, action, target_type, target_id, safe_metadata, created_at |

Fase berikutnya: `questions` (pending/approved/rejected, author internal, identitas tidak disiarkan), `personal_reflections` (pemilik saja), `media_assets` (private storage, moderasi dan izin), `badge_awards` (unique event/participant/badge).

Indeks utama: membership aktif menurut user/acara, assignment menurut event/team/state, submission menurut assignment/waktu, ledger menurut event/team, agenda menurut event/starts_at. `delta` berupa integer; effective_score harus 0..max_points yang diperiksa dalam RPC. Klien tidak dapat mengubah max_points setelah target dikunci.

## 5. Otorisasi dan privasi

RLS aktif pada seluruh tabel yang diekspos. Default deny. Grant minimum; tabel secret, tiket, recovery, klaim telepon, dan audit mutasi tidak terbuka untuk client API. Pisahkan data publik kelompok dari data privat agar subscription tidak membawa nomor HP.

| Resource | Peserta | Operator | Fasilitator/penjaga pos | Admin | Display |
|---|---|---|---|---|---|
| Biodata privat | Milik sendiri | Milik sendiri | Tidak | Acara sendiri | Tidak |
| Kelompok | Nama panggilan dalam acara | Sama | Kelompok/pos tugas | Acara sendiri | Nama kelompok saja |
| Misi dan jawaban | Misi tim; jawaban tim | Kirim untuk tim aktif | Baca/nilai sesuai tugas | Kelola acara sendiri | Tidak |
| Ledger | Ringkasan aman | Ringkasan aman | Ringkasan sesuai tugas | Baca/koreksi lewat RPC | Agregat saja |
| Mode dan jadwal | Baca | Baca | Baca | Ubah lewat RPC | Baca aman |
| Refleksi fase lanjut | Pemilik saja | Pemilik saja | Tidak | Tidak lewat aplikasi | Tidak |

Peran diperiksa dari tabel penugasan server, bukan `user_metadata`. View ringkasan harus memakai `security_invoker` dan RLS dasar yang tepat atau RPC ber-output whitelist; jangan mengekspose view owner-bypass ke klien. Akun display hanya dapat mengeksekusi RPC snapshot aman, tanpa SELECT tabel privat atau tabel permainan mentah.

Secret Supabase hanya ada di server/CI. Jika memakai fungsi `SECURITY DEFINER`, set `search_path` aman, nama objek berkualifikasi, validasi `auth.uid()` dan scope acara, revoke EXECUTE default dari PUBLIC/anon lalu grant eksplisit. Jangan menerima actor_id dari payload sebagai identitas.

Refleksi fase lanjut hanya dapat diakses penulis melalui aplikasi, tetapi bukan end-to-end encrypted; operator database berprivilege tetap berpotensi mengaksesnya. Jelaskan batas ini di UI. Jangan menawarkan refleksi digital pada perangkat bersama.

Retensi default rancangan: biodata dan survei identifikabel dihapus/ dianonimkan 90 hari setelah acara, refleksi fase lanjut 30 hari, tiket dan recovery dicabut setelah masa akses kenangan 30 hari. Panitia dapat memilih periode lebih singkat sebelum acara dan harus mengumumkannya. Statistik agregat tanpa identitas boleh dipertahankan. Penghapusan juga mencakup storage dan kebijakan backup provider; jangan menjanjikan penghapusan backup instan.

## 6. Kontrak layanan

Edge Functions digunakan untuk token/secret dan registrasi yang perlu rate limiting. RPC menjalankan mutasi domain atomik. Semua input memiliki validasi server dan event scope.

| Operasi | Input ringkas | Output / syarat |
|---|---|---|
| `register-participant` (Edge) | RegistrationInput + JWT | participantId, tiket, recovery sekali; tidak mengembalikan identitas lama |
| `recover-participant` (Edge) | recoveryCode + JWT baru | binding baru, rotasi kode; binding lama dicabut |
| `check-in` (Edge → RPC) | ticketToken, eventId, requestId | status kehadiran dan kelompok; staff admin |
| `update_my_registration` | biodata, expectedVersion | validasi sebelum check-in; setelahnya admin |
| `assign_team_operator` | teamId, participantId, reason | admin atau fasilitator kelompok; anggota aktif |
| `start_assignment` | assignmentId, stationToken?, requestId | state, deadline server; operator/petugas terkait |
| `submit_assignment` | assignmentId, answer, expectedVersion, requestId | submissionId, status, serverTime |
| `review_submission` | submissionId, decision, rubric, note, expectedVersion, requestId | completion dan total terbaru; reviewer berwenang |
| `correct_score` | assignmentId, newScore, reason, expectedVersion, requestId | transaksi selisih; admin saja |
| `set_game_mode` | mode, expectedVersion, reason, requestId | snapshot mode dan deadline terbaru; admin |
| `reopen_assignment` | assignmentId, closesAt, reason, requestId | versi baru; admin |
| `complete_finale_puzzle` | eventId, requestId | status ready jika target terpenuhi; admin |
| `unlock_capsule` | eventId, overrideReason?, requestId | waktu buka; admin, alasan wajib jika syarat tidak terpenuhi |
| `get_event_snapshot` | eventId | data sesuai peran, serverTime, version |
| `get_display_snapshot` | eventId | kelompok, progres, target, pesan publik saja |

Format respons error: `{ code, message, fieldErrors?, retryable, correlationId }`. Kode penting: `VALIDATION_ERROR`, `REGISTRATION_UNAVAILABLE`, `CAPACITY_FULL`, `FORBIDDEN`, `ALREADY_CHECKED_IN`, `VERSION_CONFLICT`, `MISSION_NOT_OPEN`, `GAME_PAUSED`, `MISSION_EXPIRED`, `RATE_LIMITED`, `IDEMPOTENCY_CONFLICT`.

Request UUID dibuat sekali per aksi, dipakai ulang saat retry. Key sama + payload sama mengembalikan respons pertama; key sama + payload beda ditolak. Jangan menulis recovery/tiket plaintext dalam response_json idempotensi: simpan rahasia terenkripsi server dengan TTL pendek untuk replay registrasi yang aman, atau lakukan rotasi token melalui endpoint terotorisasi ketika respons hilang. Implementasi MVP memilih rotasi token; retry mengembalikan participantId dan flag `tokens_require_reissue`, bukan membuat pendaftaran baru.

## 7. Transaksi skor dan konkurensi

`review_submission`:

1. Verifikasi user dan kewenangan terhadap kelompok/pos dalam event tersebut.
2. Klaim idempotency key dan lock assignment serta completion terkait (`SELECT ... FOR UPDATE`).
3. Periksa expectedVersion, submission terbaru, state submitted, dan rubrik 0..batas.
4. Tulis review immutable. Jika perlu revisi, ubah state dan jangan tulis poin.
5. Jika disetujui, buat completion unik; nilai dihitung server dari rubrik, bukan total bebas dari browser.
6. Tulis transaksi delta dari nilai lama ke baru, update completion dan state completed, increment version, simpan hasil request; commit.

Dua reviewer bersamaan menghasilkan satu hasil efektif; reviewer kedua mendapat conflict atau respons idempotensi, bukan poin ganda. Total tim = SUM(delta); total acara = jumlah seluruh ledger acara. Tidak menyediakan update/delete langsung pada ledger. Koreksi admin adalah delta baru; jumlah delta per assignment harus sama dengan completion efektif. Rekonsiliasi memeriksa invariant ini sebelum penutup.

Target = ceil(0.70 × jumlah maksimum misi × tim aktif saat start). Untuk seed lima misi: maksimum 190 per tim. Target disimpan dan dikunci; perubahan target memerlukan aksi admin beserta alasan, tidak dihitung ulang diam-diam ketika anggota keluar. Penghapusan kelompok setelah mulai dilarang; penonaktifan/merge disertai migrasi penugasan dan rekonsiliasi manual admin.

## 8. State, waktu, dan pause

State acara `draft → live → finished → archived`. Mode `active/quiet` ortogonal terhadap status acara. State assignment: `locked → available → in_progress → submitted → completed`, dengan `submitted → revision_requested → in_progress` dan state `expired` bila waktu habis tanpa kiriman.

Availability efektif berasal dari state serta opens_at/closes_at server. UI tidak perlu menunggu cron untuk mengetahui kedaluwarsa; RPC memeriksa waktu saat aksi dan menormalisasi state. Submission yang diterima server tepat pada/before closes_at diterima; setelahnya ditolak. Satu tim memiliki satu penugasan untuk tiap misi; kiriman revisi menyimpan sejarah.

Saat pause: lock event, tetapkan quiet dan paused_at pada assignment aktif atau yang berada di jendela sesi yang dibuka. Saat resume: dalam transaksi, tambahkan durasi pause ke closes_at assignment yang ditandai, hapus paused_at, dan increment version. Slot locked masa depan tidak otomatis digeser; admin mengatur ulang agenda/rotasi bila diperlukan. Pause berulang tidak menghitung durasi dua kali. Jadwal jam salat tidak digeser otomatis. Review kiriman terdahulu boleh dilakukan saat quiet; pengiriman/start peserta diblokir.

## 9. Realtime dan offline

- Kanal privat per acara/per kelompok dengan otorisasi Realtime; payload hanya `{ entity, id, version }` tanpa jawaban, nomor HP, atau biodata.
- Untuk display, gunakan kanal terpisah berisi invalidasi snapshot publik aman.
- Saat reconnect/tab focus, ambil snapshot ulang; fallback polling 30 detik saat live jika subscription gagal.
- Service worker cache aset statis dan snapshot agenda/misi yang sudah diterbitkan. API Auth, biodata, recovery, dan respons registrasi tidak di-cache.
- Cache data beridentitas dipisah per sesi dan dihapus saat logout/pergantian pengguna. Mode kelompok tidak cache profil dan jawaban sensitif.
- Outbox lokal hanya untuk draf misi nonsensitif: requestId, assignmentId, baseVersion, answer, waktu lokal informatif. Tampilkan belum terkirim; server menentukan penerimaan waktu.
- Tidak ada check-in, validasi, skor, atau pembukaan kapsul offline. Petugas pakai lembar cadangan; admin rekonsiliasi lewat aksi audit, bukan memalsukan timestamp kiriman.
- Mode hening perangkat offline memakai snapshot terakhir dan peringatan status belum diperbarui; instruksi lisan panitia tetap berlaku.

## 10. Desain frontend

```text
src/
  app/                 router, providers, auth bootstrap
  features/
    registration/      form, tiket, recovery
    event/             agenda, mode, snapshot
    teams/             anggota, operator, peran
    missions/          instruksi, draf, submit
    scoring/           review, ledger, koreksi
    admin/             setup dan kontrol sesi
    display/           proyektor tanpa data privat
    capsule/           kenangan dan survei
  shared/              ui, validation, errors, supabase client
  offline/             cache dan outbox
supabase/
  migrations/          schema, constraints, RLS, RPC
  functions/           registration, recovery, check-in
  tests/               policy dan transaction tests
```

Route: `/e/:slug` undangan; `/e/:slug/register`; `/ticket`; `/app/today`; `/app/missions/:id`; `/app/team`; `/app/memories`; `/staff`; `/staff/reviews`; `/admin`; `/display/:eventId`. Segmen route disesuaikan event aktif; backend tidak mempercayai eventId route sebagai izin.

Navigasi peserta: Malam Ini, Misi, Sahabat Kita, Kenangan. State form lokal; data server melalui Query. Query key menyertakan auth identity + eventId + teamId yang relevan. Reset seluruh cache setelah binding/role berganti.

Warna biru malam dan emas hangat, kontras memadai, teks mudah dibaca, tombol sentuh besar, label form eksplisit, error terkait field, dukungan keyboard dan reduced-motion. Animasi tidak menghalangi navigasi; mode hening tanpa efek perayaan/suara. Sediakan input kode pos manual jika kamera ditolak/tidak tersedia.

## 11. Nonfunctional requirements

Target untuk diuji, bukan klaim kapasitas yang sudah dibuktikan:

- 100 peserta, 20 staf/display, dan burst 20 pengiriman/review dalam 10 detik.
- Halaman inti interaktif ≤3 detik pada perangkat Android kelas menengah dan koneksi 4G pengujian.
- Mutasi server p95 ≤2 detik di region deployment yang dipilih, di luar gangguan jaringan pengguna.
- Skor tidak berganda pada retry/konkurensi; isolasi lintas acara dan privasi memiliki toleransi kegagalan nol.
- UI tetap bisa menampilkan agenda cache saat offline; sinkronisasi tidak menjanjikan realtime ketika terputus.
- Ukur quota dan biaya Auth/Realtime/Storage sebelum acara; tidak mengasumsikan paket gratis mencukupi.

## 12. Pengujian dan penerimaan

| Area | Skenario wajib |
|---|---|
| Form | Kuliah saja, kerja saja, keduanya, tidak keduanya; field tersembunyi dibersihkan; nomor dinormalisasi |
| Registrasi | Dua request merebut kursi terakhir; retry request sama; nomor sama bersamaan; pengecualian keluarga oleh admin |
| Auth | Sesi anonim tanpa membership ditolak; recovery mencabut binding lama; nomor HP bukan login |
| RLS | Peserta A gagal membaca biodata B; staff acara A gagal akses B; display gagal baca tabel mentah |
| Misi | Salah slot/QR, lewat deadline, revisi, tiga percobaan, operator diganti, anggota tidak aktif |
| Skor | Dua approval bersamaan, retry, rollback saat gagal, koreksi selisih, total ledger sama completion |
| Waktu | Pause/resume berulang, reload, deadline lintas tengah malam, review setelah slot tutup |
| Offline | Draf antre lalu kedaluwarsa, cache beda akun, petugas rekonsiliasi manual |
| Privasi | Tidak ada HP/recovery di log, QR, realtime, proyektor, atau cache publik |
| Penutup | Target tercapai belum membuka otomatis; override wajib alasan; survei tidak mengunci kartu |

Unit test untuk aturan/validasi; integration database untuk constraints, RLS, transaksi; E2E untuk register → check-in → operator submit → validasi → capsule. Lakukan simulasi perangkat nyata dan pemeriksaan akses dengan JWT tiap peran, bukan hanya pengujian service-role.

## 13. Deployment, observabilitas, dan operasi

- Pisahkan local/staging/production; staging hanya data sintetis.
- CI: install lockfile, lint, typecheck, unit test, migrasi pada database bersih, SQL policy test, build, E2E inti.
- Secrets Edge hanya di environment server; frontend hanya URL dan publishable key. Tidak commit `.env`; sediakan `.env.example` tanpa nilai nyata saat implementasi.
- Deploy migrasi kompatibel dahulu, lalu frontend/Edge. Hindari perubahan destruktif menjelang acara. Ambil backup sesuai kemampuan paket dan uji restore sebelum acara.
- Gunakan correlationId, error code, latency, reconnect count, dan panjang antrean validasi; redaksi payload pribadi. Audit mencatat aksi domain tanpa menyalin isi biodata/refleksi/token.
- Siapkan runbook: koneksi mati → lembar cadangan; kesalahan skor → koreksi; tiket bocor → rotasi; perangkat hilang → recovery/revoke; penutup tertahan → override beralasan.
- Rollback frontend ke build sebelumnya; perbaikan database melalui migrasi maju yang ditinjau. Jangan menghapus ledger untuk memperbaiki tampilan.

## 14. Tahapan implementasi

1. Fondasi schema, RLS, Auth, registrasi kondisional, kapasitas, dan pemulihan.
2. Tiket/check-in, pembagian kelompok, penugasan staf dan operator, agenda.
3. Lima misi seed, slot rotasi, submission, review, ledger, dan rekonsiliasi.
4. Mode hening, realtime, display aman, cache agenda, kapsul dasar, survei.
5. Uji otorisasi/konkurensi, simulasi lapangan, backup dan runbook.
6. Fase lanjutan setelah evaluasi: pertanyaan termoderasi, refleksi digital privat, foto berizin, paspor perkenalan.

Keputusan yang perlu dikonfigurasi panitia sebelum peluncuran: lokasi/tanggal, jadwal salat, jumlah kelompok dan petugas, materi yang disetujui pembina, kapasitas, periode akses kenangan, serta kebijakan retensi yang diumumkan. Keputusan tersebut tidak menghalangi pembangunan fondasi.

## 15. Referensi teknis

Dokumentasi resmi sebagai dasar pemilihan kemampuan platform; detail API harus diverifikasi saat implementasi:

- [Supabase Anonymous Sign-Ins](https://supabase.com/docs/guides/auth/auth-anonymous): identitas tanpa email/password; tetap membutuhkan kebijakan akses aplikasi.
- [Supabase Row Level Security](https://supabase.com/docs/guides/database/postgres/row-level-security): isolasi akses database berdasarkan identitas dan relasi.
- [Supabase Database Functions](https://supabase.com/docs/guides/database/functions): RPC dan pembatasan eksekusi fungsi database.
- [Supabase Realtime Authorization](https://supabase.com/docs/guides/realtime/authorization): otorisasi kanal privat.
- [Supabase Edge Function Auth](https://supabase.com/docs/guides/functions/auth): validasi identitas dan konsekuensi akses administratif yang melewati RLS.

Arsitektur, nilai target, state, retensi, dan kebijakan permainan dalam dokumen ini adalah keputusan desain proyek, bukan ketentuan dari penyedia platform.

## Tambahan implementasi: kuis pribadi

Implementasi kuis terpisah dari misi kelompok dan ledger Lentera. React memakai rute `/e/:slug/quiz`; admin mengelola tema/soal dan pengumuman pada tab **Kuis pribadi**. Migrasi `006` dan `007` menambahkan tabel privat serta RPC untuk soal, percobaan 10 detik, jawaban, dan peringkat akhir.

`start_quiz_question` membuka teks/pilihan dan menetapkan deadline server `started_at + 10 seconds`. Sebelum mulai, snapshot peserta tidak memuat teks/pilihan. Satu peserta hanya bisa memiliki satu soal berjalan; restart/refresh/pemulihan tiket tidak mengubah deadline. `answer_quiz` menilai di server dan menolak jawaban terlambat. Isi soal dibekukan sejak percobaan pertama, termasuk jika tidak ada jawaban. Migrasi `009` menahan `correctIndex`, pembahasan/sumber, `answer.correct`, dan poin per soal sampai pengumuman akhir global (`reviewOpen`, `rankingState='revealed'`). Skor pribadi tetap tampil langsung. Setelah pengumuman, seluruh soal terpublikasi dapat diulas dalam mode baca saja, termasuk soal yang belum dicoba. Admin tetap mendapat kunci untuk pengelolaan soal.

Otorisasi menggunakan binding peserta per acara tanpa OTP. Mutasi mengunci acara lalu peserta/soal agar penilaian, pembukaan misi, dan pengumuman akhir terserialisasi. Jawaban benar bernilai 10, lainnya 0; pasangan peserta/soal unik mencegah poin ganda. Polling peserta 2 detik dan waktu server menyelaraskan hitung mundur; server tetap menjadi penentu penerimaan.

Kuis diblokir bila acara bukan `live`, mode hening, peringkat akhir sudah diumumkan, atau permainan kelompok sudah dimulai dan masih ada assignment selain `completed`. Blokir misi berlaku untuk seluruh acara. Deadline soal yang terlanjur dibuka tidak dipause/reset.

Peringkat memiliki state `live → hidden → revealed`. Admin bisa menyembunyikannya menjelang akhir; trigger finale juga menyembunyikannya saat puzzle dimulai atau kapsul dibuka. RPC proyektor mengirim papan kosong saat `hidden`/hening, termasuk menolak akses langsung fungsi implementasi lama. Saat `revealed`, kuis ditutup dan tabel privat `quiz_final_rankings` menyimpan hasil tetap secara atomik. Pengumuman hanya untuk admin acara, memakai versi, konfirmasi UI, dan audit log. Peringkat ini memuat nama panggilan/poin tanpa HP atau biodata privat.

Lihat [spesifikasi dan panduan kuis](./KUIS-PRIBADI.md) untuk aturan urutan skor, retensi, API, dan pengujian lokal.

Migrasi `008` menambahkan seed privat per peserta dan `quiz_attempts.option_order`. Urutan soal dibentuk deterministik dari seed/ID soal; pilihan diacak ketika percobaan pertama dibuat dan disimpan bersama percobaan. Urutan tidak bergantung pada auth user/browser, sehingga pemulihan binding tidak mengacak ulang. Snapshot peserta tidak mengekspos seed/permutasi dan memetakan indeks jawaban/kunci ke urutan tampilan. Endpoint jawaban menerjemahkan indeks tampilan ke indeks asli sebelum menjalankan penilaian dan pemeriksaan waktu/status. Admin tetap memakai urutan asli. Backfill memakai permutasi identitas untuk percobaan lama, termasuk jawaban historis tanpa percobaan, agar label/hasil yang sudah terlihat tidak berubah.


## Implementasi sesi, panitia, kenalan, dan buku

- Migrasi `202611140010_mission_sequence_and_breaks.sql`: membungkus `game_command` dengan pemeriksaan urutan per kelompok, aksi `open_session`/`finish_session`, dan gating kuis berdasarkan sesi aktif kelompok peserta. Persetujuan membuka kuis langsung; mengakhiri sesi hanya menutup waktu. Pemeriksaan versi dan request idempotency tetap berlaku.
- Migrasi `202611140011_staff_console.sql`: RPC admin `get_event_staff`/`manage_event_staff`, versi daftar panitia, perlindungan admin aktif terakhir. Edge Function `staff-admin` memverifikasi bearer dan akses admin sebelum membuat akun permanen melalui service role; kata sandi tidak disimpan di tabel aplikasi. Akun baru langsung aktif tanpa OTP. Mode grant mempertahankan kata sandi akun yang sudah ada.
- Migrasi `202611140012_acquaintance_challenge.sql`: kode kenalan publik terpisah dari kode pemulihan, catatan privat, pasangan pengirim-teman unik, larangan diri sendiri, validasi kode dan nama, batas 100 kiriman/jam. Papan akhir mengikuti status peringkat kuis.
- Migrasi `202611140013_memory_book.sql`: pengaturan buku, foto privat, snapshot seluruh peringkat peserta dan kelompok saat ranking diumumkan. Buku lengkap memerlukan ranking revealed dan capsule_unlocked_at. Akses foto pribadi, kelompok, dan kegiatan dibatasi acara dan pemilik.

Rute React tambahan `/e/:slug/friends` dan `/e/:slug/memories`; dashboard menambah Kelola Panitia, Kenalan, dan Buku Kenangan. Query cache pengelolaan dibersihkan saat sesi panitia berubah. PDF memakai print CSS A4 dan window.print setelah gambar selesai dibaca. Foto MVP berupa JPEG data URL dalam PostgreSQL privat, bukan bucket Storage. Batas dan alur lengkap ada di [BUKU-KENANGAN.md](BUKU-KENANGAN.md).

Untuk lokal jalankan migrasi tanpa reset: `node node_modules/supabase/dist/supabase.js migration up`. Pastikan Edge Functions lokal berjalan setelah menambahkan `staff-admin`. Untuk lingkungan hosted, deploy `staff-admin` dengan konfigurasi fungsi dan allowed origins yang sama dengan fungsi panitia lain; service role hanya berada di server.


Migrasi `014` menambah unggah foto kelompok oleh pengirim jawaban setelah Misi 1 dibuka, termasuk penggantian foto saat anggota terlambat bergabung. Snapshot sebelum penutupan menampilkan foto sendiri dan kelompok sendiri untuk persiapan, sementara ranking dan isi buku tetap terkunci. Migrasi `015` menambahkan foto profil teman hanya pada catatan kenalan milik pemanggil, tanpa membuka album pribadinya atau foto pada leaderboard publik.

Foto dapat dipilih dari file/galeri atau kamera melalui input capture native (`user` untuk selfie, `environment` untuk kegiatan/kelompok). Dukungan kamera mengikuti perangkat/browser. Export Story dibuat lokal dengan Canvas 1080 x 1920, memuat foto yang sudah diizinkan dalam snapshot, identitas MTA Cabang Depok DIY, dan pencapaian akhir; PNG dipratinjau sebelum disimpan atau dibagikan memakai Web Share bila didukung.

Migrasi `016` menerapkan [bank trivia](BANK-TRIVIA.md) dan wrapper manage_quiz untuk lima tema tetap, rujukan berlink dan konfirmasi pemeriksaan manusia sebelum publikasi. Pemeriksaan itu bukan verifikasi otomatis kesahihan atau makna tema. Soal yang sudah dibuka dan skor historis tidak diubah oleh perpindahan bank.


## Bank tanpa kuota dan kuis wajib per sesi

Migrasi `017` menyediakan 100 soal awal dengan seed idempoten; tidak ada batas tetap per tema pada query maupun penambahan soal. Urutan seluruh soal terpublikasi mengikuti seed acak peserta, dan pertanyaan baru muncul tanpa mengulang progres lama.

Migrasi `018` menambahkan required_quizzes, required_quiz_items (salinan materi), required_quiz_runs (seed peserta), dan required_quiz_attempts (deadline, permutasi, jawaban, nilai). Migrasi `019` memungkinkan pemilihan manual ID soal sesuai tema serta pemeriksaan jumlah, keunikan, kepemilikan acara, dan status publikasi.

RPC get_required_quiz_snapshot menjaga teks sebelum percobaan dan menahan kunci sampai ranking revealed. manage_required_quiz hanya untuk admin dengan versi sesi; play_required_quiz mengunci acara dan peserta, memeriksa sesi/misi/mode hening, menilai di server, dan mempertahankan deadline 10 detik pada retry. start_quiz_question memakai penguncian peserta yang sama agar dua mode tidak membuka timer paralel. Nilai asesmen tidak ditambahkan ke quiz_answers atau score_transactions.

UI peserta `/e/:slug/required-quiz`; dashboard menambah tab Kuis wajib. Pengingat tersedia sebagai banner dan Web Push opsional; lihat [setup push](PUSH-NOTIFIKASI.md). [Panduan operasional](KUIS-WAJIB.md).


Migrasi `020`/`021` menambahkan langganan privat, antrean, klaim dengan lease, dan cache keanggotaan 10 besar. Trigger membuka misi/kuis serta jawaban trivia membuat job. Worker Node mengirim Web Push terenkripsi melalui web-push; Edge Function push-message memvalidasi tiket acak dan status terbaru sebelum service worker menampilkan pesan. Ranking memeriksa state live dan versi visibilitas pada kedua tahap, tanpa membawa teks ranking di payload provider. Langganan endpoint dibatasi ke penyedia browser HTTPS.

UI kuis pribadi dan kuis wajib membuka soal pertama otomatis saat masuk tema/sesi baru. Setelah jawaban tersimpan atau waktu habis, soal berikutnya menunggu tombol **Lanjut** agar peserta dapat berhenti lebih dulu. Nomor soal serta navigasi bernomor dihapus; timer dan penilaian server tetap. Ulasan akhir memakai tombol sebelumnya/berikutnya.


## Sesi, acara, dan misi mandiri terbaru

Migrasi `022` menambahkan `mission_assignments.session_ended_at`; migrasi `027` memperketat urutan menjadi tahap global acara melalui `game_sessions`. Semua jalur pembukaan memerlukan akhir tahap sebelumnya di tingkat acara. Akhiri sesi menutup seluruh assignment terkait tanpa completion atau poin. Snapshot memuat `sessions`, `eventTitle`, dan `sessionEndedAt`. Pembukaan sesi berikutnya tetap manual. Pemetaan entry point, retensi, dan bukti uji terbaru ada pada [tindak lanjut review](TINDAK-LANJUT-REVIEW-2026-12-06.md).

Migrasi `023` menyediakan get_managed_events dan manage_event untuk daftar acara, pembuatan, dan pengubahan jadwal berversi. Hanya akun permanen dengan peran admin aktif dapat membuat acara; hanya admin acara terkait dapat mengeditnya. Alamat slug tetap, waktu disimpan timestamptz UTC dan form selalu WIB. Penutupan otomatis memakai finish_due_events, hanya dapat dipanggil service role. Ini mengubah status finished, registration_open false, dan mencatat auto_finished_at tanpa membuka ranking. Deadline juga diperiksa pada permainan, kuis, dan insert peserta. Edge registration/check-in menjalankan penutupan jatuh tempo sebelum transaksi.

Jalankan `node scripts/event-clock.mjs --local` untuk lokal; local:start menjalankannya otomatis. Worker lokal berjalan setiap 5 detik. Untuk hosted, jalankan proses Node dengan SUPABASE_URL dan SUPABASE_SERVICE_ROLE_KEY lalu `node scripts/event-clock.mjs`, atau jadwalkan `node scripts/event-clock.mjs --once`. Jangan memakai variabel VITE untuk service role. Proses ini harus tetap tersedia agar status tersimpan berubah otomatis tanpa browser.

Migrasi `024` menghapus paksaan pendamping setelah percobaan ketiga Misi 2 dan menyediakan pilihan tugas kepedulian saat penugasan Misi 5 dibuat. Validasi struktur jawaban, versi, otorisasi, dan rubrik skor tetap berlaku. MissionGuide menyajikan panduan digital dan format laporan di peserta serta pratinjau panitia. Observasi pada form penilaian berarti pemeriksaan kiriman melalui aplikasi; tidak mensyaratkan pendamping fisik.
