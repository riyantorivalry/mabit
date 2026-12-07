# Panduan Aplikasi Jejak Sahabat

Panduan peserta, panitia, fasilitator, dan operator proyektor untuk kegiatan mabit pemuda.

**Registrasi peserta tidak memakai verifikasi OTP.** Nomor HP hanya menjadi kontak panitia. Format nomor tetap diperiksa agar data kontak dapat digunakan, tetapi aplikasi tidak mengirim SMS atau memverifikasi kepemilikan nomor.

## 1. Mulai mencoba aplikasi

Alamat lokal pada setup saat panduan ini dibuat adalah **http://127.0.0.1:5173**. Jika port berubah, gunakan alamat yang dicetak terminal atau lihat `.local/running.json`.

| Halaman | Tautan lokal |
|---|---|
| Pendaftaran dan tiket | [Buka pendaftaran](http://127.0.0.1:5173/e/jejak-sahabat) |
| Dashboard panitia | [Buka ruang panitia](http://127.0.0.1:5173/e/jejak-sahabat/staff) |
| Misi kelompok | [Buka misi](http://127.0.0.1:5173/e/jejak-sahabat/game) |
| Validasi fasilitator | [Buka validasi](http://127.0.0.1:5173/e/jejak-sahabat/reviews) |
| Proyektor | [Buka layar proyektor](http://127.0.0.1:5173/e/jejak-sahabat/display) |
| Kapsul Fajar | [Buka kenangan](http://127.0.0.1:5173/e/jejak-sahabat/capsule) |

`jejak-sahabat` adalah kode acara. Ganti bagian tersebut jika memakai acara lain.

Untuk menyalakan ulang layanan dari folder proyek:

```powershell
cd D:\Project\mabit
npm.cmd run local:start
```

Docker Desktop harus berjalan menggunakan Linux engine. Tunggu sampai terminal menampilkan **Aplikasi siap**. Perintah ini tidak mereset database atau menghapus progres yang sudah ada. Port dipilih dari 5173 atau 5174 yang tersedia.

Jika menjalankan perintah tersebut sendiri, biarkan terminal tetap terbuka selama mencoba aplikasi. Menekan Ctrl+C menghentikan proses aplikasi, tetapi tidak mereset data Supabase.

### Mulai lagi dengan data kosong

Kalau ingin mengulang simulasi dari awal, nyalakan Docker Desktop dan hentikan aplikasi yang sedang berjalan dengan **Ctrl+C** di terminal sebelumnya, lalu jalankan:

```powershell
cd D:\Project\mabit
npm.cmd run local:fresh
```

**Perintah ini menghapus semua data Supabase lokal pada proyek ini:** seluruh acara, peserta, kelompok, foto, jawaban, skor, kenalan, kenangan, dan akun. Data tidak bisa dikembalikan lewat aplikasi. Database Supabase hosted tidak menjadi target perintah ini.

Setelah reset, script menjalankan semua migrasi dan seed, membuat ulang acara `jejak-sahabat` dengan jadwal 24 jam dari waktu setup, membuat akun uji, lalu menyalakan aplikasi, Edge Functions, pengatur akhir acara, dan pengirim notifikasi. Tunggu tulisan **Aplikasi siap**. Password akun uji sebelumnya dipakai kembali jika berkas `.local/demo-accounts.json` masih tersedia; ID akun dibuat ulang. Akun panitia tambahan perlu dibuat ulang.

Gunakan jendela privat baru atau hapus data situs di browser sebelum mendaftar lagi, karena tiket dan sesi login lama sudah tidak berlaku. Berkas konfigurasi lokal dan kunci push tetap disimpan. Jika script mendeteksi proses aplikasi sebelumnya masih berjalan, reset dibatalkan sebelum ada data yang dihapus. Untuk penggunaan biasa tanpa menghapus data, gunakan `npm.cmd run local:start`.

Akun uji panitia, proyektor, dan fasilitator beserta password tersedia di berkas lokal **`.local/demo-accounts.json`**. Berkas tersebut bersifat privat, tidak dimasukkan ke Git, dan tidak boleh dibagikan bersama panduan ini. Peserta tidak memerlukan akun email/password.

Alamat `127.0.0.1` hanya bisa dibuka pada komputer yang menjalankan aplikasi. Akses melalui HP lain membutuhkan pengaturan jaringan/hosting tambahan; mengganti alamat di browser HP menjadi `127.0.0.1` tidak akan mengarah ke komputer ini.

## 2. Siapa melakukan apa?

Ketika waktu akhir acara tercapai, pendaftaran, check-in, kuis, unggah foto peserta, dan Tantangan Kenalan ditutup otomatis. Halaman peserta menampilkan **Acara sudah usai**, termasuk jika halaman sudah terbuka sejak sebelum acara berakhir. Peserta yang sudah mengaktifkan notifikasi HP mendapat pemberitahuan penutupan melalui layanan push. Buku Kenangan dan Kapsul Fajar yang sudah dibuka panitia tetap bisa dibaca dan diunduh. Pastikan pengatur akhir acara dan worker push tetap berjalan; pemeriksaan server tetap menolak aktivitas lewat batas waktu meskipun worker sedang terhenti.

| Peran | Yang dapat dilakukan |
|---|---|
| Peserta | Mendaftar, menyimpan tiket, membaca misi kelompok, mengambil fragmen yang memenuhi syarat, membuka kartu kenangan, dan memberi masukan |
| Operator kelompok | Seluruh akses peserta, ditambah memulai misi, mengklaim tugas, serta mengirim jawaban kelompok |
| Admin panitia | Melihat peserta, check-in, membagi kelompok, menunjuk operator/petugas, mengatur sesi, menilai, mengoreksi skor, dan mengelola penutup |
| Fasilitator / penjaga pos | Menilai misi kelompok yang ditugaskan; belum mengelola seluruh daftar peserta |
| Akun layar | Membaca progres agregat pada proyektor, tanpa akses biodata atau perubahan permainan |

Operator adalah seorang anggota yang ditunjuk, bukan akun bersama. Satu HP dapat dipakai untuk pengiriman jawaban kelompok melalui sesi operator tersebut. Peserta lain tetap dapat berpartisipasi tanpa memegang HP.

## 3. Percobaan singkat dari awal sampai akhir

Untuk mencoba sendiri, cukup gunakan **satu peserta dan satu kelompok yang memiliki anggota**. Kelompok kosong tidak masuk perhitungan target saat permainan dimulai.

1. Nyalakan aplikasi dan buka halaman pendaftaran.
2. Daftarkan satu peserta dengan data uji, lalu unduh tiket serta kode pemulihannya.
3. Buka tab panitia dan login memakai akun uji admin.
4. Pada **Check-in QR**, masukkan kode tiket dari berkas unduhan, periksa nama, lalu konfirmasi kehadiran.
5. Pada **Kelompok sahabat**, siapkan enam kelompok awal. Dari detail peserta, tempatkan peserta tersebut ke salah satu kelompok. Lima kelompok lainnya boleh tetap kosong untuk simulasi ini.
6. Buka **Misi & Lentera**, siapkan lima misi, tunjuk peserta sebagai operator, dan tambahkan satu tugas kepedulian.
7. Mulai permainan. Dengan satu kelompok aktif, target bersama adalah **133 Lentera**, dari maksimum 190.
8. Buka Misi 1 untuk kelompok tersebut. Di tab peserta, buka misi, tekan mulai, isi jawaban, dan kirim.
9. Di tab panitia, periksa kiriman dan validasi. Pada percobaan, gunakan catatan yang menjelaskan bahwa aktivitas merupakan simulasi.
10. Ulangi untuk Misi 2–5. Gunakan nilai rubrik yang memenuhi target untuk mencoba jalur penutup normal.
11. Mulai puzzle penutup. Peserta mengambil fragmen; panitia menyusun dan mengonfirmasi puzzle.
12. Simpan pesan penutup, kemudian buka Kapsul Fajar secara eksplisit.
13. Di tab peserta, buka Kapsul Fajar dan unduh kartu kenangan. Survei boleh dilewati.

Sesi peserta, panitia, dan proyektor dipisahkan, sehingga dapat dicoba pada tab berbeda dalam browser yang sama. Untuk mendaftarkan **peserta kedua pada acara yang sama**, gunakan profil browser lain atau sesi privat yang terpisah. Satu sesi peserta tidak digunakan untuk mengambil identitas beberapa orang.

## 4. Panduan peserta

### 4.1 Mendaftar

Kamu boleh mengikuti lebih dari satu acara dengan nomor HP dan perangkat yang sama. Buka link pendaftaran masing-masing acara; tiket, check-in, kelompok, serta skor terpisah per acara. Satu orang hanya mendaftar sekali pada acara yang sama. Jika pendaftaran sebelumnya sudah tersimpan di sesi ini, aplikasi akan membuka tiket yang sudah ada. Jika pindah browser, gunakan kode peserta untuk memulihkan tiket acara tersebut.

Isi data berikut:

- Nama lengkap dan nama panggilan.
- Nomor HP.
- Asal kota atau daerah, tanpa alamat rumah lengkap.
- Jika sedang kuliah: jurusan dan nama kampus.
- Jika sedang bekerja: jenis pekerjaan.

Pilihan kuliah dan bekerja bersifat independen. Kamu boleh memilih keduanya, salah satu, atau tidak keduanya.

Baca pemberitahuan penggunaan data, lalu konfirmasi kebenaran isian. Izin publikasi foto terpisah dan opsional.

Tekan **Periksa data saya**, tinjau ringkasannya, lalu **Konfirmasi & daftar**. Jika ada kesalahan, gunakan **Perbaiki data** sebelum mengirim.

### 4.2 Menyimpan tiket

Setelah berhasil, aplikasi menampilkan QR tiket dan **Kode peserta** berisi delapan karakter, misalnya `ABCD-EFGH`. Tekan **Simpan tiket & kode peserta**.

- QR tiket digunakan untuk check-in.
- Kode peserta yang singkat dapat diketik untuk **check-in maupun membuka tiket pada perangkat lain**. Huruf besar/kecil dan pemisah seperti spasi/tanda hubung tidak menjadi masalah.
- Nomor HP bukan password dan bukan pengganti kode peserta.
- Simpan kode secara pribadi; berikan hanya kepada panitia yang melakukan check-in, bukan peserta lain.

Jika halaman tiket dibuka kembali dan QR tidak tampil, tersedia **Terbitkan ulang tiket pribadi**. Tindakan ini membatalkan tiket dan kode sebelumnya; simpan berkas terbaru. Pemegang kode lama yang panjang dapat memilih **Ganti ke kode peserta singkat** atau menerbitkan ulang tiket. Kode panjang yang belum diganti tetap diterima untuk pemulihan dan check-in.

### 4.3 Datang dan check-in

Tunjukkan QR atau kode tiket kepada panitia. Kehadiran baru tercatat setelah panitia menekan konfirmasi.

Setelah check-in, nama kelompok dapat dilihat di tiket. Jika belum dibagi, temui panitia. Buka **Buka misi kelompok** untuk mengikuti perjalanan.

### 4.4 Mengikuti misi

Semua anggota dapat membaca instruksi dan hasil kelompok. Hanya operator yang dapat mengirim jawaban.

Urutannya:

1. Tunggu panitia membuka sesi.
2. Pilih kartu misi, baca instruksi dan lokasi.
3. Operator menekan **Mulai misi**.
4. Kerjakan aktivitas bersama di lokasi.
5. Isi jawaban dan tekan **Kirim untuk divalidasi**.
6. Tunggu pemeriksaan petugas; pengiriman belum langsung menghasilkan poin.

| Status | Artinya |
|---|---|
| Terkunci | Panitia belum membuka penugasan |
| Siap dimulai | Sesi tersedia; operator dapat memulai |
| Sedang dikerjakan | Operator dapat mengisi jawaban atau mengklaim tugas |
| Menunggu validasi | Kiriman sudah diterima server dan menunggu petugas |
| Perlu revisi | Baca catatan petugas, mulai revisi, lalu kirim perbaikan sebelum batas waktu |
| Selesai | Aktivitas sudah divalidasi; nilai tercatat sesuai hasil penilaian |
| Waktu berakhir | Sesi berakhir; hubungi panitia jika membutuhkan penjadwalan ulang |

Jawaban dianggap diterima setelah ada konfirmasi server. Draf hanya berada di memori halaman: reload, keluar halaman, atau berpindah misi dapat menghapus isian yang belum terkirim. Belum tersedia pengiriman offline otomatis.

### 4.5 Memulihkan akses

Buka halaman acara, pilih **Buka tiket saya**, lalu masukkan kode peserta dari berkas tiket, misalnya `ABCD-EFGH`. Kode pemulihan panjang dari versi sebelumnya juga diterima.

Pemulihan mengganti kode pribadi dan mencabut akses perangkat lama. Simpan tiket serta kode yang baru. Jika kodenya hilang, hubungi panitia; tidak ada pemulihan mandiri hanya dengan nama atau nomor HP.

## 5. Panduan panitia: kedatangan dan kelompok

### 5.1 Login dan daftar peserta

Buka ruang panitia, lalu masukkan email dan password akun yang telah diberi akses untuk acara tersebut. Berhasil login belum tentu berarti memiliki izin acara; penugasan akun harus sesuai.

Dashboard menampilkan jumlah peserta terdaftar, peserta hadir, peserta belum berkelompok, dan kelompok sahabat.

Pada **Daftar peserta**, kamu dapat mencari nama, nomor HP, atau asal; menyaring kehadiran/kelompok; dan membuka detail biodata.

### 5.2 Check-in QR atau kode manual

1. Buka **Check-in QR**.
2. Pilih **Aktifkan kamera**, lalu arahkan ke QR tiket peserta; atau masukkan token tiket secara manual.
3. Cocokkan identitas yang muncul dengan peserta di lokasi.
4. Tekan **Konfirmasi peserta hadir**.
5. Pilih **Pindai peserta berikutnya** untuk melanjutkan.

Input manual menerima **kode peserta singkat**, kode pemulihan lama yang panjang, atau teks QR `JS-TICKET:…` / token tiket lama. Nama, nomor HP, dan UUID peserta tidak diterima sebagai pengganti kode. Menggunakan kode peserta untuk check-in hanya mencatat kehadiran, tidak memindahkan akses akun ke perangkat panitia.

Scan ulang tidak menggandakan kehadiran. Tiket yang diganti, kedaluwarsa, atau berasal dari acara lain tidak diterima.

Kamera membutuhkan izin browser serta HTTPS atau localhost. Pada simulasi lokal, gunakan kamera komputer atau input manual. Akses HP lewat alamat IP LAN dengan HTTP biasanya tidak mengizinkan kamera.

### 5.3 Menyiapkan kelompok

Pada **Kelompok sahabat**, pilih **Siapkan 6 kelompok awal**:

1. Abu Bakar Ash-Shiddiq.
2. Umar bin Khattab.
3. Utsman bin Affan.
4. Ali bin Abi Thalib.
5. Bilal bin Rabah.
6. Salman Al-Farisi.

Kapasitas awal delapan peserta per kelompok. Jika membutuhkan lebih banyak tempat, tambahkan kelompok sebelum permainan dimulai. Nama sahabat dapat digunakan kembali dengan label berbeda, misalnya `2`.

Pembagian bisa dilakukan dengan dua cara:

- **Manual:** buka detail peserta, pilih kelompok, isi alasan, lalu simpan penempatan. Memilih belum berkelompok melepas penempatan aktif tetapi mempertahankan riwayat.
- **Otomatis:** pilih **Bagi otomatis**, isi alasan, lalu konfirmasi. Sistem hanya membagi peserta aktif yang belum berkelompok, mengisi kelompok beranggota paling sedikit yang masih memiliki tempat. Penempatan yang sudah ada dipertahankan.

Jika kapasitas tidak cukup, pembagian otomatis dibatalkan seluruhnya. Tambahkan kapasitas melalui kelompok baru, lalu coba lagi.

Selesaikan penyiapan kelompok **sebelum** memulai permainan. Setelah permainan dimulai, daftar/nama/kapasitas kelompok dikunci. Penempatan anggota masih dapat disesuaikan pada kelompok yang sudah masuk perjalanan; operator yang dipindahkan perlu ditunjuk ulang.

## 6. Menyiapkan dan menjalankan misi

### 6.1 Persiapan permainan

1. Buka tab **Misi & Lentera**.
2. Tekan **Siapkan lima misi utama**.
3. Pada **Operator & petugas kelompok**, tunjuk operator yang sudah check-in dan memiliki sesi peserta.
4. Jika memakai fasilitator/penjaga pos, pilih akun yang telah diberi role acara dan simpan penugasannya dengan alasan.
5. Pada **Tugas Misi 5 — Kepedulian**, tambahkan tugas yang benar-benar dibutuhkan, aman, dan setara. Sediakan setidaknya satu tugas untuk setiap kelompok.
6. Tekan **Mulai permainan & kunci target** setelah pembagian kelompok siap.

Fasilitator membuka halaman **Validasi fasilitator** dan hanya melihat kelompok yang ditugaskan. Jika belum ada petugas, admin tetap dapat menilai.

### 6.2 Membuka sesi

Pilih penugasan kelompok, isi durasi, lokasi/meja, dan alasan, kemudian tekan **Buka misi sekarang**.

- Sesi tidak dibuka otomatis berdasarkan jam.
- Satu kelompok tidak boleh memiliki dua sesi aktif bersamaan.
- Atur pembukaan mengikuti rute pos secara manual.
- Setelah panitia mengakhiri sesi untuk seluruh acara, kiriman yang menunggu penilaian tidak menghalangi pembukaan sesi berikutnya. Kiriman lama masih bisa disetujui; revisi tidak diminta lagi setelah sesi diakhiri.
- Gunakan **Tutup sesi** untuk mengakhiri, atau **Buka ulang / perpanjang** dengan alasan untuk menyesuaikan waktu.

Batas waktu ditentukan server. Kiriman yang telah diterima sebelum batas waktu tetap dapat dinilai setelah sesi berakhir; kiriman terlambat ditolak sampai panitia memberi jadwal yang sesuai.

### 6.3 Lima misi dan penilaiannya

| Misi | Aktivitas dan jawaban | Penilaian |
|---|---|---|
| Kita Punya Kesamaan | Tiga kesamaan berbeda dan anggota yang berpartisipasi | 30 Lentera setelah proses diperiksa |
| Pesan Terpisah | Empat kartu digital rencana aksi pemuda, urutan kegiatan, alasan, dan pelajaran ukhuwah | 50 Lentera setelah proses diperiksa |
| Tujuh Poin Ilmu | Tujuh poin penting ceramah ustadz, bernomor 1–7 | Kelengkapan 0–15, kesesuaian materi 0–15, kejelasan rangkuman 0–10 |
| Jembatan Amanah | Dua kertas (alas rata + zigzag), pembagian peran, dan uji koin 10 detik | Fungsi 0–20, peran 0–10, strategi 0–10 |
| Kebaikan yang Menggerakkan | Klaim satu dari enam area kebersihan, kerjakan, lalu laporkan sebelum/sesudah | 30 Lentera setelah hasil diperiksa |

Misi 2 boleh direvisi lebih dari tiga kali selama sesi terbuka, tanpa pengurangan poin karena salah. Bantuan panitia tersedia jika diperlukan. Detail kartu, urutan kegiatan, enam area kebersihan, dan rubrik ada pada [Flow Game](FLOW-GAME.md).

Khusus Misi 5, tugas harus diklaim sebelum dikerjakan. Satu tugas tidak dapat diklaim dua kelompok. Jika didahului kelompok lain, muat ulang dan pilih tugas lain; jika habis, panitia menambah tugas setara.

### 6.4 Memvalidasi dan meminta revisi

1. Aktifkan filter **Hanya perlu validasi** bila diperlukan.
2. Buka kiriman terbaru kelompok.
3. Periksa proses/hasil fisik dan keterlibatan anggota.
4. Pilih persetujuan atau permintaan revisi.
5. Untuk persetujuan, isi rubrik yang tersedia dan konfirmasi pengamatan aktivitas.
6. Untuk revisi, tulis catatan yang jelas agar kelompok tahu bagian yang perlu diperbaiki.
7. Simpan penilaian dan tunggu konfirmasi server.

Revisi tidak menghasilkan maupun mengurangi poin. Riwayat jawaban dan catatan tetap tersimpan. Jangan memberi penilaian berdasarkan isi ibadah, iman, atau curahan hati peserta.

## 7. Lentera Kebersamaan dan mode hening

Maksimum satu kelompok adalah **190 Lentera**. Target bersama dikunci saat permainan dimulai:

```text
Target = pembulatan ke atas dari 70% × 190 × jumlah kelompok aktif
```

Contoh: satu kelompok memiliki target 133; enam kelompok memiliki target 798.

Poin baru tercatat setelah validasi. Pengiriman atau validasi yang diulang tidak menghasilkan poin ganda. Lentera bukan ukuran kualitas ibadah dan tidak dipakai untuk peringkat pribadi. Peringkat kuis pribadi memakai skor kuis yang terpisah.

Jika salah nilai, admin membuka misi yang sudah selesai lalu menggunakan **Koreksi skor** dengan alasan. Contoh perubahan 40 menjadi 30 dicatat sebagai transaksi −10; nilai lama tidak dihapus dari riwayat.

Sebelum ibadah, muhasabah, atau istirahat, isi alasan lalu pilih **Jeda permainan**. Pengiriman jawaban misi kelompok dan kuis pribadi diblokir, Lentera serta peringkat proyektor disembunyikan, dan sisa waktu misi aktif dibekukan. Petugas tetap dapat menilai jawaban misi yang sudah masuk. Waktu 10 detik soal kuis yang sudah dibuka tetap berjalan dan tidak diulang.

Saat siap melanjutkan, isi alasan dan pilih **Lanjutkan permainan**. Server menambahkan durasi jeda ke batas waktu sesi yang dijeda. Sesi terkunci tidak ikut bergeser otomatis.

## 8. Menggunakan proyektor

1. Buka halaman proyektor pada perangkat layar.
2. Login memakai akun layar yang ditugaskan untuk acara tersebut.
3. Tekan **Layar penuh** jika browser mendukung.
4. Biarkan halaman terbuka selama kegiatan.

Proyektor menampilkan progres Lentera, kelompok, penanda misi, susunan puzzle, pengumuman kapsul, dan 10 besar kuis pribadi. Untuk kuis, yang tampil hanya nama panggilan dan skor. Nama lengkap, nomor HP, biodata, serta jawaban misi tidak ditampilkan. Pilih **Kuis 10 besar** untuk fokus ke papan skor atau **Putar otomatis** agar bergantian dengan Lentera saat fase progres.

Data diperbarui setiap lima detik. Jika koneksi atau izin gagal, tampilan progres dijeda. Mode hening selalu didahulukan, termasuk ketika kapsul sudah dibuka.

Gunakan akun layar khusus agar perangkat proyektor tidak mendapat akses pengelolaan acara. Sesi layar terpisah dari sesi panitia dan peserta.

## 9. Puzzle penutup Fajar Ukhuwah

### 9.1 Memulai dan menerbitkan fragmen

1. Di bagian **Fajar Ukhuwah & Kapsul Fajar**, simpan pesan penutup panitia.
2. Setelah ekspedisi selesai, tekan **Mulai puzzle Semua Potongan Berarti**.
3. Setiap kelompok yang masuk perjalanan mendapat satu fragmen pesan; papan dimulai dalam urutan acak.
4. Kelompok yang menyelesaikan lima misi dapat menekan **Ambil fragmen kelompok** pada halaman misinya. Admin juga dapat menerbitkan fragmen tersebut.
5. Jika kelompok belum selesai atau berhalangan, admin mengisi alasan minimal 10 karakter lalu menerbitkan fragmen cadangan.

Contoh alasan: `Kelompok berhalangan; fasilitator membawa fragmen cadangan.` Alasan tersebut tidak ditampilkan pada proyektor.

### 9.2 Menyusun pesan bersama

1. Minta dua perwakilan setiap kelompok membawa fragmennya.
2. Diskusikan susunan pesan bersama.
3. Panitia memakai tombol naik/turun mengikuti hasil diskusi.
4. Tekan **Tampilkan susunan ini** agar papan proyektor ikut berubah.
5. Setelah semua fragmen diterbitkan dan susunan disepakati, tekan **Konfirmasi puzzle tersusun**.

Server memeriksa keutuhan dan urutan fragmen. Gunakan **Lihat kunci panitia** jika fasilitator perlu mendampingi. Puzzle tidak memberikan bonus poin.

Status **Siap dibuka** berarti puzzle selesai dan target Lentera saat itu terpenuhi. **Kapsul belum otomatis terbuka.** Jika panitia lain atau peserta mengubah data saat formulir masih terbuka, gunakan **Muat ulang penutup** dan tinjau kondisinya kembali.

## 10. Membuka Kapsul Fajar

### 10.1 Tindakan panitia

Pada sesi penutup pagi:

1. Tinjau dan simpan pesan panitia sebelum publikasi.
2. Pastikan puzzle selesai dan target Lentera tercapai.
3. Tekan **Buka Kapsul Fajar untuk peserta**, lalu konfirmasi.

Jika acara perlu dipersingkat atau kondisi berubah, gunakan pembukaan khusus dan tulis alasan minimal 10 karakter. Alasan disimpan dalam audit. Pembukaan khusus tidak melewati pemeriksaan kesesuaian ledger skor.

Pesan dan kartu yang sudah diterbitkan dipertahankan; pesan tidak dapat diedit setelah pembukaan. Koreksi skor sesudahnya tidak menutup kembali kapsul.

### 10.2 Pengalaman peserta

Peserta membuka Kapsul Fajar dari tiket, halaman misi, atau QR URL pada proyektor. Sesi pribadi tetap diperlukan; QR proyektor bukan akses bebas ke kartu orang lain.

Di dalamnya tersedia:

- Pesan penutup dari panitia.
- Kartu berisi nama panggilan, kelompok, dan jumlah misi kelompok saat kartu diterbitkan.
- Badge **Sahabat Seperjalanan** sebagai apresiasi keikutsertaan.
- Tombol **Unduh kartu kenangan** untuk menyimpan PNG.
- Survei opsional untuk evaluasi kegiatan.

Peserta yang sudah check-in lalu pulang/beristirahat tetap berhak atas kenangan apabila catatan kehadirannya tersimpan. Jika check-in setelah kapsul dibuka, gunakan **Terbitkan kartu saya**.

Survei tidak mengunci kartu atau badge. Masukan tidak ditampilkan pada proyektor maupun peserta lain. Saat ini belum ada galeri foto atau surat pribadi digital di dalam kapsul.

Masa akses kapsul adalah 30 hari setelah waktu selesai acara. Jika waktu selesai belum diisi, dipakai 30 hari sejak pembukaan. Simpan kartu ke perangkat pribadi sebelum masa akses berakhir.

## 11. Mengatasi kendala

| Kendala | Yang dilakukan |
|---|---|
| Pendaftaran tidak bisa dikirim | Periksa isian, persetujuan data, koneksi, dan apakah pendaftaran acara dibuka |
| Pernah mendaftar tetapi tiket hilang | Gunakan kode pemulihan; jika kode juga hilang, hubungi panitia |
| Nomor sudah dipakai pada acara yang sama | Gunakan akses peserta yang sudah ada atau minta bantuan panitia; jangan mengganti identitas orang lain |
| Kamera tidak bisa dibuka | Periksa izin dan HTTPS/localhost, atau gunakan kode tiket manual |
| Tiket tidak berlaku | Pastikan acara benar dan gunakan tiket terbaru setelah penerbitan ulang/pemulihan |
| Kelompok belum terlihat | Pastikan sudah check-in dan sudah ditempatkan oleh panitia |
| Tidak bisa mengirim jawaban | Pastikan akun merupakan operator aktif, misi sudah dimulai, waktunya tersedia, dan mode hening tidak aktif |
| Jawaban diminta revisi | Baca catatan, pilih mulai revisi, perbaiki, lalu kirim sebelum batas waktu |
| Puzzle perlu perbaikan | Diskusikan catatan panitia dan kirim revisi selama sesi terbuka; bantuan tersedia bila diperlukan, tanpa batas tiga percobaan |
| Tugas kepedulian sudah diambil | Muat ulang dan pilih tugas lain atau minta panitia menambah tugas |
| Data berubah di perangkat lain | Muat ulang, buka kembali tindakan, lalu periksa sebelum menyimpan |
| Kapsul belum terbuka meski target tercapai | Puzzle dan tindakan pembukaan admin masih diperlukan |
| Membuka kapsul ditolak karena skor tidak sesuai | Minta pengelola memeriksa ledger dan penyelesaian; jangan menghapus transaksi untuk memaksa pembukaan |
| Internet terputus | Jangan menganggap isian sudah tersimpan. Panitia menggunakan catatan cadangan dan melakukan konfirmasi ulang setelah koneksi pulih |
| Ingin mengulang simulasi dari awal | Gunakan acara uji baru; jangan mereset database yang menyimpan progres yang ingin dipertahankan |

## 12. Checklist panitia

### Sebelum acara

- [ ] Aplikasi dan backend dapat diakses.
- [ ] Akun panitia, fasilitator, dan proyektor sudah diberi akses acara.
- [ ] Kapasitas kelompok cukup untuk peserta.
- [ ] Materi dan kisah sahabat telah ditinjau pembina.
- [ ] Alat misi fisik dan tugas kepedulian siap.
- [ ] Kamera/input manual, internet, dan proyektor sudah dicoba.
- [ ] Daftar cadangan tersedia bila koneksi bermasalah.

### Saat acara

- [ ] Peserta sudah check-in dan mendapat kelompok.
- [ ] Operator dan petugas tiap kelompok sudah ditunjuk.
- [ ] Lima misi dan target sudah disiapkan.
- [ ] Sesi dibuka mengikuti susunan kegiatan.
- [ ] Penilaian mengikuti rubrik dan pengamatan aktivitas.
- [ ] Mode hening digunakan pada ibadah dan istirahat.

### Penutupan

- [ ] Fragmen seluruh kelompok tersedia, termasuk cadangan bila diperlukan.
- [ ] Susunan puzzle diperiksa.
- [ ] Target dan riwayat Lentera ditinjau.
- [ ] Pesan penutup diperiksa sebelum publikasi.
- [ ] Admin membuka Kapsul Fajar secara eksplisit.
- [ ] Peserta diingatkan menyimpan kartu; survei tetap opsional.
- [ ] Akun panitia/proyektor dikeluarkan dari perangkat bersama.

## 13. Referensi pengelola

### Kuis pribadi

Peserta bisa pilih **Main kuis pribadi** dari tiket setelah check-in ke panitia. Kuis pribadi, kuis wajib, unggah foto, dan Tantangan Kenalan baru terbuka setelah check-in. Sebelum itu, halaman tiket menampilkan tiket dan petunjuk kedatangan; membuka tautan aktivitas langsung juga tetap terkunci. Halaman mengecek status check-in secara berkala. Kalau masih terkunci setelah check-in, tekan **Sudah check-in? Cek lagi** atau muat ulang tiket.

Saat membuka tema pertama kali, soal langsung dimulai dengan waktu 10 detik. Pilih jawaban dan kirim sebelum waktu habis. Tekan **Lanjut** untuk membuka soal berikutnya; kamu bisa berhenti dulu sebelum menekannya. Benar mendapat 10 poin; salah atau kehabisan waktu 0. Refresh tidak mengulang waktu. Kuis berhenti selama sesi misi kelompok peserta masih aktif, dan selama mode hening. Setelah misinya disetujui panitia, seluruh anggota kelompok bisa langsung kuis meskipun kelompok lain belum selesai. Akhir sesi atau habisnya waktu juga membuka kuis tanpa memberi poin misi otomatis. Skor ini terpisah dari Lentera kelompok.

Admin bisa menambah soal dalam lima tema tetap lewat tab **Kuis pribadi**. Soal baru awalnya disembunyikan; isi rujukan dan cek tema/sumber sebelum menampilkannya. Soal yang sudah dibuka atau dijawab hanya bisa disembunyikan, agar hasil peserta tetap adil.

Urutan soal dan pilihan jawaban diacak buat tiap peserta. Urutan tetap sama saat refresh atau ganti perangkat lewat kode peserta. Soal yang sudah berjalan dan jawaban lama tetap memakai urutan sebelumnya. Saat membuat soal, hindari rujukan seperti “jawaban A” atau “semua jawaban di atas”.

Skor pribadi tetap tampil saat bermain. Kunci jawaban, penanda benar/salah tiap soal, dan pembahasan baru dibuka bersama setelah admin menekan **Tutup kuis & umumkan peringkat akhir**. Selesai satu tema atau waktu soal habis belum membuka pembahasan.

Proyektor menampilkan 10 nama panggilan dengan skor tertinggi. Menjelang penutup, tekan **Sembunyikan peringkat**; sistem juga menyembunyikannya saat puzzle penutup dimulai. Saat acara akhir, tekan **Tutup kuis & umumkan peringkat akhir**, lalu pilih **Kuis 10 besar** di proyektor. Kuis langsung ditutup dan hasil akhir dikunci. [Panduan kuis lengkap dan aturan skor](./KUIS-PRIBADI.md).

- [README: setup, akun, migrasi, dan pengoperasian lokal](../README.md).
- [Flow game lengkap](./FLOW-GAME.md).
- [Software Design Document](./SDD-TEKNIKAL.md).

Panduan ini menjelaskan fitur yang tersedia saat ini. Pengelolaan akun/role, pemulihan administratif, dan pembuatan acara baru oleh pengelola masih mengikuti petunjuk teknis di README.


## Misi berurutan dan jeda kuis

Buka tab Misi & Lentera, pilih tab sesi, lalu **Mulai sesi Misi N** untuk membuka waktu pengerjaan. Gunakan **Selesaikan misi & tambah Lentera** setelah mengecek jawaban kelompok. Anggotanya langsung bisa memakai sisa waktu untuk kuis atau kenalan. **Akhiri sesi Misi N** mengakhiri tahap seluruh acara tanpa nilai otomatis dan membuka tab berikutnya, termasuk untuk kelompok yang penilaiannya belum selesai. Panitia tetap memulai tahap berikutnya secara manual.

## Tambah akun panitia dari dashboard

Masuk sebagai admin lalu buka **Kelola Panitia**. Pilih **Buat akun baru**, isi nama, email, kata sandi minimal 10 karakter, dan peran. Akun langsung bisa dipakai masuk tanpa OTP. Untuk email yang sudah punya akun, pilih **Pakai akun yang sudah ada**; kata sandinya tetap sama. Akses dapat dinonaktifkan, tetapi admin aktif terakhir dilindungi agar acara tetap bisa dikelola.

## Kenalan dan Buku Kenangan

Tab **Kenalan** menampilkan peserta yang paling banyak mencatat perkenalan. Form peserta mencakup asal, hobi, hal yang disukai, dan hal yang tidak disukai. Tab **Buku Kenangan** untuk melengkapi foto dan cerita acara. Buku peserta dibuka setelah pengumuman ranking akhir dan Kapsul Fajar; peserta dapat menyimpannya sebagai PDF lewat jendela cetak browser. Ikuti [panduan lengkap](BUKU-KENANGAN.md).


Foto profil dan kelompok dapat disiapkan di Misi 1, termasuk lewat file/galeri atau kamera HP. Peserta terlambat bisa melengkapinya lewat tiket. Pengirim jawaban/panitia mengganti satu foto kelompok bersama agar pembaruannya dipakai seluruh anggota. Foto profil teman muncul dalam catatan kenalan. Setelah penutupan, Buku Kenangan juga menyediakan frame PNG 9:16 untuk Story WA/IG. [Panduan foto dan frame](BUKU-KENANGAN.md).

Kuis awal sekarang berisi 100 trivia Al-Quran, hadis sahih, dan sirah. Lima tema tetap; soal panitia perlu rujukan berlink serta cek tema dan sumber sebelum diterbitkan. [Daftar rujukan dan aturan editorial](BANK-TRIVIA.md).


## Kuis wajib setelah kajian

Buka tab **Kuis wajib**. Isi nama sesi dan tema, pilih soal yang sudah dibahas (atau ambil acak dari tema), lalu **Siapkan kuis wajib**. Setelah kajian, tekan **Buka untuk peserta**. Peserta mendapat pengingat di dalam aplikasi dan dapat membuka `/e/:slug/required-quiz`. Pantau progres dan nilai lewat **Lihat progres & nilai peserta**, lalu **Tutup sesi kuis** bila selesai. Timer tetap 10 detik per soal. Nilai pemahaman terpisah dari ranking trivia dan Lentera; pembahasan tetap menunggu pengumuman akhir. [Panduan lengkap](KUIS-WAJIB.md).


## Acara dan jadwal

Setelah masuk sebagai panitia, buka panel **Acara & jadwal**. Admin memilih **Buat acara baru**, mengisi nama, alamat link, lokasi, kapasitas, cerita singkat, serta waktu mulai dan selesai dalam WIB. Beberapa acara bisa berjalan atau terjadwal bersamaan; data peserta dan permainan dipisahkan per acara. Pembuat otomatis menjadi admin acara baru. Anggota panitia lain mendapat akses melalui Kelola Panitia pada acara tersebut.

Tombol **Salin link pendaftaran** tersedia di kartu tiap acara. Link tetap setelah acara dibuat, sehingga aman dibagikan. **Kelola acara ini** berpindah ke pengelolaan acara itu. Acara aktif diberi penanda **Sedang dikelola**. Jadwal acara aktif dapat diubah dengan **Ubah jadwal & data**. Acara yang sudah selesai tidak dibuka ulang dengan mengubah tanggal; buat acara baru untuk kegiatan berikutnya.

Ketika jam selesai lewat, proses server mengubah status menjadi Selesai dan menutup pendaftaran. Batas waktu permainan dan pendaftaran juga diperiksa di server, tanpa bergantung pada tab browser yang terbuka. Worker event-clock harus tetap berjalan; lihat instruksi teknis di SDD. Ranking yang masih disembunyikan tidak otomatis diumumkan. Riwayat tidak dihapus. Acara lama dengan tanggal selesai yang telah lewat juga akan berstatus Selesai.

## Urutan sesi misi terbaru

Panduan ringkas beserta perbedaan foto, jawaban, penilaian, dan penutupan sesi: [Mengirim jawaban dan mendapatkan Lentera](ALUR-PENGIRIMAN-DAN-LENTERA.md).

### Kirim tiga kesamaan Sesi 1 lewat aplikasi

1. Panitia memilih pengirim jawaban di pengaturan kelompok dan membuka Sesi 1.
2. Peserta yang ditunjuk membuka **Tiket → Buka misi kelompok → Sesi 1**. Bagian **Kirim jawaban lewat aplikasi** tampil di atas panduan dan foto.
3. Tekan **Mulai misi**, lalu **Isi jawaban kelompok**. Isi **Kesamaan 1–3**, centang anggota yang ikut, lalu tekan **Kirim jawaban**. Peserta lain ikut berdiskusi; cukup satu pengirim untuk setiap kelompok.
4. Panitia membuka **Penilaian Lentera → Nilai Sesi 1**, memeriksa kiriman di aplikasi, lalu menyetujuinya. Maksimum Sesi 1 adalah 30 Lentera per kelompok.

Foto profil dan foto kegiatan masuk ke buku kenangan. Mengunggah foto saja belum mengirim tiga kesamaan. Tidak ada kewajiban menyerahkan jawaban offline ke panitia.

Jika Sesi 1 terlanjur diakhiri, panitia dapat membuka tab Sesi 1, mengisi **Alasan membuka kembali sesi**, mengatur menit, lalu menekan **Buka kembali Sesi 1 untuk kirim jawaban**. Ini hanya diizinkan ketika acara masih aktif dan belum ada sesi berikutnya yang pernah dimulai. Kiriman/nilai/foto sebelumnya tetap ada; tindakan dicatat di audit. Sesi berikutnya kembali terkunci sampai sesi tersebut diakhiri lagi. Fitur yang sama berlaku untuk sesi lain, dengan syarat yang sama.

**Akhiri sesi tidak menambahkan Lentera.** Alur tiap sesi adalah: pengirim kelompok mengirim jawaban → panitia membuka kiriman dan memberi penilaian → menekan **Selesaikan misi & tambah Lentera**. Barulah skor kelompok dan Lentera bersama bertambah. Nilai maksimum per kelompok untuk Sesi 1–5 adalah 30, 50, 40, 40, 30 (total 190); Sesi 3 dan 4 mengikuti rubrik yang diisi panitia, sehingga persetujuan nilai 0 tetap menghasilkan 0 Lentera.

Panitia boleh mengakhiri sesi sebelum semua kiriman dinilai. Kiriman yang sudah masuk tetap muncul pada panel **Penilaian Lentera** dan dapat disetujui setelah sesi berakhir. Jika tidak ada kiriman, aplikasi tidak membuat nilai otomatis. Sebelum mengakhiri sesi, baca jumlah kelompok tanpa kiriman dan jumlah kiriman yang belum dinilai pada konfirmasi. Tab **Sesi selesai** menunjukkan akhir waktu; jumlah **kelompok sudah dinilai** menunjukkan penilaian yang benar-benar tersimpan.

**Akhiri sesi Misi 1** menandai sesi selesai dan membuka tab Misi 2, walau penilaian beberapa kelompok belum selesai. Panitia memilih tab Misi 2 lalu menekan **Mulai sesi Misi 2** secara manual; ulangi pola yang sama sampai Misi 5. Tidak ada poin otomatis ketika sesi diakhiri. Jawaban yang telah terkirim tetap bisa diperiksa lewat aplikasi.

## Misi mandiri

Setiap tab peserta menyediakan tujuan, alat, langkah, format kiriman, dan daftar cek. Misi 2 memakai kartu digital dalam aplikasi dan perbaikan jawaban tidak dibatasi tiga kali. Misi 5 menyediakan tugas bawaan sehingga kelompok bisa memilih tanpa mengambil tugas dari petugas. Semua hasil dikirim lewat form aplikasi. Panitia menyiapkan acara, alat dan pengirim kelompok di awal, membuka/mengakhiri sesi, lalu menilai kiriman dari dashboard. Pendamping lapangan hanya diperlukan jika kelompok meminta bantuan atau ada kendala keselamatan/peralatan.
