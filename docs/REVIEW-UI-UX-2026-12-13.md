# Audit UI/UX Jejak Sahabat

13 Desember 2026 · Peserta, panitia, fasilitator, dan operator proyektor

## Keputusan yang paling berdampak

Pertahankan identitas visual hijau, krem, aksen emas, judul serif, dan ilustrasi ikon sederhana. Pola terbaik yang sudah ada adalah kartu **Kegiatan sekarang**, banner sesi, dan dua kartu kenangan yang menjelaskan isi masing-masing. Terapkan prinsip yang sama di layar lain. Pengguna perlu mengenali acara, mengetahui tahapnya, lalu menemukan satu tindakan yang relevan.

Prioritas **P1** berarti peserta bisa kehilangan waktu, salah mengikuti arahan, atau kesulitan menyelesaikan tujuan utama. **P2** berarti pengguna perlu menafsirkan ulang atau melakukan langkah tambahan. **P3** mencakup kerapian bahasa dan visual. Angka ini merupakan penilaian dampak dari audit, tanpa data frekuensi dari pengguna.

| Urutan | Masalah | Perubahan yang disarankan |
|---|---|---|
| P1 | Agenda yang sama muncul untuk acara berbeda | Hubungkan agenda ke acara yang dipilih. Sembunyikan jadwal rinci jika belum tersedia. |
| P1 | Petunjuk kuis tidak sesuai waktu mulai | Beri tahu sebelum peserta memilih tema atau kuis bahwa waktu soal pertama langsung berjalan. |
| P1 | Sesi selesai masih memberi instruksi mengirim dan berpindah ke sesi berikutnya | Tampilkan satu arahan sesuai sesi, status jawaban, dan peran. Buat kondisi akhir khusus sesi 5. |
| P1 | Pemulihan setelah acara tertutup halaman pengantar yang panjang | Letakkan form kode terlebih dahulu pada tujuan pemulihan. Hilangkan ajakan daftar setelah acara. |
| P1 | Cakupan kontrol sesi bisa berbeda dari filter kelompok | Tampilkan cakupan tindakan di dekat tombol, termasuk saat hanya satu kelompok yang terlihat. |

## Cakupan dan bukti

Saya menelusuri rute di [App.tsx](../src/App.tsx), komponen tiap fitur, teks antarmuka, dan aturan gaya. Pemeriksaan Chrome lokal memakai acara utama yang sudah selesai dan browser tanpa sesi. Saya membuka undangan, tiket, misi, dua jenis kuis, kenalan, buku, kartu, panitia, validasi, dan proyektor. Rute aktivitas peserta yang sudah ditutup menampilkan layar akhir yang sama.

**Hasil ukur browser** berikut berlaku pada kondisi tersebut. Ukuran memakai piksel CSS. Angka posisi dihitung dari bagian atas dokumen.

| Halaman | Ukuran | Hasil |
|---|---|---|
| Pemulihan tiket | 390 × 768 | Tinggi dokumen 1.256. Kolom kode mulai di 987 dan tombol di 1.061. Pengguna perlu menggulir sebelum bisa mengetik. |
| Buku dan kartu tanpa sesi | 390 × 768 | Tinggi masing-masing 1.367. Keduanya menampilkan pengantar penutupan lengkap, kemudian header fitur dan permintaan masuk lagi. |
| Login panitia | 390 × 768 | Dua input setinggi 56 dan tombol 51, seluruh form muat. Nama acara tidak terlihat pada tampilan ini. |
| Login proyektor | 1.366 × 768 | Form muat. Tombol masuk mulai di 676, tinggi 41. Tidak ada judul acara yang membedakan layar A dan B. |

Tidak ada luapan horizontal pada dokumen yang diukur di tabel. Temuan tentang fitur aktif, dashboard setelah login, dan proyektor saat tayang berasal dari kode. Tampilan tersebut belum diverifikasi dengan akun aktif dalam putaran ini. Belum ada pengukuran kontras menyeluruh, pengujian pembaca layar, atau uji pandang dari kursi belakang. Rekomendasi visual untuk kondisi itu perlu diuji dengan data representatif.

## 1. Peserta

### Undangan, agenda, dan pendaftaran

| Prioritas | Temuan dan dampak | Perubahan |
|---|---|---|
| P1 | [EventAgenda](../src/features/registration/EventAgenda.tsx) membaca satu berkas agenda Depok dan membagi hari berdasarkan teks jam 03.45. Undangan, tiket, dan panitia bisa sepakat menampilkan jadwal yang keliru untuk acara lain. | Ambil susunan acara berdasarkan acara aktif. Gunakan tanggal sebenarnya untuk membagi hari. Pada acara tanpa agenda, tampilkan “Jadwal lengkap menyusul dari panitia.” |
| P2 | [Undangan](../src/features/registration/ParticipantEntry.tsx#L182) mengutamakan slogan dan identitas organisasi. Tanggal dan tempat dinamis, tetapi pengunjung yang mendapat dua tautan sulit membedakan edisi acara. “Kegiatan malam ini” juga kurang tepat saat undangan dibuka jauh hari. | Tampilkan nama acara, hari, jam mulai WIB, dan tempat dekat tombol daftar. Ganti judul daftar kegiatan menjadi “Kegiatan selama mabit”. |
| P2 | Pengantar, ajakan peserta baru, agenda, dan deretan lima ikon sama-sama menjelaskan kegiatan. Teks pertama terlalu umum di bagian “dan hal seru lainnya”. | Pertahankan dukungan untuk peserta baru. Ringkas pengantar menjadi “Semalam buat belajar, kenalan, dan menyelesaikan misi bareng.” Jadikan “Daftar mabit” tindakan utama dan “Lihat susunan acara” tindakan kedua. |
| P2 | [Form dan ringkasan](../src/features/registration/RegistrationForm.tsx) menggunakan dua langkah yang sudah baik. Ringkasan biodata panjang membuat konteks acara mudah terlewat, terutama ketika dua undangan dibuka sekaligus. | Letakkan nama acara dan tanggal tepat di atas ringkasan. Pertahankan “Perbaiki data” dan “Ya, daftar sekarang”. Saat berpindah langkah, arahkan fokus ke judul baru dan pastikan kembali ke isian tidak menghapus data. |
| P3 | Judul promosi memakai kapital gaya judul, sedangkan banyak judul fitur berupa kalimat bertitik. | Gunakan “Satu malam, sejuta cerita, semangat baru!” untuk kampanye. Pakai judul tugas tanpa titik seperti “Cek data pendaftaran”. |

### Tiket, kehadiran, dan pemulihan

- **P1 · Terukur.** [EventBoundary](../src/features/EventBoundary.tsx) menempatkan pengantar lengkap sebelum halaman anak. Pada URL pemulihan, pengguna sudah memilih “Masukkan kode peserta”, tetapi layar pertama masih menawarkan pilihan kenangan. Tampilkan nama acara, judul “Pulihkan akses”, kolom kode, konsekuensi, dan tombol dalam satu layar. Pindahkan pilihan lain ke bawah. Target uji pada 390 × 768 adalah kolom serta tombol terlihat sebelum menggulir saat papan ketik tertutup.
- **P1 · Terlihat di browser.** [Buku tanpa sesi](../src/features/ParticipantFeature.tsx#L55) masih mengajak “Daftar atau buka tiket” dan mengarah ke halaman acara yang sudah ditutup. [Kartu](../src/features/finale/CapsulePage.tsx#L82) langsung mengarah ke tiket. Samakan keduanya menjadi **Masukkan kode peserta** dan kembalikan pengguna ke buku atau kartu yang semula dipilih setelah berhasil.
- **P2 · Kode.** [Tiket](../src/features/registration/ParticipantEntry.tsx#L376) menggabungkan nama kelompok dan label dengan tanda tanya literal. Hasil seperti “Bilal bin Rabah ? A” terlihat seolah penempatan belum pasti. Gunakan “Bilal bin Rabah · A” dan hilangkan pemisah saat label kosong.
- **P2 · Kode.** [Kegiatan sekarang](../src/features/CurrentActivity.tsx) menyembunyikan kartu ketika belum ada data atau permintaan awal gagal. Peserta hanya melihat pintasan tanpa tahu apakah masih menunggu. Bedakan “Mengecek kegiatan…”, “Belum ada sesi yang dibuka”, dan “Kegiatan belum bisa dimuat” dengan tindakan **Coba lagi**.
- **P2 · Kode.** Komponen tersebut mengambil slug tanpa nilai bawaan, sementara halaman induk mendukung rute utama dengan slug bawaan. Jika kartu dirender di rute utama tanpa parameter, tautan dapat terbentuk sebagai `/e/undefined/…`. Gunakan konteks acara yang sama dengan halaman induk dan uji semua pintasan dari kedua alamat.
- **P2 · Terlihat di browser.** Petunjuk pemulihan dan label mengulang dukungan kode lama. Gunakan label “Kode peserta”, contoh “ABCD-EFGH”, dan satu kalimat “Kode lama juga bisa dipakai.” Pertahankan konsekuensi penting sebelum tombol, misalnya “Setelah dipulihkan, kamu akan mendapat kode baru. Akses di perangkat lama akan berakhir.”
- **P2 · Kode.** [Notifikasi](../src/features/PushSettings.tsx#L124) mencampur manfaat, aturan peringkat, iPhone, Home Screen, dan HTTPS. Tampilkan “Dapatkan pengingat misi dan kuis wajib di HP ini.” Letakkan petunjuk khusus iPhone hanya pada perangkat yang relevan. Gunakan “peringkat” secara konsisten.

### Lima sesi dan misi kelompok

[Halaman misi](../src/features/game/ParticipantGame.tsx#L212) menyusun beberapa blok berdasarkan kondisi terpisah. Akibatnya, satu layar bisa memberi lebih dari satu arahan. Judul “Kirim jawaban lewat aplikasi” tetap tampil saat sesi ditutup. Sesudah sesi 5, pesan umum menyuruh membuka tab berikutnya dan pesan khusus mengarahkan ke penutup. Jika jawaban sudah disetujui dan sesi sudah berakhir, dua tombol dapat mengarah ke tahap yang sama. Ini prioritas **P1**.

Gunakan satu panel status utama. Pertahankan tab untuk membaca riwayat dan bedakan “sedang dilihat” dari “sedang berlangsung”. Pindahkan lokasi, batas waktu WIB, dan nama pengirim ke dekat judul. Hindari arahan “dari kiri ke kanan” karena sebagian tab dapat berada di luar layar HP.

| Kondisi | Pesan yang disarankan | Tindakan utama |
|---|---|---|
| Belum dibuka | “Sesi 2 belum dimulai. Tunggu arahan panitia, ya.” | Lihat panduan jika sudah boleh dibaca |
| Dibuka, pengirim | “Sesi 2 dari 5 · Pos A · Kirim sebelum 21.15 WIB” | Mulai misi |
| Dibuka, anggota | “Diskusikan bareng kelompokmu. Rafi yang akan mengirim jawaban.” | Baca panduan |
| Pengirim belum dipilih | “Panitia belum memilih pengirim jawaban kelompokmu.” | Petunjuk untuk menghubungi pendamping |
| Sedang dikerjakan | “Tulis hasil diskusi kelompokmu.” | Isi jawaban, lalu Kirim jawaban pada akhir form |
| Sudah dikirim | “Jawaban sudah masuk dan menunggu penilaian.” | Lihat jawaban |
| Perlu revisi | Tampilkan catatan panitia dan batas kirim yang masih berlaku | Perbaiki jawaban jika sesi menerima kiriman |
| Hening | “Kita jeda dulu. Ikuti arahan panitia, ya.” | Pertahankan draf, sembunyikan ajakan mengirim |
| Waktu habis | “Waktu pengiriman habis. Tunggu arahan panitia.” | Lihat status terakhir |
| Disetujui sebelum sesi berakhir | “Jawaban disetujui. Sesi berikutnya akan dibuka panitia.” | Main kuis pribadi jika tersedia |
| Sesi 1–4 diakhiri | “Sesi 2 selesai. Berikutnya, Sesi 3.” | Lihat Sesi 3 jika tab sudah tersedia |
| Sesi 5 diakhiri | “Lima sesi sudah selesai. Yuk, ikuti penutup bersama.” | Lihat penutup jika sudah dibuka |

Untuk sesi 1, tampilkan “Kirim tiga kesamaan dan pilih anggota yang ikut.” Letakkan “Foto hanya untuk kenangan” di bagian foto. Hilangkan penjelasan tentang dashboard dan nama kontrol panitia dari layar peserta. Untuk sesi 2–5, pertahankan instruksi spesifik misi dan ringkas panduan panjang dalam bagian yang bisa dibuka. Tampilkan catatan revisi sebelum panduan yang sudah pernah dibaca.

### Kuis, kenalan, dan kenangan

| Prioritas | Layar dan temuan | Rekomendasi |
|---|---|---|
| P1 | [Kuis pribadi](../src/features/quiz/QuizContent.tsx#L105) menyebut waktu mulai ketika menekan “Mulai soal”. Soal pertama memakai `autoStart`, sedangkan soal berikutnya menunggu “Lanjut”. Peserta bisa kehilangan sebagian dari 10 detik karena mengira masih membaca pengantar. | Sebelum kartu tema, tulis “Pilih tema untuk langsung mulai. Waktumu 10 detik per soal.” Pada jeda cukup “Siap? Tekan Lanjut untuk memulai 10 detik berikutnya.” |
| P2 | [Kuis wajib](../src/features/quiz/RequiredQuizPage.tsx#L90) menyebut “sesi” untuk kuis kajian dan “trivia” untuk kuis pribadi. “Sudah dikerjakan” juga mencakup soal yang waktunya habis. | Gunakan judul kajian sebagai pembeda. Tampilkan “5 soal selesai · 4 dijawab · 1 kehabisan waktu” ketika datanya tersedia. Letakkan aturan sebelum pemilihan, ringkas saat timer aktif. |
| P2 | [Tantangan Kenalan](../src/features/friends/FriendsPage.tsx#L144) memakai kode sosial yang bisa dibagikan, sementara tiket mempunyai kode pribadi. Dua kode sama-sama muncul di HP peserta. | Beri label “Kode kenalan · boleh dibagikan” dan “Kode peserta · simpan sendiri”. Ganti “Teman yang paling banyak kenalan” menjadi “Paling banyak berkenalan”. Jelaskan siapa yang bisa melihat catatan sebelum peserta mengisi. |
| P2 | [Buku](../src/features/memory/MemoryPage.tsx#L64) menyatukan unggahan, kartu untuk dibagikan, cetak, dan isi buku. Tombol “Simpan PDF” membuka dialog cetak. | Utamakan “Baca buku” dan “Cetak atau simpan PDF”. Pisahkan “Buat Story” dari kartu keikutsertaan. Saat buku terkunci, tampilkan syarat yang belum terpenuhi dan hanya tawarkan unggah bila masih diizinkan. |
| P2 | [Kamera](../src/features/memory/PhotoCamera.tsx#L36) menjelaskan HTTPS sebelum solusi yang bisa dilakukan peserta. | “Kamera belum bisa dibuka. Pilih foto dari galeri atau periksa izin kamera.” Saat penyebab diketahui, tampilkan hanya solusi yang sesuai. |
| P2 | [Pesan dan kartu](../src/features/finale/CapsulePage.tsx) dan [potongan kelompok](../src/features/finale/ParticipantFragment.tsx) memakai beberapa judul ajakan. “Sesi penutupnya nanti, ya” tidak menjelaskan siapa yang membuka. | “Panitia akan membuka penutup setelah sesi terakhir.” Saat terbuka, tampilkan pesan, **Unduh kartu**, masa akses, lalu survei bertanda “Opsional”. |

## 2. Panitia dan fasilitator

Pertahankan nama acara yang sudah muncul di dashboard, konfirmasi identitas sebelum check-in, serta perbedaan peran admin dan pendamping. Gunakan bahasa operasional yang tetap ramah. Saat antrean panjang, kata kerja dan objek perlu terlihat sebelum penjelasan.

| Prioritas | Layar dan masalah | Usulan |
|---|---|---|
| P2 | Login panitia dan validasi terlihat sama di HP. Teks “acara ini” tidak mengidentifikasi acara yang dipilih. | Tampilkan nama acara dan tujuan “Ruang panitia” atau “Penilaian kelompok” di kartu masuk. Ringkas tombol menjadi “Masuk”. |
| P2 | [Acara dan jadwal](../src/features/staff/EventConsole.tsx) menggabungkan daftar beberapa acara dengan pekerjaan harian. “Sedang dikelola” dan “sedang berlangsung” menjawab dua pertanyaan berbeda. | Pisahkan penanda pilihan “Dibuka di dashboard ini” dari status waktu “Terjadwal / Berlangsung / Selesai”. Tampilkan nama acara yang dituju setelah salin tautan atau simpan perubahan. |
| P2 | [Dashboard](../src/features/staff/StaffDashboard.tsx#L389) mengulang judul acara di label dan judul besar. Pengantar tentang kedatangan tetap ada saat mengelola kuis atau buku. Sembilan tab berbagi sedikit ikon dan bergulir horizontal di HP. | Tampilkan nama acara sekali. Pertahankan menu aktif agar terlihat saat bergulir. Kelompokkan tujuan menjadi Kehadiran, Kegiatan, Penutup, dan Pengaturan. Tampilkan jumlah antrean pada Penilaian. |
| P2 | Daftar peserta, filter, detail, dan kelompok melayani tugas berbeda. “Bagi kelompok, yuk” tidak membedakan penempatan manual dan otomatis. | Gunakan “Kelompok peserta”, “Tempatkan peserta”, dan “Bagi otomatis”. Tampilkan jumlah tersaring dibanding total, tombol hapus filter, serta kapasitas tersisa saat memilih tujuan. |
| P2 | [Check-in QR](../src/features/staff/CheckInPanel.tsx#L53) juga menerima kode manual. “Yuk, check-in dulu” terdengar seperti petugas diminta mencatat kehadirannya sendiri. | Tab “Check-in”, judul “Periksa tiket peserta”, pilihan “Pindai QR” dan “Masukkan kode”. Bedakan “Sudah hadir sebelumnya” dari keberhasilan yang baru dicatat. |
| P1 | [Kontrol sesi](../src/features/game/StaffGamePanel.tsx#L453) berada dekat filter kelompok. Pembukaan menyebut kelompok siap, pengakhiran berlaku untuk seluruh kelompok. Konfirmasi sudah menyebut dampak, tetapi baru muncul setelah klik. | Pisahkan kontrol seluruh acara dari kartu kelompok. Tampilkan “Buka Sesi 2 untuk 5 kelompok siap” dan “Akhiri Sesi 2 untuk semua kelompok”. Konfirmasi tetap memuat jumlah belum mengirim dan belum dinilai. |
| P2 | [Pengaturan permainan](../src/features/game/StaffGamePanel.tsx#L555) menyimpulkan “Sesi sedang berjalan” dari waktu permainan dimulai. Ini juga dapat dibaca ketika jeda. “Mulai sesi Misi 2” mengulang konsep. | Pakai “Permainan sudah dimulai” untuk status permainan. Turunkan status sesi dari tahap aktual. Gunakan “Buka Sesi 2”, “Akhiri Sesi 2”, dan “Buka kembali Sesi 2”. |
| P2 | [Validasi](../src/features/game/StaffGamePanel.tsx#L102) memakai “Lihat hasil kerja bareng mereka.” Petugas perlu langsung mengenali antrean dan kelompok yang sedang dinilai. | “Penilaian misi · 3 kiriman menunggu”. Di [form penilaian](../src/features/game/ReviewForms.tsx), pertahankan nama kelompok, sesi, revisi, skor maksimum, dan dampak keputusan dekat tombol. |
| P2 | [Kuis pribadi admin](../src/features/quiz/QuizAdmin.tsx#L88) mencampur bank soal, status bermain, dan pengumuman. “Kuis sedang berhenti” tidak menjelaskan sebab atau cakupan. | Pisahkan “Status kuis”, “Peringkat di proyektor”, dan “Bank soal”. Bedakan jeda hening, pembatasan per kelompok, dan hasil terkunci. Gunakan “Umumkan dan kunci hasil” untuk keputusan final. |
| P2 | [Kuis wajib admin](../src/features/quiz/RequiredQuizAdmin.tsx) memiliki sesi sendiri di luar urutan lima misi. | Gunakan “Kuis setelah kajian” sebagai keterangan. Beri tindakan spesifik “Buka kuis” dan “Tutup kuis”. Tampilkan judul materi dan jumlah peserta selesai sebelum rincian nilai. |
| P2 | [Kelola panitia](../src/features/staff/StaffManager.tsx) memisahkan pembuatan akun dan pemberian akses. Keduanya mudah disalahartikan sebagai pengelolaan akun global. | Gunakan “Buat akun baru” dan “Beri akses ke acara ini”. Pada pencabutan sebut nama acara dan peran yang terdampak. |
| P2 | Panel Kenalan dan Buku dilihat dalam dashboard yang sama dengan data peserta. [Buku admin](../src/features/memory/MemoryAdmin.tsx#L26) masih menyebut “Kapsul”, sementara peserta melihat “Pesan & Kartu Kenangan”. | Sebut “Peringkat kenalan” pada rekap. Jelaskan cakupan foto sebelum unggah. Pakai nama fitur yang sama dengan layar peserta. |
| P2 | [Penutup](../src/features/finale/FinaleAdmin.tsx#L138) mencampur “Kapsul”, “puzzle”, “potongan”, dan “Pesan & Kartu Kenangan”. Beberapa tindakan mempunyai dampak publik. | Tampilkan langkah “Bagikan potongan → Susun pesan → Buka kartu”. Pisahkan kunci jawaban dan alasan pengecualian dari pratinjau publik. Tandai tindakan yang langsung mengubah proyektor. |

## 3. Proyektor

Gunakan satu pesan utama per fase. Nama acara, sesi, dan arahan harus dapat dibaca dari belakang ruangan. Pisahkan kebutuhan operator dari informasi untuk peserta.

| Fase | Temuan | Perbaikan |
|---|---|---|
| Login dan pemuatan | **P2.** Login menonjolkan “Satu langit. Satu tujuan.” tanpa identitas acara. [Layar pemuatan](../src/features/finale/ProjectorPage.tsx#L209) memakai “Sesi Penutup” meskipun fase belum diketahui. | Tampilkan nama acara dan “Masuk ke proyektor”. Gunakan “Menyiapkan layar…” sebelum fase diketahui. |
| Kontrol operator | **P2.** “Lentera & puzzle”, “Kuis 10 besar”, dan “Putar otomatis” tampil sederajat. Mode otomatis dan pilihan konten dapat sama-sama ditandai aktif. “Keluar” juga berdekatan dengan “Layar penuh”. | Pisahkan mode “Otomatis / Manual” dari pilihan konten. Bedakan “Keluar dari layar penuh” dan “Keluar dari akun”. Sembunyikan kontrol saat tayang tanpa menghilangkan akses keyboard. |
| Sesi aktif | **P2.** [Banner sesi](../src/features/finale/SessionBanner.tsx) sudah menampilkan nomor, judul, status, dan lima langkah. “Selangkah lagi, makin dekat” juga tampil saat sesi pertama. | Gunakan satu penanda “Sesi 1 dari 5”. Pertahankan lima langkah. Ganti slogan tambahan dengan lokasi atau waktu jika berlaku untuk semua kelompok. |
| Jeda dan akhir sesi | **P2.** “Bersiap untuk Sesi 3” sudah jelas. “Tarik napas. Lanjutkan langkah baik” menambah teks tanpa arahan baru. | Pertahankan satu instruksi transisi. Setelah sesi 5 gunakan “Selanjutnya, penutup bersama”. |
| Hening | **P3.** Pemisahan layar hening sudah baik. Arahan panjang mengundang peserta terus membaca layar. | “Waktunya hening” dan “Mari ikuti arahan panitia.” Pastikan tombol operator tidak mendominasi. |
| Lentera dan 10 besar | **P2.** [Tampilan peringkat](../src/features/finale/ProjectorPage.tsx#L327) dapat menampilkan banner sesi, judul acara kedua, judul kuis, dan subjudul peringkat sekaligus. | Utamakan “10 besar sementara” atau “Hasil akhir kuis pribadi”. Gunakan banner sesi ringkas. Pindahkan aturan skor seri ke halaman peserta. |
| Susun pesan | **P2.** Informasi kelompok, skor, dan potongan pesan bersaing untuk ruang yang sama. | Perbesar papan pesan. Ganti daftar kelompok lengkap dengan ringkasan jumlah potongan saat menyusun. Pastikan kelompok terakhir tidak memerlukan operator menggulir. |
| Kartu dibuka | **P2.** [QR penutup](../src/features/finale/ProjectorPage.tsx#L360) berukuran 150 pada komponen. Ukuran yang cukup dari belakang ruangan belum terbukti. | Beri QR ruang utama dengan instruksi “Pindai untuk menyimpan kartu kenanganmu”. Sediakan alternatif “Buka Tiketmu → Kenangan mabit”. Uji dengan kamera HP dari kursi belakang. |
| Gangguan koneksi | **P2.** “Tampilan dijeda” mudah disamakan dengan jeda resmi kegiatan. | “Layar belum terhubung” untuk gangguan teknis. Gunakan “Sesi dijeda” hanya untuk keputusan panitia. |

## 4. Pola bersama dan gaya bahasa

1. **Navigasi peserta.** [Fitur umum](../src/features/ParticipantFeature.tsx#L42), [kuis](../src/features/quiz/QuizPage.tsx#L37), misi, dan kartu memakai urutan serta nama tujuan berbeda. Tetapkan “Tiketmu”, “Misi kelompok”, “Kuis pribadi”, dan “Kuis wajib” dalam urutan tetap saat acara aktif. Gunakan penanda halaman aktif. Setelah acara, tampilkan hanya Buku Kenangan, Pesan & Kartu Kenangan, dan pemulihan bila diperlukan.
2. **Hierarki tindakan.** Satu tombol utama per tugas. Gunakan tombol sekunder untuk pratinjau dan navigasi. Aksi yang menghentikan pengiriman atau mengunci hasil harus menyebut objek dan dampaknya. Hindari dua tombol berbeda untuk tujuan yang sama.
3. **Dialog.** Ada [CenteredDialog](../src/features/CenteredDialog.tsx), dialog lokal dashboard, dan konfirmasi bawaan browser pada kontrol sesi. Satukan tampilan keputusan penting dengan judul, cakupan, konsekuensi, “Batal”, dan tindakan spesifik. Uji Escape, fokus awal, serta pengembalian fokus.
4. **Tipografi.** Pertahankan serif pada sambutan dan nama acara. Gunakan sans-serif pada status, waktu, dan tabel. CSS panitia sudah memiliki penyesuaian 14 px di bagian akhir. Periksa ukuran hasil render sebelum menghapus aturan lama. Uji nama panjang dan pembesaran 200%.
5. **Bahasa.** Gunakan “kamu” untuk peserta dan instruksi langsung untuk petugas. Pertahankan sambutan “Datang sendiri juga nggak masalah” karena menjawab kekhawatiran peserta baru. Gunakan “yuk” pada ajakan yang hangat, hindari pada pesan kesalahan, keputusan final, dan setiap judul berurutan.
6. **Konteks mabit.** Gunakan istilah kajian, salat, dan ukhuwah saat relevan. Saat ibadah, cukup satu arahan tenang. Bedakan nilai kuis dan Lentera dari kualitas ibadah. Hindari menyebut peserta yang belum memperoleh poin sebagai peserta yang gagal.

| Teks sekarang | Usulan | Alasan |
|---|---|---|
| “Kuis buat kamu.” | “Kuis pribadi” | Sama dengan nama menu |
| “Lanjutkan soal berjalan” | “Kembali ke soal” | Lebih natural dan singkat |
| “Sesi Misi 2 selesai” | “Sesi 2 selesai” | Nomor tahap cukup disebut sekali |
| “Kuis sedang berhenti” | “Kuis dijeda selama sesi berlangsung” | Gunakan hanya jika itu penyebab sebenarnya |
| “Form kirim terkunci” | “Waktu pengiriman sudah berakhir” | Menjelaskan dampak bagi peserta |
| “Kuis 10 besar” | “10 besar kuis” | Menamai isi layar |
| “Simpan PDF” | “Cetak atau simpan PDF” | Sesuai dialog yang terbuka |
| “Pakai HTTPS saat membuka dari HP” | “Buka tautan resmi dari panitia” | Tindakan sederhana jika tautan resmi sudah mendukung HTTPS |

## 5. Kriteria pemeriksaan setelah perbaikan

- **HP 320, 390, dan 430 px.** Uji undangan aktif, formulir dengan pesan kesalahan, tiket sebelum dan sesudah hadir, kode pada perangkat baru, serta navigasi dengan papan ketik terbuka. Peserta dapat menemukan tujuan utama tanpa membaca pengantar berulang.
- **Dua acara berbeda.** Gunakan judul panjang, tanggal berbeda, satu agenda belum tersedia, dan nama kelompok berlabel. Cocokkan undangan, tiket, dashboard, dan layar operator.
- **Sesi 1 sampai 5.** Bandingkan HP pengirim, HP anggota, layar panitia, dan proyektor saat dibuka, dijeda, dinilai, diakhiri, dan dibuka kembali. Uji khusus jawaban disetujui sebelum sesi berakhir dan jawaban belum dinilai ketika sesi berakhir. Tidak ada arahan ke sesi 6.
- **Kuis.** Minta peserta baru menjelaskan kapan 10 detik dimulai sebelum memilih tema. Pastikan teks sesuai untuk soal pertama, soal berikutnya, pemulihan, dan waktu habis.
- **Panitia dan fasilitator.** Uji filter satu kelompok saat mengakhiri sesi semua kelompok. Sebelum menekan tombol, petugas harus bisa menyebut acara, sesi, dan jumlah kelompok terdampak.
- **Proyektor 1.366 × 768 dan 1.920 × 1.080.** Uji enam dan dua puluh kelompok, sepuluh nama panjang, satu pesan panjang, layar hening, kegagalan koneksi, dan QR dari baris belakang. Periksa bahwa arahan utama tidak terpotong dan kontrol tidak menutupi materi.
- **Aksesibilitas.** Uji navigasi keyboard, fokus dialog, pembacaan status tanpa pengumuman berulang saat pembaruan otomatis, kontras teks sekunder, serta pemahaman status tanpa mengandalkan warna.

## Tindak lanjut 14 Desember 2026

- Agenda Depok sekarang terkait dengan tautan `mabit-pemuda-depok` untuk 31 Desember 2026 – 1 Januari 2027. Edisi lain menampilkan “Jadwal lengkap menyusul dari panitia”. Jadwal rinci masih berasal dari berkas proyek, sehingga penambahan agenda edisi baru belum tersedia dari dashboard.
- Undangan menampilkan nama, tanggal, jam mulai WIB, dan lokasi. Langkah cek data menampilkan konteks acara serta menerima fokus saat dibuka. Kartu Kegiatan Sekarang membedakan kondisi memuat, kosong, dan gagal.
- Tiket setelah acara langsung membuka formulir ketika akses perlu dipulihkan. Tujuan buku atau kartu tersimpan selama proses. Peserta dapat mencatat kode baru sebelum melanjutkan ke kenangan pilihannya.
- Kuis menampilkan aturan 10 detik sebelum peserta memilih. Kuis wajib baru memulai soal pertama setelah peserta memilih kuis. Soal yang sudah berjalan tetap bisa dilanjutkan.
- Halaman misi menampilkan satu panel arahan berdasarkan status jawaban dan peran peserta. Sesi 5 punya arahan penutup. Kontrol panitia memberi tahu cakupan seluruh acara sebelum petugas mengakhiri sesi, lalu meminta konfirmasi dengan jumlah kelompok dan kiriman terdampak.
- Nama acara tampil saat login panitia dan proyektor. Banner sesi dan layar hening diringkas. QR kartu diperbesar dan dilengkapi jalur alternatif dari tiket.

Pada Chrome lokal tanpa sesi, formulir pemulihan terlihat tanpa menggulir di ketiga ukuran uji. Pada 320 × 768, kolom mulai di 340 px dan tombol berakhir di 521 px. Pada 390 × 768, posisi masing-masing 289 dan 470 px. Pada 430 × 768, posisi masing-masing 289 dan 450 px. Tidak ada luapan horizontal pada ketiga ukuran tersebut.

### Tindak lanjut P2

- Menu panitia dikelompokkan menjadi Kehadiran, Kegiatan, Penutup, dan Pengaturan. Hanya tugas dalam kategori aktif yang ditampilkan. Daftar peserta menampilkan jumlah tersaring dan tombol Hapus filter, serta sisa tempat saat menempatkan peserta.
- Kegiatan menampilkan jumlah kiriman yang menunggu. Penilaian memiliki antrean tersendiri, diurutkan dari kiriman paling lama, termasuk kiriman dari sesi yang sudah selesai. Kartu antrean menampilkan kelompok, sesi, dan waktu kirim WIB. Tautan khusus fasilitator membuka tampilan penilaian yang sama.
- Navigasi peserta menggunakan nama dan urutan yang sama dari tiket, misi, dan kuis. Halaman aktif ditandai. Tiket menghindari pintasan ganda dengan kartu Kegiatan Sekarang, dan sesudah acara navigasi berisi tujuan kenangan.
- Status kuis, peringkat proyektor, dan bank soal dipisahkan. Bagian Penutup memiliki akses sendiri, dengan aksi buka kartu dan masukan opsional dibedakan. Buku menyediakan akses langsung ke isi dan memisahkan pembuatan Story dari cetak.

Chrome lokal pada lebar 320, 390, dan 430 px menampilkan navigasi peserta, menu panitia, dan antrean penilaian tanpa luapan horizontal. Pemeriksaan navigasi memakai halaman kuis acara aktif, sedangkan dashboard dan antrean memakai data simulasi. Tombol yang diukur setinggi 44 px.

Kontrol proyektor memisahkan mode Otomatis dan Manual dari pilihan konten. Tombol operator disamarkan saat layar penuh dan muncul ketika disentuh penunjuk atau menerima fokus keyboard. Papan pesan menampilkan jumlah potongan yang dibagikan dan berganti halaman otomatis. Peringkat sementara dan hasil akhir memakai judul berbeda.

### Penyelesaian P2 dan uji akun lokal

- Meja check-in membedakan kehadiran baru dari peserta yang sudah tercatat sebelumnya. Panel penilaian menampilkan nilai yang dipilih dan batasnya sebelum petugas menyimpan.
- Perubahan akses panitia menyebut nama anggota, peran, dan acara yang terdampak. Penguncian hasil kuis dan pembukaan kartu menggunakan dialog yang menjelaskan efeknya pada peserta dan proyektor.
- Panel penutup memisahkan pratinjau pesan publik dari kunci jawaban dan alasan pembukaan khusus. Tombol penyusunan dan penerbitan menandai perubahan yang tampil di proyektor.
- `node scripts/browser-local.mjs` memakai akun peserta dan panitia di acara simulasi terpisah. Peserta mendaftar, mengunduh tiket, check-in, lalu mengirim kelima jawaban lewat aplikasi. Panitia menyetujui setiap jawaban melalui antrean. Pada Sesi 1, Lentera tetap 0 setelah pengiriman dan penutupan sesi. Sesudah persetujuan menjadi 30, dengan satu transaksi di riwayat. Lima nilai berturut-turut adalah +30, +50, +40, +40, dan +30, hingga total 190. Antrean kembali kosong dan nilai terlihat di layar peserta setiap kali penilaian berhasil. Simulasi juga mencakup penyusunan pesan, unduhan kartu PNG, dan tampilan akhir proyektor.
- `npm run local:e2e` menjalankan dua kelompok melalui lima sesi dan mengirim ulang permintaan penilaian yang sama. Total 380 Lentera tercatat dalam 10 transaksi. Uji juga meliputi mode hening, akses penutup, survei privat, dan pemulihan akun.

Uji peserta di Chrome memakai ukuran layar 390 × 768 px. Uji fisik HP dan proyektor masih diperlukan untuk kontras, pembesaran 200%, pembaca layar, dan pemindaian QR dari belakang ruangan.

### Uji proyektor 1366 × 768 dan 1920 × 1080

Chrome menampilkan komponen proyektor dengan 20 nama kelompok panjang, 10 nama peserta panjang, dan pesan penutup panjang. Kontrol operator ikut terlihat saat pengukuran. Kolom berikut menunjukkan posisi bagian bawah konten, termasuk waktu pembaruan, dari atas layar.

| Tampilan | 1366 × 768 | 1920 × 1080 |
| --- | ---: | ---: |
| 20 kelompok dalam satu grid | 738 px | 951 px |
| 10 besar, seluruh nama dan skor | 645 px | 846 px |
| Pesan dan QR Kartu Kenangan | 619 px | 821 px |

Ketiga tampilan muat tanpa gulir vertikal atau horizontal pada kedua resolusi. QR berukuran sekitar 323 px dan 400 px, serta berhasil didekode dari hasil render browser pada kedua ukuran. Pesan panjang dibagi menjadi beberapa bagian bergilir sementara QR tetap terlihat. Jarak pemindaian dengan kamera HP di ruangan masih perlu diuji.

### Fiksasi P2 dan P3

- Kuis setelah kajian menampilkan materi dan jumlah peserta yang menyelesaikan seluruh soal. Penutupan kuis memakai dialog dengan judul kuis dan dampak pada jawaban, serta mengembalikan fokus saat dibatalkan.
- Panitia bisa membedakan tindakan **Tempatkan peserta** dan **Lepas dari kelompok**. Konfirmasi mulai permainan menampilkan konsekuensi untuk target dan penambahan kelompok.
- **Peringkat kenalan** menjadi judul rekap panitia. Layar peserta memakai istilah potongan pesan dan kartu kenangan secara konsisten. Judul undangan menggunakan kapitalisasi kalimat, dan judul tugas utama ditampilkan tanpa titik.
- Banner proyektor memiliki satu penanda **Sesi … dari 5**. Lima langkah tetap terlihat pada banner penuh. Banner ringkas mempertahankan arahan setelah sesi diakhiri. Tampilan hening hanya memberi satu arahan, dan kontrol operator muncul saat menerima fokus keyboard atau saat penunjuk diarahkan ke bilah.
- Pemeriksaan ulang Chrome memakai data simulasi pada 1366 × 768 dan 1920 × 1080. Tidak ada gulir pada progres, 10 besar, kartu, atau hening. Pada akhir Sesi 5 dengan 20 kelompok, bagian terbawah tampilan 1366 × 768 berhenti di 749 px. Kontrol hening muncul saat menerima fokus.
