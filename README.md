# Jejak Sahabat

Implementasi MVP mabit: React + TypeScript + Vite + Tailwind dan backend Supabase untuk registrasi, check-in, kelompok, lima misi, Lentera Kebersamaan, proyektor, puzzle penutup, dan Kapsul Fajar.

Panduan penggunaan untuk peserta, panitia, fasilitator, dan operator layar: [Panduan Aplikasi Jejak Sahabat](docs/PANDUAN-APLIKASI.md).

[Panduan deploy VPS dan GitHub Actions](docs/DEPLOY-VPS.md).

Tindak lanjut seluruh temuan review 6 Desember, keputusan lima sesi sebagai rundown bersama, bukti uji, dan batas verifikasi: [Tindak Lanjut Review](docs/TINDAK-LANJUT-REVIEW-2026-12-06.md). Retensi database beserta prosedur backup: [Retensi Data](docs/RETENSI-DATA.md).

## Yang sudah tersedia

- Undangan/halaman registrasi responsif, state loading/error/tutup/pratinjau, serta ringkasan sebelum konfirmasi.
- Nama lengkap, panggilan, HP, asal, kuliah (jurusan + kampus), dan pekerjaan; kuliah/kerja dapat dipilih sekaligus atau tidak keduanya.
- Validasi bersama di browser dan Edge Function, normalisasi nomor HP, penghapusan field kondisional yang tidak digunakan.
- Auth anonim, registrasi atomik dengan kuota, deduplikasi nomor, idempotensi, rate limiting persisten, dan RLS data pribadi.
- QR tiket tanpa biodata, unduh tiket/kode pemulihan, penerbitan ulang, dan pemulihan perangkat melalui kode pribadi. Hash token disimpan di server; penerbitan ulang membatalkan kode lama.
- Kode peserta kini delapan karakter (contoh `ABCD-EFGH`) untuk pemulihan akses sekaligus check-in manual tanpa OTP. Kode panjang lama tetap diterima; menerbitkan ulang tiket menggantinya dengan kode singkat.
- Login panitia dengan sesi terpisah, statistik acara, daftar peserta dengan pencarian/filter/paginasi 20 baris, dan detail biodata.
- Scan QR kamera (ZXing, dimuat ketika kamera dinyalakan) atau input kode tiket, pratinjau identitas, lalu konfirmasi hadir. Scan ulang tidak menggandakan check-in.
- Enam template kelompok sahabat, penambahan kelompok berlabel, penempatan manual, pelepasan anggota, dan pembagian otomatis peserta belum berkelompok sesuai kapasitas.
- Peserta melihat kelompoknya setelah check-in; data diperbarui setiap 15 detik. Dashboard panitia mengambil ulang setiap 30 detik atau melalui tombol Muat ulang.
- Lima misi kelompok, operator terpilih, pengiriman dan revisi jawaban, klaim tugas kepedulian eksklusif, penilaian berbasis rubrik, serta riwayat Lentera dan koreksi selisih.
- Kontrol pembukaan/perpanjangan/penutupan sesi, target bersama yang dikunci, dan mode hening yang mempertahankan sisa waktu server. Panel misi memperbarui snapshot setiap 10 detik dan ketika tab difokuskan kembali.
- Proyektor dengan akun khusus dan snapshot agregat aman, progres kelompok tanpa peringkat individu, serta tampilan hening yang direduksi di server.
- Puzzle penutup berupa satu fragmen per kelompok, klaim setelah lima misi selesai, fragmen cadangan dengan alasan, penyusunan papan bersama, serta pemeriksaan urutan di server.
- Kapsul Fajar dibuka eksplisit oleh admin; kartu/badge pribadi yang dapat diunduh sebagai PNG, pesan panitia, masa akses, dan survei opsional tanpa mengunci kartu.
- Kuis pribadi pilihan ganda: 5 tema tetap/100 soal awal, tanpa batas jumlah soal per tema, bisa dimainkan setelah check-in, timer server 10 detik per soal, +10 poin per jawaban benar, tanpa pengulangan waktu atau skor. Kuis berhenti hanya selama sesi misi kelompoknya masih berjalan. Setelah misi kelompok disetujui panitia atau sesi berakhir, anggota kelompok bisa kuis memakai sisa waktu.
- Urutan soal dan pilihan jawaban diacak per peserta di server. Urutan tetap sama setelah refresh/pemulihan tiket; timer, penilaian, dan jawaban lama tetap cocok. Seed/permutasi tidak dikirim ke peserta.
- Skor pribadi tetap tampil selama bermain. Kunci, benar/salah per soal, dan pembahasan ditahan server sampai admin menutup kuis dan mengumumkan peringkat akhir; setelah itu seluruh soal terpublikasi bisa diulas tanpa mengubah jawaban.
- Admin membuat soal dalam lima tema tetap, memilih kunci, mengecek pembahasan/rujukan, serta menampilkan atau menyembunyikan materi. Soal yang sudah dijawab dikunci isinya. [Panduan kuis pribadi](docs/KUIS-PRIBADI.md).
- Proyektor menampilkan 10 besar kuis dengan nama panggilan dan poin; skor kuis terpisah dari Lentera. Tampilan Lentera dan kuis bergantian setiap 20 detik pada fase progres, atau dipilih manual. Peringkat disembunyikan saat mode hening dan menjelang penutup, lalu diumumkan dan dikunci admin pada acara akhir.
- Tampilan HP dengan tombol sentuh minimal 44 px pada navigasi utama/kuis, input 16 px, area aman layar, timer dan tombol kirim yang tetap mudah dijangkau, serta instruksi kuis yang bisa dibuka/tutup. Transisi kartu, animasi perubahan skor, latar proyektor, dan partikel perayaan menghormati preferensi reduced motion; soal bertimer tampil langsung dan mode hening tetap tenang.

Belum termasuk pengubahan profil, pengecualian nomor keluarga oleh panitia, jadwal/rotasi pos otomatis dan QR pos, PWA/offline, serta otomatisasi penghapusan data. Persetujuan foto hanya disimpan; galeri foto, pertanyaan termoderasi, dan surat pribadi digital tetap fase berikutnya. Kapsul dasar tidak memerlukan fitur-fitur tersebut. Dashboard roster dan pengaturan memerlukan role `admin`. Fasilitator/penjaga pos dapat menilai hanya kelompok yang ditugaskan melalui halaman validasi khusus.

## Menjalankan frontend

Gunakan Node 22.12+ atau Node 24. Di PowerShell yang memblokir `npm.ps1`, gunakan `npm.cmd` seperti contoh berikut.

```powershell
npm.cmd ci
Copy-Item .env.example .env.local
npm.cmd run dev
```

Buka URL yang dicetak Vite (default http://127.0.0.1:5173). Tanpa konfigurasi Supabase, form berfungsi sebagai pratinjau, konfirmasi pengiriman dinonaktifkan, dan tidak ada data registrasi yang disimpan. Jangan memasukkan data nyata pada pratinjau/perangkat bersama.

Isi `.env.local` dengan URL project dan **publishable key** (atau legacy anon key), bukan secret/service-role:

```dotenv
VITE_SUPABASE_URL=https://PROJECT.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=YOUR_PUBLISHABLE_KEY
VITE_EVENT_SLUG=jejak-sahabat
```

Restart Vite setelah mengubah environment. Route undangan: `/e/jejak-sahabat`; route tiket: `/e/jejak-sahabat/ticket`. Token/recovery tidak ada di URL atau localStorage aplikasi. Sesi Auth SDK disimpan agar peserta tetap dapat mengakses pendaftarannya di browser yang sama.

## Backend lokal

Jalankan aplikasi beserta layanan lokal dengan `npm.cmd run local:start`. Untuk menghapus seluruh data Supabase lokal dan menjalankan aplikasi dari awal, gunakan **`npm.cmd run local:fresh`**. Nyalakan Docker Desktop terlebih dahulu dan hentikan proses aplikasi sebelumnya dengan Ctrl+C. Reset membuat ulang migrasi, seed, acara, dan akun uji tanpa OTP; password akun uji ada di `.local/demo-accounts.json`. Gunakan jendela privat baru karena tiket dan sesi lama tidak berlaku. Selengkapnya ada di [panduan mulai ulang](docs/PANDUAN-APLIKASI.md#mulai-lagi-dengan-data-kosong).

Butuh Docker Desktop dengan Linux engine aktif dan Supabase CLI (jalankan melalui `npx.cmd supabase` jika belum terpasang).

```powershell
npx.cmd supabase start
npx.cmd supabase db reset
```

`db reset` hanya untuk database **lokal pengembangan**; menghapus data lokal dan menjalankan migration/seed. Jangan menjalankannya terhadap data acara nyata. `supabase status` menampilkan URL/key lokal untuk `.env.local`.

Buat `supabase/.env.local` (diabaikan Git):

```dotenv
REGISTRATION_HMAC_SECRET=GANTI_DENGAN_SECRET_ACAK_MINIMAL_32_KARAKTER
ALLOWED_ORIGINS=http://localhost:5173,http://127.0.0.1:5173
```

Generate secret dari sumber acak kriptografis (misalnya `node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"`), lalu simpan secara privat. Secret HMAC harus stabil selama pendaftaran; rotasi memerlukan migrasi hash klaim nomor. Jangan masukkan secret ke variabel `VITE_*`.

```powershell
npx.cmd supabase functions serve --env-file supabase/.env.local
```

`verify_jwt=false` pada konfigurasi fungsi disengaja untuk mendukung signing key modern: handler tetap memverifikasi JWT melalui `auth.getUser` sebelum akses database. Request tanpa sesi tidak dapat mendaftar.

Seed membuat acara pengembangan 100 peserta tanpa tanggal atau lokasi nyata. Jadwal tidak direkayasa di UI. Atur tanggal/lokasi di Supabase Studio sebelum simulasi.

## Menyambungkan Supabase hosted

1. Buat/pilih project Supabase. Aktifkan **Anonymous Sign-Ins** pada pengaturan Auth; atur CAPTCHA/rate limit sesuai kebutuhan produksi. Jika CAPTCHA diwajibkan, integrasi widget/token frontend masih perlu ditambahkan sebelum pendaftaran dibuka.
2. Login/link CLI ke project yang benar, lalu jalankan migration dengan `supabase db push`. Tinjau target dan SQL sebelum menerapkan pada project berisi data.
3. Jalankan isi `supabase/seed.sql` hanya untuk pengembangan, atau buat acara nyata melalui SQL Editor. Pastikan status `live`, slug sesuai frontend, `registration_open=true`, kapasitas serta `starts_at`/`ends_at` terisi. Akses tiket berakhir 30 hari setelah `ends_at`; bila kosong menggunakan waktu registrasi +30 hari.
4. Set secret `REGISTRATION_HMAC_SECRET` dan `ALLOWED_ORIGINS` lewat dashboard Edge Function Secrets. Origin harus URL frontend yang tepat tanpa trailing slash. `SUPABASE_URL` dan `SUPABASE_SERVICE_ROLE_KEY` disediakan runtime Supabase.
5. Deploy `supabase functions deploy registration` dan `supabase functions deploy check-in`. Pasang URL/publishable key frontend, build, dan sediakan fallback SPA ke `index.html` pada hosting.
6. Uji dengan data sintetis dan dua browser berbeda sebelum menerima peserta nyata. Belum dilakukan deploy cloud dalam pekerjaan tahap ini.

## Privasi dan operasi

- Tidak ada OTP: nomor HP merupakan kontak, bukan identitas terverifikasi atau password.
- Pemilik binding dapat membaca biodata sendiri. Panitia admin acara dapat membaca daftar biodata melalui RPC yang memeriksa penugasan acara, tanpa hak SELECT langsung ke data peserta lain. Tabel token, klaim telepon, audit, dan mutasi check-in tidak tersedia bagi client.
- Kode pemulihan memindahkan akses ke sesi baru. Jika kode hilang, proses bantuan panitia manual belum memiliki UI; jangan membuat endpoint pemulihan berbasis nomor HP saja.
- Duplikasi nomor mandiri ditolak dengan pesan umum. Dukungan keluarga memakai nomor yang sama akan dibuat pada jalur admin berikutnya, bukan melalui bypass di frontend.
- Rate limit: 30 request/jam per akun dan 120/jam per IP gateway; dapat disesuaikan untuk Wi-Fi bersama saat simulasi. Deploy hanya di gateway Supabase yang menangani forwarded IP.
- Tidak ada analytics atau log payload pribadi. Jangan menambahkan log body/token ketika troubleshooting.
- Pengatur acara menjadwalkan penghapusan graph data per acara setelah 90 hari dan mencatat `retention_runs`. Prosedur, penanggung jawab, serta batas penghapusan backup eksternal ada di [runbook retensi](docs/RETENSI-DATA.md). Masa berlaku tiket berbeda dari penghapusan data. Kebijakan backup provider tetap harus dikonfigurasi dan diuji sebelum menerima data nyata.
- Perubahan schema dilakukan lewat migration. Backup/restore dan runbook Supabase penuh perlu diuji sebelum acara.

## Pemeriksaan

```powershell
npm.cmd test
npm.cmd run build
npm.cmd exec --yes --package=deno -- deno check --config supabase/functions/registration/deno.json supabase/functions/registration/index.ts
npm.cmd exec --yes --package=deno -- deno check --config supabase/functions/check-in/deno.json supabase/functions/check-in/index.ts
```

Tes mencakup schema, interaksi form dan dashboard, konfirmasi check-in, SQL transaksi/idempotensi/kuota, RLS, pemulihan, rate limit, isolasi panitia antaracara, kapasitas/riwayat kelompok, pembagian otomatis, tiket kedaluwarsa/rotasi, dan scan ulang. SQL dijalankan menggunakan PGlite (PostgreSQL embedded), dengan fixture Auth dan role minimal. Ini tidak menggantikan uji Supabase Auth/Edge/gateway/konkurensi multikoneksi pada stack lokal penuh. Kamera fisik dan end-to-end terhadap Supabase belum diverifikasi pada lingkungan ini.

Dokumen desain: [Flow game](docs/FLOW-GAME.md), [SDD teknis](docs/SDD-TEKNIKAL.md). Dokumen tersebut memuat keseluruhan MVP; README ini menjelaskan batas implementasi saat ini.

## Mengaktifkan dashboard panitia

Untuk **Supabase lokal yang sudah berjalan**, tersedia perintah:

```powershell
npm.cmd run local:admin -- --email admin-baru@example.test --event jejak-sahabat
```

Perintah membuat akun Auth email/password yang sudah dikonfirmasi tanpa OTP, kemudian memberi role admin pada acara. Password acak akun baru disimpan pada `.local/admin-users.json` (tidak masuk Git). Jika email sudah ada, password tidak diubah; hanya akses acara yang diberikan. Perintah ini menolak URL Supabase nonlokal. Akun bawaan `panitia@mabit.test` dan passwordnya tersedia pada `.local/demo-accounts.json`.

Koneksi database lokal dari IntelliJ/DBeaver memakai host `127.0.0.1`, port `55422`, database `postgres`, username `postgres`, dan password lokal `postgres`. API Supabase lokal memakai port `55421`. Untuk SQL lewat Docker, jalankan `docker exec -it supabase_db_jejak-sahabat psql -U postgres -d postgres`.

Untuk project yang sudah memakai tahap registrasi, terapkan migration baru `202611140002_staff_dashboard.sql` melalui `supabase db push` ke project hosted yang sudah di-link. Untuk lokal, gunakan `supabase migration up` ketika stack aktif. Jangan reset database yang menyimpan data yang ingin dipertahankan. Frontend baru memerlukan kedua migration, termasuk RPC `get_my_team`.

1. Buat akun email/password panitia di **Supabase Dashboard → Authentication → Users → Add user** (konfirmasi email melalui proses yang tersedia). Tidak ada pendaftaran panitia mandiri atau password bawaan dalam repository.
2. Beri akses untuk satu acara dari SQL Editor dengan akun pengelola database. Ganti email dan slug berikut; query tidak menghasilkan password/token:

```sql
insert into public.event_staff(event_id, auth_user_id, role)
select e.id, u.id, 'admin'
from public.events e cross join auth.users u
where e.slug = 'jejak-sahabat'
  and u.email = 'EMAIL_PANITIA_ANDA'
  and coalesce(u.is_anonymous, false) = false
on conflict(event_id, auth_user_id, role) do update set active = true;
```

Pastikan satu baris dibuat/diaktifkan. Akses tidak diberikan hanya karena email berhasil login. Semua RPC memeriksa `event_staff` dan event tujuan; klien tidak dapat mengangkat perannya sendiri. Login tersimpan pada storage key berbeda dari peserta, sehingga akun anonim peserta di browser yang sama tidak ditimpa.

3. Buka `/staff` untuk slug default atau `/e/jejak-sahabat/staff`. Masuk dengan akun panitia tersebut. Untuk mengakhiri akses, klik Keluar; untuk mencabut izin acara, set `event_staff.active=false` dari SQL Editor. Permintaan berikutnya akan ditolak dan daftar yang lama disembunyikan.
4. Menu **Kelompok sahabat** → **Siapkan 6 kelompok awal** membuat enam kelompok berkapasitas delapan. Untuk 100 peserta diperlukan kapasitas tambahan, misalnya tambahkan kelompok sahabat berlabel `2`. Kapasitas tiap kelompok 5–20, maksimum 20 kelompok per acara; nilai bawaan delapan mengikuti rancangan acara.
5. **Bagi otomatis** mengacak urutan peserta aktif yang belum berkelompok, lalu mengisi kelompok dengan anggota paling sedikit yang masih memiliki tempat. Tidak menilai karakter/iman dan tidak memakai asal/pekerjaan sebagai stereotip pembagian. Anggota yang sudah ditempatkan tidak diubah. Jika total tempat kurang, seluruh pembagian dibatalkan dengan pesan yang jelas.
6. Dari **Daftar peserta → Detail**, pilih kelompok, isi alasan, lalu simpan. Memilih belum berkelompok melepas penempatan aktif, tetapi sejarah tetap disimpan. Semua perubahan memiliki audit dan menggunakan `roster_version`; perubahan dari perangkat lain memerlukan penutupan dialog, muat ulang, dan peninjauan ulang sebelum mencoba lagi.
7. Menu **Check-in QR** → aktifkan kamera atau ketik Kode peserta `ABCD-EFGH`. Kode pemulihan panjang dan token QR lama juga diterima. Cocokkan nama, lalu klik **Konfirmasi peserta hadir**. Hanya kode dari acara tersebut yang masih berlaku diterima; UUID/nama/nomor HP bukan pengganti kode. Check-in tidak memindahkan akses akun ke perangkat panitia. Kode tidak dicatat dalam audit/log/URL.

Kamera memerlukan HTTPS atau localhost serta izin browser. Akses dari HP ke IP LAN HTTP biasanya tidak mengizinkan kamera; gunakan hosting HTTPS atau input kode manual. Kamera dimatikan ketika pemindai ditutup, tab menu berganti, atau satu tiket berhasil dibaca. Kamera fisik lintas browser tetap perlu diuji sebelum acara. Rate limit check-in: 1.000 permintaan/jam per akun panitia, termasuk preview dan konfirmasi.

Dashboard dirancang untuk skala acara 30–100 peserta: satu snapshot terotorisasi berisi roster acara, dengan pencarian/filter/paginasi pada browser. Untuk skala ribuan peserta, pindahkan pencarian/paginasi ke server sebelum memperbesar kapasitas. Tidak ada export CSV atau penyimpanan roster offline pada tahap ini. Perubahan kelompok dan check-in hanya dapat dilakukan ketika status acara `live`; daftar tetap dapat dibaca panitia setelah acara selesai.

## Menjalankan lima misi & Lentera Kebersamaan

Terapkan migration `202611140003_missions.sql` melalui `supabase migration up` pada lokal aktif atau `supabase db push` pada project hosted yang sudah di-link. Migration ini menambah RPC game; tidak ada Edge Function baru atau reset data yang diperlukan. Jangan mengubah migration lama yang sudah diterapkan.

### Persiapan panitia

1. Selesaikan pembagian kelompok; pastikan setiap kelompok yang akan bermain sudah memiliki anggota aktif. Kelompok kosong tidak masuk perjalanan atau perhitungan target.
2. Masuk dashboard → **Misi & Lentera** → **Siapkan lima misi utama**. Konten instruksi dan rubrik dibuat per acara, tanpa menambah poin atau membuka sesi.
3. Pada **Operator & petugas kelompok**, tunjuk satu operator per kelompok. Pilihan hanya anggota yang telah check-in dan memiliki binding akun. Peserta tanpa HP tetap ikut lewat perangkat operator. Nomor HP dan biodata privat tidak ditampilkan di layar kelompok.
4. Opsional: siapkan akun permanen fasilitator/penjaga pos melalui pengaturan Auth, lalu beri role acara melalui SQL Editor seperti contoh berikut. Ganti email/slug. Setelah itu pilih petugas pada pengaturan kelompok, lalu simpan dengan alasan.

```sql
insert into public.event_staff(event_id, auth_user_id, role)
select e.id, u.id, 'facilitator'
from public.events e cross join auth.users u
where e.slug = 'jejak-sahabat'
  and u.email = 'EMAIL_FASILITATOR_ANDA'
  and coalesce(u.is_anonymous, false) = false
on conflict(event_id, auth_user_id, role) do update set active = true;
```

5. Fasilitator membuka `/e/jejak-sahabat/reviews`, login panitia, dan hanya melihat misi kelompok yang ditugaskan. Admin dapat menilai seluruh kelompok. Role `station_guard` pada tahap ini juga ditugaskan per **kelompok**, belum melalui tabel pos/rotasi.
6. Tambahkan tugas nyata pada **Tugas Misi 5 — Kepedulian**. Sediakan setidaknya satu tugas setara untuk setiap kelompok. Tugas tidak dibuat otomatis agar panitia memastikan memang dibutuhkan dan aman.
7. Klik **Mulai permainan & kunci target**. Server membuat lima penugasan untuk setiap kelompok aktif dan mengunci target `ceil(70% × 190 × jumlah kelompok)`. Contoh enam kelompok: 798 Lentera. Setelah ini kelompok baru atau perubahan nama/kapasitas kelompok dikunci. Peserta masih dapat ditempatkan pada kelompok yang sudah masuk perjalanan; pemindahan operator akan mencabut perannya dan perlu penunjukan ulang.

### Sesi, jawaban, dan validasi

1. Pilih penugasan dari daftar → isi durasi, lokasi/meja, dan alasan → **Buka misi sekarang**. Misi tidak terbuka otomatis. Satu kelompok tidak boleh memiliki dua sesi aktif sekaligus. Pembukaan kelompok dilakukan sesuai urutan pos yang diatur panitia secara manual. Kiriman yang menunggu penilaian tidak menghalangi pembukaan sesi berikutnya.
2. Peserta membuka `/e/jejak-sahabat/game` melalui tombol pada tiket setelah check-in. Semua anggota dapat membaca; hanya operator dapat memulai, mengklaim tugas, dan mengirim jawaban. Tidak ada akun kelompok bersama atau pengiriman atas nama operator melalui nomor HP.
3. Operator menekan **Mulai misi**, mengerjakan bersama di lokasi, lalu mengirim. Misi 1 meminta tiga kesamaan berbeda serta anggota yang berpartisipasi; Misi 2 jawaban puzzle dan pelajaran mendengarkan; Misi 3 tindakan/alasan/cara mengajak; Misi 4 strategi/pembagian peran; Misi 5 harus mengklaim satu tugas sebelum mengirim laporan.
4. Tugas Misi 5 diklaim atomik; jika didahului kelompok lain, muat ulang dan pilih tugas berbeda. Klaim tetap melekat pada penugasan ketika sesi ditutup/dibuka ulang; pelepasan tugas lewat UI belum tersedia.
5. Panitia memilih **Hanya perlu validasi**, membuka kiriman terbaru, memeriksa proses/hasil fisik, lalu menyetujui atau meminta revisi dengan catatan. Jawaban dan review terdahulu tetap tersimpan. Revision tidak menghasilkan atau mengurangi poin.
6. Untuk menyetujui, konfirmasi pengamatan aktivitas. Misi 1/2/5 memberi nilai penuh tetap 30/50/30. Misi 3 memakai tindakan 0–15, empati 0–15, inklusi 0–10; Misi 4 fungsi 0–20, peran 0–10, strategi 0–10. Total dihitung server; tidak ada bonus kecepatan. Nilai nol tetap dapat berarti penyelesaian telah divalidasi dengan hasil rubrik nol.
7. Misi 2 dibatasi tiga kiriman. Jika ketiganya perlu perbaikan, petugas mendampingi penyelesaian, memilih persetujuan dengan tanda pendampingan dan catatan wajib. Tidak ada kiriman keempat atau pengurangan nilai otomatis. Petugas memegang kartu dan kunci puzzle secara fisik; aplikasi tidak mengirim kunci ke peserta dan tidak mengklaim memeriksa jawaban otomatis.
8. Kiriman yang diterima sebelum deadline dapat dinilai sesudah sesi tutup. Kiriman terlambat ditolak berdasarkan waktu server, bukan waktu perangkat. Admin dapat **Buka ulang / perpanjang** dengan alasan; **Tutup sesi** tidak menghapus jawaban yang sudah diterima.
9. Admin dapat mengoreksi nilai penyelesaian dengan alasan. Ledger menambah transaksi **selisih** (misalnya 40 → 30 menghasilkan −10), tanpa menghapus transaksi validasi lama. Riwayat menampilkan 200 transaksi terbaru; total menghitung semua transaksi. Tidak ada peringkat individual atau skor ibadah.

Untuk contoh puzzle fisik sederhana, sediakan enam benda/kartu: buku, botol, bola, tas, sepatu, topi. Bagikan petunjuk terpisah: buku tepat sebelum botol; botol tepat sebelum bola; bola tepat sebelum tas; tas tepat sebelum sepatu; sepatu tepat sebelum topi. Kunci panitia: buku → botol → bola → tas → sepatu → topi. Sesuaikan jumlah kartu/peran dengan anggota agar semua mendapat kesempatan, lalu uji bersama pembina/fasilitator sebelum acara. Ganti variasi puzzle bila diperlukan tanpa memasukkan kunci ke frontend.

### Mode hening dan ketahanan data

- Aktifkan **Mode hening** dengan alasan sebelum ibadah atau istirahat. Input misi peserta diblokir server, skor disembunyikan di UI peserta, dan waktu tersisa sesi aktif dibekukan. Melanjutkan menambah durasi jeda ke deadline satu kali; sesi terkunci tidak ikut digeser. Review kiriman terdahulu boleh dilakukan saat hening.
- Draf jawaban hanya ada di memori halaman. Polling dan perubahan ke mode hening tidak menghapus draf yang sedang terbuka; reload, keluar halaman, atau pindah misi dapat menghapus draf. Tidak ada antrean offline atau janji pengiriman otomatis pada tahap ini.
- Semua mutasi membawa UUID request dan versi snapshot. Retry dengan payload sama memakai hasil pertama; payload berbeda dengan request sama ditolak. Dua validasi dengan versi lama tidak menambah poin kedua. Server mengunci acara/penugasan, menyimpan completion unik, ledger, audit, dan hasil request dalam satu transaksi.
- Polling tidak mengubah snapshot formulir validasi yang sedang ditinjau. Jika panitia lain mengubahnya, tindakan ditolak sebagai konflik; gunakan Muat ulang dan tinjau kembali. Form pengaturan panitia mempertahankan isinya sampai tindakan berhasil atau panitia memilih Muat ulang.
- Tabel jawaban, reviewer, operator, completion, dan ledger tidak dapat dibaca/ditulis langsung oleh client. RPC memeriksa event, binding aktif, keanggotaan, operator, atau penugasan reviewer setiap kali, termasuk sebelum replay permintaan.
- Target tercapai hanya menandai progres bersama di layar. Pembukaan Kapsul Fajar dilakukan eksplisit pada kontrol penutup di bawah panel misi, bukan otomatis.

Pengujian tambahan mencakup perjalanan lengkap lima misi sampai 190 Lentera, submit/approval berulang, revisi, rubrik invalid, klaim tugas bersamaan secara urutan, pembatasan tiga percobaan, pendampingan, deadline, pause/resume, koreksi selisih, isolasi peran, retry frontend, dan form penilaian. PGlite menjalankan transaksi PostgreSQL, tetapi belum membuktikan perilaku konkurensi **multikoneksi** pada Supabase penuh; uji lapangan dan Auth/PostgREST hosted tetap diperlukan sebelum acara.

## Proyektor, puzzle penutup, dan Kapsul Fajar

Terapkan migration baru `202611140004_finale_capsule.sql` melalui `supabase migration up` pada lokal aktif atau `supabase db push` ke project hosted yang telah di-link. Tidak perlu reset database atau deploy Edge Function baru. Migration lama tetap dipertahankan.

### Layar proyektor

1. Buat akun email/password permanen khusus layar di Supabase Auth, lalu beri role `display` untuk acara. Jangan gunakan akun peserta pada perangkat proyektor.

```sql
insert into public.event_staff(event_id, auth_user_id, role)
select e.id, u.id, 'display'
from public.events e cross join auth.users u
where e.slug = 'jejak-sahabat'
  and u.email = 'EMAIL_AKUN_LAYAR_ANDA'
  and coalesce(u.is_anonymous, false) = false
on conflict(event_id, auth_user_id, role) do update set active = true;
```

2. Buka `/e/jejak-sahabat/display` atau `/display` untuk slug default. Tautan juga tersedia di bagian penutup pada dashboard **Misi & Lentera**. Akun admin acara juga bisa login, tetapi akun layar khusus lebih tepat untuk operasional.
3. Login layar memakai storage key terpisah dari panitia dan peserta. Role display hanya dapat membaca snapshot proyektor yang aman; tidak mendapat hak roster, jawaban, biodata, token, penilaian, atau perubahan finale.
4. Gunakan tombol **Layar penuh**. Proyektor menampilkan total Lentera, target, nama kelompok, lima penanda misi, serta kontribusi kelompok dalam urutan nama, tanpa peringkat individu. Tampilan beralih mengikuti puzzle/penutup dan diperbarui melalui polling setiap 5 detik. Belum memakai kanal WebSocket/Realtime.
5. Saat mode hening, RPC mengembalikan angka null dan daftar kelompok/fragmen kosong. Layar hanya berisi arahan tenang. Jika koneksi atau izin gagal, snapshot lama disembunyikan dan layar menampilkan pesan jeda; jangan menganggap papan tersebut sedang tersinkron.

### Puzzle Semua Potongan Berarti

1. Di bagian **Fajar Ukhuwah & Kapsul Fajar** pada panel misi, siapkan pesan penutup panitia, lalu simpan. Pesan tetap privat sampai kapsul dibuka. Galeri/refleksi tidak menjadi syarat.
2. Setelah ekspedisi, nonaktifkan mode hening bila masih aktif, lalu klik **Mulai puzzle Semua Potongan Berarti**. Server membagi pesan menjadi satu fragmen per kelompok yang masuk permainan dan mengacak papan. Pesan lebih panjang dari contoh ringkas flow agar hingga 20 kelompok tetap memperoleh bagian yang bermakna; tidak ada bonus poin dari puzzle ini.
3. Kelompok yang menyelesaikan lima misi dapat menekan **Ambil fragmen kelompok** pada halaman misi peserta. Semua anggota kelompok yang sudah check-in dapat mengambilnya; klaim berulang tidak membuat potongan baru. Peserta hanya melihat fragmen kelompoknya dan tidak mendapat kunci urutan.
4. Admin juga dapat menerbitkan fragmen. Jika kelompok belum menyelesaikan perjalanan atau berhalangan, isi alasan fragmen cadangan minimal 10 karakter. Fasilitator membawa potongan tersebut sehingga penutup tidak terhambat satu kelompok. Alasan cadangan tidak disiarkan pada proyektor.
5. Dua perwakilan kelompok mendiskusikan susunan bersama. Admin memakai tombol naik/turun, lalu **Tampilkan susunan ini**. Proyektor menampilkan susunan yang sudah diterima server; teks fragmen yang belum diterbitkan masih disembunyikan.
6. Setelah susunan disepakati dan semua fragmen diterbitkan, klik **Konfirmasi puzzle tersusun**. Server memeriksa bahwa seluruh fragmen berasal dari acara tersebut, tidak duplikat, dan sesuai urutan pesan. Admin dapat membuka bagian **Lihat kunci panitia** untuk mendampingi diskusi. Puzzle selesai tidak menambah skor atau otomatis membuka kapsul.
7. Status menjadi **Siap dibuka** hanya jika puzzle selesai dan total ledger saat itu mencapai target. Koreksi skor yang menurunkan total sebelum publikasi dapat mengembalikannya ke tahap belum siap. Gunakan **Muat ulang penutup** untuk meninjau kondisi terbaru sebelum tindakan.

### Membuka kenangan saat penutupan

1. Admin menekan **Buka Kapsul Fajar untuk peserta** pada sesi penutup pagi. Isi pesan disimpan terlebih dahulu; perubahan pesan setelah publikasi ditolak. Tidak ada auto-unlock berdasarkan jam, jumlah peserta, atau target saja.
2. Server mengunci acara yang sama dengan transaksi game, menghitung ulang ledger, dan memeriksa kecocokan ledger dengan completion. Ketidaksesuaian data memblokir pembukaan, termasuk pembukaan khusus. Jika puzzle/target belum terpenuhi karena perubahan acara, centang pembukaan khusus dan isi alasan minimal 10 karakter. Alasan tercatat di audit serta kontrol admin, tanpa ditampilkan ke peserta/proyektor.
3. Saat dibuka, kartu/badge diterbitkan satu kali untuk peserta yang sudah check-in, termasuk yang kemudian berstatus tidak aktif karena pulang/istirahat tetapi memiliki catatan `checked_in_at`. Kartu menyimpan nama panggilan, nama kelompok, judul acara, dan jumlah misi kelompok yang selesai saat penerbitan. Badge **Sahabat Seperjalanan** merupakan apresiasi keikutsertaan, bukan ukuran kualitas ibadah atau peringkat.
4. Peserta membuka `/e/jejak-sahabat/capsule` melalui tiket, halaman misi, atau QR URL di proyektor. QR hanya berisi URL umum; tetap perlu sesi pribadi yang terikat ke peserta check-in. Pemilik baru setelah pemulihan akun dapat mengakses kartu yang sama; perangkat dengan binding lama ditolak. Peserta yang check-in setelah publikasi dapat menekan **Terbitkan kartu saya**.
5. Kartu dapat diunduh sebagai PNG berukuran 2000×1320, dibuat lokal dari SVG yang berisi teks ter-escape dan tanpa aset eksternal. Preview serta pesan tersedia sebelum survei apa pun. Pengubahan kelompok/nama setelah kartu terbit tidak menulis ulang kenangan yang sudah diterbitkan.
6. Survei tiga pertanyaan bersifat opsional: mendapat teman baru, bagian yang dinikmati, dan masukan perbaikan. Jawaban hanya milik pengirim, tidak disiarkan di proyektor atau peserta lain, dan dapat diperbarui selama masa akses. Rekap survei panitia belum memiliki UI pada tahap ini.
7. Masa akses kapsul sampai 30 hari setelah `ends_at` acara; jika tanggal belum diisi, memakai waktu pembukaan +30 hari. Event dengan masa akses yang sudah lewat tidak dapat dibuka. Kedaluwarsa memblokir akses, bukan otomatis menghapus data; kebijakan penghapusan/backup tetap perlu dijalankan panitia. Kartu yang sudah diunduh disimpan sendiri oleh peserta.

Setelah publikasi, penutup tetap berstatus dibuka walaupun ada koreksi skor lanjutan. Progres Lentera pada proyektor tetap mengikuti ledger terkini, sedangkan kartu keikutsertaan dipertahankan. Mode hening selalu didahulukan pada proyektor, termasuk ketika kapsul sudah dibuka; akses pribadi ke kartu tetap tersedia.

Pengujian mencakup snapshot aman akun display, larangan mutasi/akses lintas acara, urutan fragmen asing/duplikat, fallback, target dinamis, rekonsiliasi skor, pembukaan eksplisit dan override, kartu satu kali, peserta susulan, binding yang dicabut, survei privat, masa akses, rendering mode hening, serta SVG ter-escape. Pengujian SQL memakai PGlite; Supabase hosted, layar penuh pada perangkat nyata, dan hasil unduhan PNG pada browser nyata tetap perlu diuji sebelum acara.


Fitur tambahan: tab misi berurutan per kelompok, kontrol mulai/akhiri sesi, dashboard tambah panitia tanpa OTP, Tantangan Kenalan, dan Buku Kenangan privat dengan foto serta cetak ke PDF. Migrasi terbaru `010` sampai `013`; deploy juga Edge Function `staff-admin`. Lihat [panduan kenalan dan buku](docs/BUKU-KENANGAN.md).

Identitas acara: Mabit Pemuda MTA Cabang Depok, DIY. Foto Misi 1 dipakai untuk profil, buku, dan frame Story PNG 1080 x 1920; kamera selfie/galeri tersedia pada perangkat yang mendukung. Migrasi terbaru `014`-`016` mencakup foto kelompok, potret kenalan, dan [100 trivia berujukan dalam lima tema](docs/BANK-TRIVIA.md).


Bank trivia kini berisi 100 soal awal; aplikasi tidak membatasi jumlah soal tiap tema. Migrasi `017` memperluas bank tanpa menghapus progres. Tab **Kuis wajib** (migrasi `018` dan `019`) menyiapkan challenge pemahaman setelah kajian: pilih soal sesuai materi atau ambil acak dari tema, buka setelah sesi, lalu pantau penyelesaian dan nilai peserta. [Panduan kuis wajib](docs/KUIS-WAJIB.md).


Web Push tersedia untuk misi dimulai, kuis wajib dibuka, dan masuk 10 besar. Ranking diperiksa ulang saat pengiriman dan penerimaan; pesan tersembunyi dibatalkan. [Setup push HTTPS/HP](docs/PUSH-NOTIFIKASI.md). Trivia dan kuis wajib membuka soal pertama otomatis; soal berikutnya menunggu tombol Lanjut, tanpa penomoran soal.


Panel Acara & jadwal mendukung beberapa acara, waktu WIB, link pendaftaran per acara, dan penutupan otomatis melalui event-clock. Migrasi terbaru `022`?`024` juga memperbaiki Akhiri sesi agar membuka urutan berikutnya tanpa poin otomatis serta menambah panduan misi mandiri dan kartu digital. [Panduan aplikasi](docs/PANDUAN-APLIKASI.md).

## UI automation

Playwright setup, smoke coverage, local end-to-end workflow, and scenario register: [UI automation](docs/UI-AUTOMATION.md).

Watch the full event in [three independent browser windows](docs/UI-AUTOMATION-JOURNEY.md), with adjustable action speed and stage pauses.
