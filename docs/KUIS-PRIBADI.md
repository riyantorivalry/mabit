# Kuis pribadi

Peserta bisa membuka **Main kuis pribadi** dari tiketnya, atau **Kuis pribadi** dari halaman misi. Alamat langsungnya `/e/<slug-acara>/quiz`.

## Cara main

1. Daftar atau buka tiket dengan kode peserta. Tetap tanpa OTP dan tidak harus check-in dulu.
2. Pilih tema, lalu tekan **Mulai soal · 10 detik**. Teks soal dan empat pilihan baru muncul setelah tombol ini ditekan.
3. Pilih jawaban dan tekan **Kirim jawaban** sebelum waktu habis. Tunggu hasilnya tersimpan sebelum lanjut.
4. Tunggu pesan **Jawabanmu sudah disimpan**. Skor pribadi tetap diperbarui: benar 10 poin, salah atau kehabisan waktu 0. Kunci, penanda benar/salah per soal, dan pembahasan belum ditampilkan.
5. Lanjut ke soal yang belum dijawab atau pindah tema. Jawaban tersimpan di akun peserta dan bisa dibaca lagi dari perangkat yang memegang akses tiketnya.

Waktu tiap soal **10 detik**, dihitung server sejak soal dibuka. Pindah tab, refresh, membuka tiket di perangkat lain, atau membuka ulang soal tidak mengulang waktunya. Hanya satu soal bisa berjalan untuk tiap peserta. Siapkan koneksi sebelum mulai: jawaban harus sampai ke server sebelum 10 detik habis. Soal yang waktunya habis tidak bisa diulang untuk mendapat poin.

Urutan soal di dalam tema dan posisi pilihan A/B/C/D diacak untuk tiap peserta. Urutan milik peserta tetap sama saat refresh atau membuka tiket di perangkat lain. Soal yang sedang berjalan dan jawaban dari sebelum pembaruan tetap memakai urutan pilihan sebelumnya, supaya pilihan yang sudah dilihat tidak bergeser. Semua peserta mendapat kumpulan soal yang sama untuk tema yang ditampilkan.

Kuis berhenti hanya untuk peserta yang kelompoknya masih memiliki sesi misi aktif. Setelah jawaban kelompok disetujui panitia (`completed`), seluruh anggotanya langsung boleh kuis dengan sisa waktu, meskipun kelompok lain masih mengerjakan misi. Sebelum sesi dibuka, setelah waktunya habis, atau setelah admin menekan **Akhiri sesi**, kuis juga tersedia. Mengakhiri sesi tidak memberi poin atau menyelesaikan penilaian. Mode hening dan penutupan kuis tetap menghentikan kuis. Waktu soal yang sudah dibuka terus berjalan; tidak mendapat waktu tambahan.

Saat acara `finished`, peserta masih bisa melihat hasil tetapi tidak bisa mengirim jawaban baru. Kuis juga ditutup setelah peringkat akhir diumumkan.

**Pembahasan dibuka bersama setelah kuis selesai**, yaitu saat admin menekan **Tutup kuis & umumkan peringkat akhir**. Menyelesaikan satu soal/tema, kehabisan waktu, atau sekadar menyembunyikan peringkat belum membukanya. Setelah pengumuman, peserta bisa melihat jawaban benar dan pembahasan semua soal yang ditampilkan, termasuk yang belum sempat dikerjakan. Pilihan yang sudah dikirim tetap tidak bisa diubah.

Jawaban pertama bersifat final. Mengirim ulang permintaan yang sama setelah internet putus tidak menambah skor. Skor kuis pribadi tidak menambah Lentera Kebersamaan dan tidak membuka puzzle atau Kapsul Fajar.

## Tema dan soal dari admin

1. Masuk ke halaman panitia, lalu pilih tab **Kuis pribadi**.
2. Pilih salah satu lima tema acara. Nama tema tetap; keterangan dan status tampilnya dapat dikelola.
3. Pilih tema soal, isi pertanyaan, empat pilihan berbeda, satu kunci jawaban, dan pembahasan.
4. Tambahkan rujukan ayat, hadis sahih, atau sirah beserta link sumber. Cek kesesuaian tema, kunci, dan kesahihan riwayat, lalu centang kedua pemeriksaan sebelum menerbitkan.
5. Centang **Tampilkan tema ke peserta** dan **Tampilkan soal ke peserta** agar soal bisa dikerjakan.

Editor admin memakai urutan pilihan asli. Pilih kunci berdasarkan urutan di editor; server menyesuaikan penilaian dengan urutan peserta. Hindari rujukan “jawaban A/B/C/D” atau “semua jawaban di atas” pada soal, pilihan, dan pembahasan karena posisi pilihan akan diacak.

Admin bisa mengubah soal selama belum ada peserta yang membuka atau menjawabnya. Setelah soal dibuka, isi, tema, pilihan, kunci, dan pembahasan dikunci, termasuk bila peserta kehabisan waktu. Kalau ada kesalahan, sembunyikan soal dan buat soal pengganti. Skor lama tetap tercatat; menyembunyikan tema atau soal tidak menghapus poin peserta. Belum ada fitur pembatalan atau penghitungan ulang skor soal.

Perubahan memakai nomor versi agar hasil edit panitia lain tidak tertimpa. Jika ada peringatan perubahan data, muat ulang dan buka kembali soal.

## Peringkat di proyektor

Layar proyektor menampilkan **10 besar kuis pribadi**, berisi peringkat, nama panggilan, dan poin. Nama lengkap, nomor HP, asal, dan kunci jawaban tidak disertakan. Papan diperbarui mengikuti pembaruan layar, sekitar setiap 5 detik saat tab aktif.

Pada fase progres, layar bergantian antara Lentera dan 10 besar kuis setiap 20 detik jika sudah ada skor. Tombol **Kuis 10 besar** dan **Lentera & puzzle** memilih tampilan secara manual dan menghentikan pergantian otomatis. Tekan **Putar otomatis** untuk mengaktifkannya lagi. Mode otomatis tetap fokus pada puzzle dan Kapsul Fajar saat sesi penutup dimulai.

Menjelang penutupan, admin menekan **Sembunyikan peringkat** di tab **Kuis pribadi**. Peringkat juga otomatis disembunyikan saat puzzle penutup dimulai atau Kapsul Fajar dibuka. Saat disembunyikan, server mengirim papan kosong; tombol tampilan proyektor tidak dapat membocorkan hasilnya. Kuis masih bisa berjalan bila misi sudah selesai dan bukan mode hening, tetapi hasil peringkatnya tidak ditampilkan.

Saat pengumuman akhir, keluar dari mode hening lalu tekan **Tutup kuis & umumkan peringkat akhir**. Tindakan ini menutup kuis, termasuk soal yang masih berjalan, dan menyimpan peringkat akhir yang tetap. Setelah diumumkan, skor baru tidak diterima dan peringkat tidak dihitung ulang atau dibuka kembali. Pastikan peserta selesai menjawab sebelum menekan tombol ini. Pada proyektor, pilih **Kuis 10 besar** untuk menampilkan pengumuman.

Urutan berdasarkan total poin tertinggi. Jika sama, peserta yang lebih dulu mencapai skor itu tampil lebih atas. Kalau waktunya juga sama, ID internal dipakai sebagai urutan tetap, tanpa ditampilkan. Peserta yang belum mendapat poin atau sudah tidak aktif tidak masuk papan sementara. Peringkat akhir mempertahankan daftar yang disimpan saat pengumuman. Nama panggilan yang sama bisa muncul sebagai dua peserta berbeda.

Poin dari semua soal dijumlahkan, termasuk soal yang kemudian disembunyikan. Tidak ada peringkat ibadah; ini hanya skor jawaban kuis. Materi awal berisi trivia Al-Quran, hadis sahih, dan sirah dalam lima tema yang sama, dengan 100 soal awal yang dapat terus ditambah tanpa kuota per tema. Lihat [bank trivia dan rujukan](BANK-TRIVIA.md).

## Catatan teknis

- React: `src/features/quiz/QuizPage.tsx`, `QuizContent.tsx`, dan `QuizAdmin.tsx`.
- Migrasi: `006` (kuis), `007` (timer/penutupan), `008` (pengacakan), dan `202611140009_quiz_delayed_feedback.sql` (pembukaan pembahasan bersama).
- Tabel privat: `quiz_themes`, `quiz_questions`, `quiz_answers`, `quiz_attempts`, `quiz_final_rankings`. RLS aktif, akses langsung peserta ditolak.
- RPC `get_quiz_snapshot(event, staff)` hanya memberikan teks/pilihan setelah soal dibuka, atau saat ulasan akhir dibuka. Selama kuis berlangsung, `correctIndex`, `explanation`, `source`, `answer.correct`, dan `answer.points` selalu `null` untuk peserta, termasuk soal yang sudah dijawab atau kedaluwarsa. `score` pribadi tetap tersedia. `reviewOpen` baru `true` ketika `rankingState='revealed'`; saat itu kunci/pembahasan seluruh soal terpublikasi dibuka. Admin acara tetap bisa mengelola kunci dan pembahasan sebelum acara selesai. Snapshot memuat waktu server untuk menyelaraskan hitung mundur UI.
- RPC `start_quiz_question(event, question)` membuat satu jendela 10 detik. Pengulangan mengembalikan waktu yang sama, bukan membuat percobaan baru. Memulai soal lain saat satu soal masih berjalan ditolak.
- RPC `answer_quiz(event, question, selected)` memeriksa waktu server, status misi, mode hening, dan akhir kuis, lalu menghitung poin di server. Klien tidak mengirim nilai atau waktu. Retry jawaban yang sudah diterima tetap aman.
- RPC `manage_quiz(event, action, id, version, payload)` hanya untuk admin acara. Perubahan dicatat di audit log.
- RPC `set_quiz_ranking(event, action, version)` hanya untuk admin: `hide` menyembunyikan peringkat, `reveal` menyimpan peringkat akhir dan menutup kuis secara atomik.
- RPC `get_quiz_leaderboard(event)` hanya untuk akun proyektor atau admin acara. `get_display_snapshot` menyertakan `quizLeaderboard` dan `quizRankingState`. Data peringkat dikosongkan saat disembunyikan atau mode hening. Fungsi implementasi lama tidak bisa dipanggil langsung oleh peserta/proyektor.
- Semua RPC memeriksa akses acara. Jawaban mengikuti peserta, sehingga pemulihan tiket tetap membawa riwayat kuis yang sama.
- Tabel privat `quiz_participant_seeds` menyimpan seed acak per peserta. Snapshot mengurutkan ID soal secara deterministik dari seed ini. Percobaan baru menyimpan permutasi pilihan pada `quiz_attempts.option_order`; permutasi dan seed tidak dikirim ke browser. `answer_quiz` menerjemahkan posisi pilihan peserta ke indeks asli untuk penilaian, lalu snapshot menerjemahkan kunci dan jawaban kembali ke urutan tampilan. Fungsi penilaian internal tidak bisa dipanggil langsung oleh peserta.
- Migrasi mempertahankan urutan asli untuk seluruh percobaan lama dan jawaban tanpa percobaan. Skor, deadline, serta hasil akhir yang sudah diumumkan tidak dihitung ulang.
- Tema awal dibuat untuk acara yang sudah ada saat migrasi dan otomatis untuk acara baru. Pengulangan seed tidak menimpa soal buatan admin.
- Kuis mengikuti kebijakan penyimpanan data peserta yang dijelaskan saat pendaftaran. Saat penghapusan peserta dilakukan oleh pengelola, hapus `quiz_answers`, `quiz_attempts`, dan `quiz_participant_seeds` peserta itu terlebih dahulu karena ada foreign key. Snapshot `quiz_final_rankings` berisi nama panggilan dan juga perlu masuk kebijakan retensi acara. Tidak ada penghapusan otomatis baru dalam fitur ini.

Jalankan migrasi lokal:

```powershell
node node_modules/supabase/dist/supabase.js migration up
```

Tes API lokal memakai acara uji tersendiri dan tidak mengubah progres acara utama:

```powershell
node scripts/e2e-quiz-local.mjs
```

Untuk Supabase hosted, jalankan migrasi melalui alur deploy database yang biasa dipakai. Fitur ini tidak memerlukan Edge Function baru atau verifikasi nomor HP.


Semua soal yang terpublikasi dalam tema tersedia bagi peserta, tanpa kuota tiga soal atau batas jumlah permainan per tema. Soal yang sudah dicoba tidak mengulang skor; setelah seluruh bank tema dicoba, soal tambahan dari panitia dapat langsung dimainkan. Urutan acak tersimpan per peserta. Kuis wajib setelah sesi memakai pengerjaan dan nilai sendiri; lihat [KUIS-WAJIB.md](KUIS-WAJIB.md).


Alur peserta kini otomatis: pilih tema untuk langsung membuka soal dan memulai timer 10 detik. Sesudah jawaban tersimpan atau waktu habis, soal berikutnya menunggu tombol Lanjut, tanpa penomoran soal. Saat jaringan gagal, peserta mendapat pesan dan dapat mencoba lagi; percobaan server tidak diulang. Pembahasan akhir bisa dibaca dengan tombol sebelumnya/berikutnya tanpa daftar nomor.


Pembaruan jeda peserta: hanya soal pertama pada tema/sesi yang belum pernah dicoba dibuka otomatis. Sesudah jawaban tersimpan atau waktu habis, soal berikutnya menunggu tombol **Lanjut**. Selama jeda belum ada percobaan atau timer baru di server; berpindah halaman lalu kembali tetap menunggu Lanjut. Timer soal yang sudah terlanjur dibuka tetap berjalan 10 detik dan tidak dapat diulang melalui refresh. Penomoran soal tetap tidak ditampilkan.
