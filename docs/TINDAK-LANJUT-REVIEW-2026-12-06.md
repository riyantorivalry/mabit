# Tindak lanjut review Jejak Sahabat

Sumber: [REVIEW-APLIKASI-2026-12-06.md](REVIEW-APLIKASI-2026-12-06.md). Dokumen review asli dipertahankan sebagai catatan temuan sebelum perbaikan.

## Keputusan produk

Lima sesi adalah **rundown bersama per acara**. Persetujuan jawaban tetap per kelompok dan membuka kesempatan kuis lebih awal. Persetujuan tidak membuka sesi acara berikutnya. Panitia harus mengakhiri sesi untuk seluruh acara, lalu membuka sesi berikutnya secara manual. Berakhirnya timer hanya menutup pengiriman.

## Daftar implementasi

| Temuan | Implementasi | Bukti utama |
|---|---|---|
| R01 | `game_sessions` menyimpan pembukaan/akhir tiap tahap per acara. Semua jalur `open`, `reopen`, dan `open_session` memeriksa akhir tahap sebelumnya. Penutupan sebagian kelompok ditolak. | Migrasi 027; `event-flow.test.ts`, `MissionTabs.test.tsx` |
| R02 | Tindakan utama **Akhiri sesi** berlaku seluruh acara. Tindakan lama `close` diberi nama **Hentikan waktu pengerjaan** dan menjelaskan bahwa sesi berikutnya tetap terkunci. Konfirmasi menyebut sesi, nama acara, dan jumlah kelompok. | `StaffGamePanel.tsx` |
| R03 | Tab dan judul memakai `missionStatus`. Penilaian ditampilkan terpisah dari akhir sesi. Sesi yang diakhiri mempunyai CTA menuju tahap berikutnya; pilihan awal panitia melewati sesi yang telah berakhir. | `MissionTabs.tsx`, `ParticipantGame.tsx`, `StaffGamePanel.tsx` |
| R04 | Setelah sesi diakhiri, keputusan revisi ditolak server dan pilihan revisi dinonaktifkan. Kiriman tetap dapat disetujui/dinilai. Revisi lama yang telanjur terkunci dikembalikan ke antrean penilaian dengan audit, tanpa membuka pengerjaan atau menambah nilai. | Migrasi 027/034; tes perjalanan lima sesi dan pemulihan state lama |
| R05 | Pemulihan mengirim `eventId`. Edge memeriksa pemilik kode dan acara; RPC `recover_event_ticket` memeriksa lagi sebelum merotasi token atau memindahkan binding. | Migrasi 028/032; `review-followup.test.ts` |
| R06 | Route tiket tetap tersedia setelah acara selesai untuk memulihkan akses. Pendaftaran dan permainan tetap tertutup. Kode dapat memulihkan kenangan selama masa akses kapsul yang masih berlaku, termasuk ketika tiket check-in awal kedaluwarsa. | `EventBoundary.tsx`, `ParticipantEntry.tsx`; tes pemulihan pascaacara |
| R07 | Keunikan subscription menjadi `(event_id, participant_id, endpoint)`. Menonaktifkan satu acara hanya menonaktifkan baris acara itu dan tidak melakukan unsubscribe browser global. | Migrasi 028; tes dua acara pada satu endpoint |
| R08 | Metadata publik hanya mengembalikan `live`/`finished`. Draft dan arsip tidak dikembalikan. Panitia/proyektor menggunakan RPC metadata dengan pemeriksaan penugasan. | `get_public_event`, `get_staff_event`; tes akses draft |
| R09 | Kegagalan refetch mempertahankan snapshot terakhir. Draf misi memakai sessionStorage dengan scope acara–pengguna–assignment, TTL 24 jam, validasi isi, dan pembersihan setelah kiriman diterima atau identitas berubah. Bila penyimpanan perangkat tidak tersedia, draf tetap berada di state halaman. | `drafts.ts`, `GameForms.test.tsx`, `EventBoundary.test.tsx` |
| R10 | Form tetap terpasang saat hening dan field/kirim dinonaktifkan. Tombol mulai juga dinonaktifkan. Pesan jeda menyebut draf tetap berada di halaman. | `ParticipantGame.tsx`; tes pause/resume |
| R11 | Perubahan fase atau status ranking mengembalikan layar ke tahap acara. Hening selalu mengalahkan layar lain. Mode manual ditandai dan memiliki **Ikuti tahap acara**. Ranking final ikut rotasi otomatis setelah diumumkan. | `ProjectorPage.tsx`; tes proyektor dan browser |
| R12 | Buku dan kapsul menerima peserta yang masih check-in atau pernah hadir (`checked_in_at`), dengan binding pengguna/acara dan masa akses kenangan. Hak membaca terpisah dari izin mengirim aktivitas. | Migrasi 028; `CheckInGate`, tes peserta inactive yang pernah hadir |
| R13 | Nama acara tampil pada pendaftaran, ringkasan, tiket, dan dashboard. Daftar acara menandai yang sedang dikelola dan menyediakan **Kelola acara ini**. State halaman pendaftaran dan halaman penilaian diberi key acara. Daftar semua acara dilipat secara default. | `ParticipantEntry`, `EventConsole`, `StaffDashboard` |
| R14 | Roster dipaginasi di server, 20 baris per halaman. Avatar memakai endpoint foto sendiri; cache memakai identitas auth yang konsisten. Polling kuis/jadwal menjadi 15 detik tanpa mengubah timer server 10 detik. Jadwal publik tidak lagi memanggil penutupan seluruh acara pada setiap pembacaan normal. Bundle vendor dipisah. | Migrasi 029/030; benchmark database simulasi 100 peserta |
| R15 | Job pengatur acara menjalankan penghapusan data yang melewati 90 hari. RPC hanya dapat dipanggil service role, memeriksa tenggat sendiri, menghapus graph data per acara secara transaksional, dan menyimpan `retention_runs`. Identitas yang masih dipakai acara lain dipertahankan. | Migrasi 029; tes retensi lengkap dan lintas acara; [runbook retensi](RETENSI-DATA.md) |
| R16 | Label operasional diperbesar. Informasi proyektor memakai skala minimal 18–22 px; kelompok ditampilkan bergilir maksimum enam per halaman. | CSS panitia/proyektor; pemeriksaan browser pada ukuran sasaran |

## Pemeliharaan dan UI tambahan

- Kontrak memory dan daftar acara divalidasi Zod; kegagalan kontrak menampilkan pesan sederhana.
- Perintah game memakai union bertipe berdasarkan tindakan/payload.
- Halaman pendaftaran/tiket/pemulihan dipisahkan dari router aplikasi. Form penilaian/koreksi dan panel check-in dipisahkan dari komponen panitia utama. Sesi autentikasi peserta memakai hook bersama; sesi staf dan display tetap terpisah.
- `RenderBoundary` menangani exception render/lazy import dengan pilihan muat ulang.
- `npm run check:types` mencakup frontend, shared, dan seluruh tes. `npm run check:edge` menjalankan pemeriksaan Deno untuk keempat Edge Function. `DENO_BIN` dapat menunjuk runtime Deno jika tidak ada pada PATH.
- `npm run lint` menjalankan pemeriksaan TypeScript termasuk deklarasi/parameter yang tidak dipakai. `npm run format:check` dan `npm run local:test-scripts` tersedia. Migrasi lama tidak diformat ulang atau diedit.
- Tiket menampilkan **Kegiatan sekarang** sebagai CTA utama. Anggota diberi tahu siapa pengirim jawaban kelompok. Kuis wajib tetap diberi penjelasan bahwa perlu diisi setelah sesi.

## Pengukuran terkontrol

Perintah: `npm run local:benchmark`. Skrip menggunakan database PGlite sementara, bukan data peserta di Supabase.

| Bacaan pada fixture 100 peserta | JSON sebelum | JSON sesudah | Median SQL sebelum / sesudah |
|---|---:|---:|---:|
| Daftar peserta | 36.233 byte | 7.352 byte / halaman | 3,59 / 3,91 ms |
| Foto profil dengan album pribadi 5 foto | 501.516 byte | 100.039 byte | 14,04 / 2,56 ms |

Ukuran foto contoh sekitar 100 KB per foto. Angka SQL bergantung mesin. Ini bukan pengukuran HTTP, throughput Wi-Fi, biaya hosted, atau jaminan kapasitas. Polling kuis 100 peserta secara teoretis turun dari 50 menjadi sekitar 6,7 request/detik; aksi jawaban dan permintaan lain tetap menambah trafik. Jalankan uji jaringan lokasi sebelum acara.

## Entry point database aktif

| Area | Entry point | Aturan utama |
|---|---|---|
| Rundown | `game_command`, `get_game_snapshot` | Migrasi 027; pemeriksaan tahap global mengelilingi transaksi dan idempotensi yang sudah ada |
| Pemulihan | `recover_event_ticket` | Migrasi 032; event harus cocok, kode tetap diperiksa oleh rotasi token |
| Metadata | `get_public_event`, `get_staff_event` | Migrasi 028; publikasi dan penugasan berbeda |
| Notifikasi | `set_push_subscription`, `resolve_push`, `claim_push_deliveries` | Subscription per peserta/acara; resolver tetap memeriksa visibilitas ranking dan tenggat |
| Kenangan | `get_memory_snapshot`, `get_my_portrait`, `manage_memory` | Hak baca pernah hadir; pengiriman foto tetap membutuhkan acara aktif dan check-in saat ini |
| Peserta panitia | `get_staff_dashboard_page` | Migrasi 030; filter dan pagination server; endpoint lama dipertahankan untuk kompatibilitas skrip |
| Proyektor/kegiatan | `get_display_snapshot`, `get_participant_activity` | Migrasi 031; informasi sesi tanpa membocorkan jawaban atau data pribadi |
| Retensi | `purge_expired_event`, `purge_due_events` | Service role saja; 90 hari; audit tanpa biodata |

Fungsi lama yang di-rename bukan API peserta dan izin pemanggilannya dicabut. Hindari mengganti fungsi lama secara langsung; tambahkan migrasi untuk aturan baru.

## Validasi dan batas yang masih perlu diperiksa di lokasi

Pemeriksaan browser nyata berhasil pada acara sintetis terpisah: registrasi kuliah/kerja, unduh tiket, check-in, lima kiriman beserta penilaian panitia, transisi sesi manual, puzzle, pembukaan kapsul, dan unduhan PNG. Pemeriksaan tambahan memverifikasi draf tetap ada saat hening, penguncian tahap global, prioritas puzzle/hening/kapsul terhadap layar manual, giliran ranking final, pemulihan setelah acara selesai, penolakan kode acara lain, buku pribadi yang dipulihkan, serta pencetakan PDF (artefak 109.044 byte).

Viewport peserta 390 px tidak mengalami overflow horizontal. Pada proyektor 1366×768 dengan fixture 20 kelompok, enam kartu tampil per giliran; setelah perbaikan layout, tinggi dokumen 768 px dan batas bawah kartu sekitar 653 px. Viewport 1920×1080 juga diperiksa. Ini memverifikasi geometri layar browser, bukan keterbacaan optik dari jarak duduk.

Artefak disimpan privat pada `.local/review-followup-*`, `.local/review-projector-compact.png`, `.local/review-compact-ui.json`, dan `.local/review-performance.json`.

| Pemeriksaan akhir | Hasil |
|---|---|
| `npm test -- --maxWorkers=1 --testTimeout=15000` | 34 file, **193 tes lulus** |
| `npm run local:test-scripts` | 3 tes lulus |
| `npm run lint` | Lulus; TypeScript dan pemeriksaan deklarasi tak terpakai |
| `npm run check:types` | Lulus; source dan seluruh tes |
| `npm run check:edge` | Lulus; empat Edge Function menggunakan Deno 2.6.1 |
| `npm run format:check` | Lulus |
| `npm run build` | Berhasil; chunk terbesar sekitar 477 KB, tanpa peringatan di atas 500 KB |
| `node scripts/browser-local.mjs` | Registrasi kuliah/kerja → tiket → check-in → lima misi/penilaian → puzzle → kapsul → PNG → proyektor berhasil |
| Browser tindak lanjut | Gate global, pause/resume draf, 20 kelompok, prioritas layar, ranking final, pemulihan pascaacara, buku, dan PDF berhasil |
| Retensi pada Supabase lokal nyata | Satu acara sintetis dihapus; acara B tetap utuh; dua akun anonim uji terhapus |

Migrasi 027–034 sudah diterapkan pada Supabase lokal tanpa reset acara pengguna. Acara sintetis untuk uji retensi dibersihkan secara sengaja; screenshot/PDF bukti tetap ada pada `.local`. Pengatur jadwal, retensi, dan push dijalankan bersama melalui `npm run local:start`.

Sesudah migrasi 034 ditambahkan, 18 tes fokus perjalanan acara dan pemulihan state revisi lama dijalankan ulang dan lulus. Perbaikan ini tidak memberi completion atau skor otomatis.

Kamera fisik, push lintas HP, jaringan lokasi, keterbacaan dari jarak duduk peserta, dialog unduh pada WA/IG, serta penghapusan backup provider tidak dapat dibuktikan hanya dengan tes browser/database lokal. Penanggung jawab acara harus menjalankan uji perangkat dan prosedur backup pada runbook. Isi keagamaan bank soal tetap memerlukan persetujuan penanggung jawab materi; tidak dianggap tervalidasi oleh review engineering ini.
