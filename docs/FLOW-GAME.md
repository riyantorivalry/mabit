# Jejak Sahabat — Flow Game

Versi: 1.1 · 7 Desember 2026 · Status: panduan kegiatan dan simulasi; sesi dibuka berurutan oleh panitia.

Dokumen teknis: [SDD-TEKNIKAL.md](./SDD-TEKNIKAL.md).

Aturan akses peserta: setelah daftar, peserta hanya mendapat tiket dan petunjuk check-in. Kuis pribadi, kuis wajib, foto, dan Tantangan Kenalan baru dapat dimulai setelah panitia mencatat check-in peserta pada acara tersebut. Sesudah check-in, aturan jeda misi, mode hening, dan penutupan acara tetap berlaku.

## 1. Tujuan dan konsep

Membuat mabit terasa hangat, seru, dan bermakna melalui perkenalan, kerja sama, tantangan, dan refleksi. Aplikasi mengarahkan aktivitas di lokasi; satu interaksi digital idealnya singkat lalu peserta kembali berinteraksi langsung.

Tema: **Jejak Sahabat — Semalam Menjalin Ukhuwah**. Kelompok memakai nama sahabat Nabi, misalnya Abu Bakar Ash-Shiddiq, Umar bin Khattab, Utsman bin Affan, Ali bin Abi Thalib, Bilal bin Rabah, dan Salman Al-Farisi. Materi kisah ditinjau pembina. Tidak memakai ilustrasi sosok sahabat atau membandingkan kemuliaan mereka.

Asumsi operasional: 30–100 peserta, 5–8 orang per kelompok, satu malam, panduan mandiri di aplikasi, pendamping bila diperlukan, dan koneksi internet yang mungkin tidak stabil. Waktu salat ditetapkan panitia sesuai tanggal dan lokasi.

## 2. Prinsip permainan

- Tujuan bersama: mengumpulkan **Lentera Kebersamaan** untuk membuka **Fajar Ukhuwah**.
- Poin menilai aktivitas kelompok, bukan kualitas iman, ibadah, atau isi refleksi.
- Tidak ada bonus begadang, penalti beristirahat, atau hukuman yang mempermalukan.
- Semua misi memiliki alternatif yang setara bagi kebutuhan mobilitas dan kenyamanan peserta.
- Satu HP dapat digunakan untuk satu kelompok; peserta tanpa HP tetap mendapat peran.
- Mode hening menghentikan permainan selama ibadah, muhasabah, dan istirahat.
- Peserta lain hanya melihat nama panggilan dan data kelompok. Nomor HP, asal, studi, dan pekerjaan tidak dipublikasikan.

## 3. Registrasi peserta

### 3.1 Form

| Field | Ketentuan | Contoh |
|---|---|---|
| Nama lengkap | Wajib, 2–120 karakter | Ahmad Farhan |
| Nama panggilan | Wajib, 2–40 karakter; boleh sama dengan peserta lain | Farhan |
| No. HP | Wajib, format nomor internasional; input lokal Indonesia dinormalisasi | 0812… menjadi +62812… |
| Asal | Wajib, 2–120 karakter; label bantuan: kota/daerah asal, tidak perlu alamat lengkap | Bekasi |
| Sedang kuliah? | Wajib memilih ya/tidak | Ya |
| Jurusan | Wajib jika kuliah, maksimal 120 karakter | Teknik Informatika |
| Kampus/perguruan tinggi | Wajib jika kuliah, maksimal 160 karakter | Universitas … |
| Sedang bekerja? | Wajib memilih ya/tidak | Ya |
| Pekerjaan | Wajib jika bekerja, maksimal 160 karakter; perusahaan tidak diminta | Desainer grafis |

Dua pilihan status bersifat independen: peserta bisa kuliah dan bekerja sekaligus atau menjawab tidak untuk keduanya. Pelajar dan peserta yang belum bekerja tetap dapat mendaftar tanpa mengarang jurusan/pekerjaan. Form menyimpan field tersembunyi sebagai kosong ketika status terkait dipilih tidak.

### 3.2 Alur

1. Buka undangan: informasi acara, lokasi, perlengkapan, kapasitas, dan ringkasan penggunaan data.
2. Tekan **Daftar Mabit**; isi form dalam satu halaman dengan bagian kondisional.
3. Periksa ringkasan dan konfirmasi kebenaran data serta pemberitahuan penggunaan data acara. Persetujuan publikasi foto dibuat terpisah dan opsional.
4. Server memvalidasi, mengecek kapasitas, dan membuat pendaftaran serta tiket secara atomik.
5. Tampilkan tiket pribadi dan instruksi menyimpan kode pemulihan. QR berisi token acak tanpa nama/nomor HP.
6. Sebelum check-in, peserta dapat mengubah biodata melalui sesi pribadinya. Perubahan setelah check-in dibantu panitia.

Nomor HP bukan password atau bukti kepemilikan identitas; MVP tidak mengklaim nomor telah terverifikasi. Jika nomor sama sudah terdaftar pada acara tersebut, arahkan pemulihan lewat kode pribadi atau bantuan panitia tanpa menampilkan data pendaftar lama. Untuk nomor keluarga yang dipakai bersama, panitia dapat menambahkan peserta berbeda setelah verifikasi langsung.

Jika kapasitas penuh, pendaftaran tidak diterima dan tidak menerbitkan tiket. Daftar tunggu di luar MVP. Peserta datang langsung didaftarkan panitia lewat form yang sama.

## 4. Peran

| Peran | Tanggung jawab |
|---|---|
| Peserta | Registrasi, check-in, mengikuti aktivitas, mengisi survei |
| Operator kelompok | Anggota yang ditunjuk untuk mengirim jawaban melalui perangkat kelompok |
| Fasilitator | Mengarahkan kelompok yang ditugaskan, validasi misi kelompoknya |
| Penjaga pos | Memvalidasi misi pada pos yang ditugaskan |
| Moderator/pembina | Meninjau materi dan pertanyaan, memandu diskusi |
| Admin acara | Mengatur jadwal, kelompok, mode, koreksi, dan penutup |
| Layar proyektor | Menampilkan progres agregat yang disetujui panitia |

Operator bukan akun bersama: panitia menunjuk satu anggota terautentikasi, dapat diganti dengan pencatatan. Peserta tanpa HP ditambahkan panitia dan diwakili operator untuk pengiriman misi saja.

## 5. Persiapan panitia

1. Buat acara, kapasitas, zona waktu Asia/Jakarta, lokasi, dan jadwal.
2. Pilih nama kelompok dan kartu pengenalan sahabat yang telah ditinjau pembina.
3. Susun kelompok seimbang secara manual atau otomatis; penyesuaian peserta dilakukan panitia. Kelompok baru diperlihatkan saat check-in.
4. Siapkan lima misi inti, kartu digital Misi 2, catatan acuan ceramah, dua kertas/penyangga/koin tiap kelompok, alat kebersihan untuk enam area, rubrik, dan alternatif aksesibilitas.
5. Tetapkan fasilitator, penjaga pos, serta operator awal setelah peserta hadir.
6. Cetak daftar registrasi terbatas untuk meja check-in, kartu puzzle cadangan jika perangkat bermasalah, dan lembar penilaian cadangan.
7. Simulasikan satu putaran, termasuk koneksi mati, scan berulang, jeda, dan pergantian operator.
8. Bekukan nilai misi dan target bersama ketika acara dimulai. Perubahan penting harus tercatat dan diumumkan.

## 6. Jadwal contoh

| Waktu | Sesi | Mode aplikasi |
|---|---|---|
| 16.00–16.30 | Registrasi dan menemukan kelompok | Check-in |
| 16.30–17.00 | Misi 1 dan pembukaan | Permainan |
| 17.00–setelah Isya | Agenda ibadah, makan, dan kebersamaan sesuai lokasi | Hening/jadwal |
| Setelah Isya | Misi 2 — Pesan Terpisah | Permainan |
| Sekitar 19.45–20.30 | Ceramah ustadz; dilanjutkan Misi 3 — Tujuh Poin Ilmu | Hening saat ceramah, permainan setelah kajian |
| Sekitar 20.30–21.15 | Misi 4, lalu Misi 5 | Permainan |
| Sekitar 21.15–21.35 | Puzzle seluruh kelompok | Permainan |
| Sekitar 21.35–22.00 | Muhasabah | Hening |
| Sekitar 22.00–pagi | Istirahat dan rangkaian ibadah | Hening |
| Setelah Subuh–07.30 | Aktivitas pagi, bekal pulang, apresiasi | Penutup |
| 07.30–08.00 | Kapsul Fajar, survei, kepulangan | Kenangan |

Jam merupakan contoh, bukan jadwal salat. Admin mengaktifkan sesi secara eksplisit; tidak ada misi terbuka otomatis saat panitia belum siap.

## 7. Detail pengalaman dan misi

### 7.1 Kedatangan dan check-in

Panitia memindai tiket, melihat nama untuk verifikasi langsung, lalu menekan **Konfirmasi Hadir**. Scan kedua menampilkan sudah hadir tanpa membuat kehadiran baru. Peserta melihat kelompok, warna, fasilitator, serta titik berkumpul. Jika belum mendapat kelompok, tampilkan meja bantuan; peserta tidak memilih kelompok sendiri.

Saat internet mati, panitia mencatat kehadiran di daftar cadangan. Setelah pulih, admin melakukan rekonsiliasi; aplikasi tidak menampilkan check-in sukses sebelum konfirmasi server.

### 7.2 Misi 1 — Kita Punya Kesamaan

- Tujuan: mengurangi kecanggungan dan membuat setiap peserta terdengar.
- Durasi: 15 menit; alat: satu perangkat kelompok.
- Fasilitator mengajak setiap anggota menyebut nama dan satu hobi/hal ringan; peserta boleh melewati pertanyaan tertentu.
- Tim mencari tiga kesamaan yang tidak hanya berupa identitas umum seperti sama-sama peserta mabit.
- Operator mengirim tiga jawaban singkat dan daftar anggota yang berpartisipasi.
- Fasilitator mengonfirmasi percakapan terjadi. Anggota boleh berpartisipasi lewat tulisan atau pasangan bicara.
- Selesai: jawaban memenuhi tiga kesamaan dan proses melibatkan kelompok; nilai 30.
- Jika perlu diperbaiki: fasilitator memberi catatan, tim mengirim revisi dalam waktu sesi.

### 7.3 Misi 2 — Pesan Terpisah (Pos Ukhuwah)

**Tujuan:** melatih adab mendengarkan, tabayun (mengonfirmasi pemahaman), musyawarah, dan ta’awun dalam aksi pemuda. Durasi 15 menit, dengan satu HP kelompok dan catatan opsional. Tidak memerlukan kartu fisik atau pendamping tetap.

**Skenario:** kelompok pemuda merencanakan aksi peduli di majlis. Mereka harus mengurutkan empat kegiatan: **Sambut, Dengar, Sepakati, Bergerak**. Ini skenario latihan komunikasi, bukan urutan baku ibadah atau kutipan ayat/hadis. Nilai Islam diwujudkan lewat sikap ramah, mendengar kebutuhan teman, mengambil keputusan bersama, dan saling membantu.

Empat kartu digital tersedia pada panduan aplikasi:

| Kartu | Petunjuk yang dibagikan |
|---|---|
| A — Adab menyambut | Sambut: sapa dan ajak teman baru dengan ramah. Sambut dilakukan sebelum Dengar dan bukan kegiatan terakhir. |
| B — Tabayun | Dengar: dengarkan kebutuhan teman dan konfirmasi pemahaman. Dengar tepat sebelum Sepakati; jangan memutuskan kebutuhan teman tanpa mendengarnya. |
| C — Musyawarah | Sepakati: bagi peran sesuai kemampuan melalui musyawarah. Sepakati dilakukan sebelum Bergerak dan bukan kegiatan pertama. |
| D — Ta’awun | Bergerak: jalankan aksi peduli bersama dan saling bantu. Bergerak adalah kegiatan terakhir; ada tepat satu kegiatan di antara Sambut dan Sepakati. |

**Alur kegiatan:**

1. **Menit 0–2:** baca skenario dan bagi pemegang kartu A–D, pencatat, penjaga waktu, serta penyambung suara. Untuk 5–8 anggota, satu kartu dapat dipegang berpasangan. Bila kurang dari empat, anggota boleh memegang lebih dari satu kartu; setiap anggota tetap berkontribusi.
2. **Menit 2–6:** HP dibaca bergiliran sesuai kartu masing-masing. Pemegang menyampaikan petunjuk dengan kata sendiri; anggota lain mendengarkan tanpa memotong dan mengulang pemahamannya untuk konfirmasi. Peserta boleh menulis atau dibantu teman menyampaikan. Semua kartu tampil pada perangkat yang sama: pemisahan informasi merupakan kesepakatan bermain atas dasar amanah, bukan pembatasan akses aplikasi.
3. **Menit 6–10:** susun empat kegiatan melalui musyawarah. Hubungkan setiap keputusan dengan petunjuk, bukan dominasi satu anggota. Jangan menetapkan jawaban sebelum semua kartu dibahas.
4. **Menit 10–13:** uji urutan terhadap seluruh kartu, beri giliran anggota yang belum bicara, lalu pilih satu contoh aksi pemuda yang menjaga ukhuwah: menyapa teman baru atau merapikan majlis bersama.
5. **Menit 13–15:** operator mengirim jawaban dan refleksi singkat melalui aplikasi. Jika diminta revisi, diskusikan dan kirim ulang selama sesi masih terbuka. Tidak ada batas tiga percobaan atau pengurangan poin karena salah; bantuan panitia tersedia bila diperlukan.

**Format kiriman, maksimal 1.000 karakter:** `Urutan: ... → ... → ... → ...; Alasan dari kartu A–D: ...; Keterlibatan anggota: ...; Pelajaran dan aksi ukhuwah: ...`.

**Pegangan panitia:** jawaban tunggal adalah **Sambut → Dengar → Sepakati → Bergerak**. Kartu B menempatkan Dengar tepat sebelum Sepakati; C dan D menempatkan Bergerak terakhir; A melengkapi posisi Sambut. Periksa empat kegiatan muncul masing-masing sekali, alasan sesuai semua kartu, serta laporan bahwa anggota saling bertukar informasi. Jika kurang, beri catatan yang spesifik untuk revisi. Setelah disetujui, nilai **50 Lentera**, tanpa bonus kecepatan. Penutup lisan: “Apa yang berubah ketika kita mendengar teman sampai selesai?” Refleksi tidak menambah skor dan tidak mengukur iman.

### 7.4 Misi 3 — Tujuh Poin Ilmu (Pos Ilmu)

- Tujuan: menyimak ceramah ustadz dengan adab, mengingat pesan utama, dan menyatukan pemahaman kelompok.
- Selama ceramah, aplikasi dalam mode hening. Peserta dapat mencatat secara pribadi tanpa mengganggu kajian; misi dan kuis tidak dijalankan selama ustadz menyampaikan materi.
- Setelah ceramah selesai, panitia membuka sesi rangkuman selama **15–20 menit**.
- Setiap anggota berbagi catatan lewat bicara, tulisan, atau bantuan teman. Kelompok menyepakati **tepat tujuh poin penting yang berbeda dan benar-benar disampaikan ustadz**.
- Operator menulis nomor **1–7**, satu poin per baris dengan bahasa sendiri; maksimal **1.000 karakter untuk seluruh jawaban**. Satu kalimat ringkas per poin cukup. Form aplikasi menyediakan petunjuk penomoran; kelengkapan dan kesesuaian diperiksa panitia.
- Utamakan pesan tentang Islam, kehidupan pemuda, dan ukhuwah bila memang dibahas ustadz. Jangan memaksakan tema yang tidak disampaikan, mengarang dalil, atau menulis kutipan yang belum pasti. Bagian yang belum dipahami diklarifikasi kepada ustadz/pembina.
- Rubrik: **kelengkapan tujuh poin 0–15**, **kesesuaian dengan materi ustadz 0–15**, **kejelasan rangkuman kelompok 0–10**; maksimal **40 Lentera**, tanpa bonus kecepatan atau penilaian tingkat iman. Panitia menyiapkan catatan acuan dari ceramah yang sama.
- Jika ada poin berulang, kurang, atau keliru, panitia memberi catatan revisi selama sesi terbuka. Pembina boleh mengulas rangkuman tanpa mengekspos data pribadi.

### 7.5 Misi 4 — Jembatan Amanah (Pos Strategi)

**Tujuan:** pembagian peran, kreativitas, kejujuran melaporkan hasil, dan saling menguatkan saat menjalankan amanah. Durasi **15 menit**.

**Alat tiap kelompok:** tepat **dua lembar kertas A4 sejenis**, dua penyangga rendah dan stabil (misalnya tumpukan buku), serta koin sejenis untuk pengujian. Tidak memakai sedotan, selotip, lem, atau penguat tambahan. Panitia menyamakan kertas, jenis/jumlah persediaan koin, penyangga, dan jarak sebelum sesi melalui simulasi. Acuan celah awal **15 cm**; jika diubah hasil simulasi, berlaku sama untuk semua kelompok dan diumumkan sebelum mulai.

1. Bagi peran perancang, pelipat/perakit, penguji, dan pencatat. Peserta dapat menjadi perancang atau pengarah sesuai kemampuan.
2. Pasang penyangga di meja stabil, tanpa penyangga tambahan di tengah. Kedua kertas harus cukup panjang untuk bertumpu pada kedua ujung.
3. **Kertas pertama tetap rata sebagai alas** yang melintasi celah. **Kertas kedua dilipat bolak-balik menjadi zigzag/akordeon dan diletakkan di atas alas**. Arah lipatan memanjang melintasi celah; kedua ujung zigzag juga bertumpu pada penyangga.
4. Letakkan koin satu per satu secara seimbang di bagian tengah atas jembatan. Lepas tangan dan tunggu **10 detik** setiap penambahan sebelum memasang koin berikutnya. Catat jumlah koin terakhir yang bertahan penuh 10 detik.
5. Hentikan pengujian saat jembatan melendut menyentuh meja atau koin jatuh. Jangan menahan kertas dengan tangan. Jika semua persediaan koin bertahan, catat batas persediaan, bukan mengklaim beban maksimum. Boleh merapikan lipatan dan mencoba lagi selama sesi terbuka.
6. Kirim hasil melalui aplikasi, lalu rapikan alat dan kumpulkan seluruh koin. Tidak ada unggahan foto wajib atau kewajiban membawa hasil ke petugas.

**Format laporan:** `Dua kertas: alas rata + zigzag ...; Celah ... cm; Peran ...; Percobaan ... kali; Koin bertahan 10 detik ... buah; Strategi/perbaikan dan pelajaran amanah ...`.

**Inti pembelajaran:** lipatan zigzag membuat bentuk kertas lebih kaku sehingga membantu jembatan menahan beban; lembar rata menjadi alas bagi zigzag. Hasil tetap bergantung pada lipatan dan pemasangan, sehingga dicatat apa adanya. Hubungkan dengan saling mendukung dan menjalankan peran dalam ukhuwah sebagai refleksi, tanpa menganggap eksperimen sebagai dalil agama.

Rubrik: memenuhi uji fungsi **0–20**, pembagian peran **0–10**, penjelasan strategi **0–10**; maksimal **40 Lentera**. Acuan fungsi: 0 belum ada uji, 10 rancangan dua kertas sudah diuji tetapi belum menahan satu koin 10 detik, 20 menahan minimal satu koin 10 detik. Banyaknya koin merupakan catatan eksperimen, tanpa bonus skor. Panitia memeriksa laporan; hasil yang belum berhasil tetap dapat dilaporkan dengan jujur dan diberi masukan.

### 7.6 Misi 5 — Kebaikan yang Menggerakkan (Pos Kepedulian)

**Tujuan:** khidmah, kepedulian pemuda terhadap tempat bersama, dan kerja sama dalam kebaikan. Durasi **10–15 menit**. Panitia menyiapkan sapu, pengki, pel, lap, kantong sampah, dan sarung tangan sesuai kebutuhan.

Enam pilihan tugas berikut tersedia **satu set per acara**, bukan satu set per kelompok:

| Pilihan area | Lingkup kegiatan |
|---|---|
| Aula majlis + kamar mandi dalam aula | Sapu/rapikan aula; bersihkan kamar mandi dengan alat terpisah. |
| Halaman samping | Kumpulkan sampah ringan dan buang ke tempat yang ditentukan. |
| Area dapur | Sapu, lap permukaan yang diizinkan, dan rapikan peralatan ringan; hindari kompor panas, gas, serta peralatan listrik. |
| Depan asrama + tangga | Sapu dan rapikan area, bersihkan tangga tanpa menghalangi jalur lewat. |
| Toilet luar + bawah tangga | Bersihkan toilet dan rapikan bawah tangga; gunakan alat toilet terpisah. |
| Ruang tamu depan + ruang atas | Sapu, lap, serta rapikan perlengkapan ringan di ruang yang diizinkan. |

1. Setelah menekan **Mulai misi**, kelompok memilih tugas yang masih tersedia dan menekan **Ambil tugas ini**. Satu tugas hanya boleh diklaim satu kelompok; jika sudah diambil, pilih area lain.
2. Bagi pekerjaan sesuai kemampuan. Peran ringan seperti mencatat kondisi, mengelola perlengkapan, atau memeriksa kerapian tetap setara.
3. Minta izin sebelum masuk area yang sedang digunakan. Jaga adab di majlis, privasi kamar mandi, dan kenyamanan penghuni.
4. Gunakan sarung tangan untuk toilet; pisahkan alat toilet dari dapur/majlis, jangan mencampur cairan pembersih, jangan menyentuh benda tajam atau mengangkat beban berat. Jaga tangga aman dilalui, keringkan lantai licin, dan cuci tangan setelah selesai. Laporkan bahaya kepada panitia.
5. Operator mengirim `Tugas ...; Yang kami lakukan ...; Pembagian peran ...; Sebelum ...; Sesudah ...` melalui aplikasi, maksimal 1.000 karakter. Foto orang yang dibantu/pengguna toilet tidak diminta.
6. Panitia memeriksa hasil yang dilaporkan dan dapat mengecek area bila perlu. Sesudah disetujui, nilai **30 Lentera**. Jika tugas lebih berat dari waktu tersedia, panitia membatasi bagian yang setara sebelum dikerjakan. Tidak ada bonus berdasarkan tingkat kotor area.

Jika kelompok lebih dari enam atau seluruh tugas sudah diklaim, panitia menambah tugas pada **bagian area yang belum dialokasikan**, dengan batas jelas dan nilai sama. Jangan membuat duplikat tugas yang mengarahkan dua kelompok membersihkan area yang sama.

### 7.7 Urutan sesi dan peran

Lima misi mengikuti tab sesi berurutan **1 → 2 → 3 → 4 → 5**. Misi 3 merangkum ceramah ustadz setelah kajian selesai. Sesi berikutnya dibuka manual setelah panitia mengakhiri sesi sebelumnya untuk seluruh acara. Panitia dapat menyiapkan beberapa meja jembatan dan membagi enam area kebersihan agar kelompok bekerja paralel tanpa tumpang tindih.

Navigator, penjaga waktu, pencatat, dan penyambung suara berganti tiap misi. Anggota lebih dari empat berbagi atau mendampingi peran. Operator aplikasi dapat tetap satu orang; pencatat bergilir menyusun isi jawabannya. Pendamping membantu bila diminta atau ada kendala alat/keselamatan; penilaian dilakukan dari kiriman di aplikasi.

### 7.8 Puzzle penutup — Semua Potongan Berarti

Setiap tim yang menyelesaikan perjalanan menerima satu fragmen pesan; fragmen tidak berupa poin tambahan. Dua perwakilan membawa fragmen ke depan, anggota lain membantu membaca petunjuk. Jika sebuah tim belum selesai atau absen, fasilitator menyediakan fragmen cadangan agar penutup tidak menyandera seluruh acara.

Pesan contoh: **Langkah kecil terasa lebih ringan ketika dijalani bersama.** Setelah tersusun, admin menandai puzzle selesai. Jika target energi tercapai, status menjadi `ready`; Kapsul Fajar tetap dibuka admin saat sesi penutup pagi. Admin dapat membuka lebih awal/override dengan alasan tercatat apabila ada perubahan acara.

### 7.9 Muhasabah, malam, dan pagi

Mode hening menyembunyikan kompetisi dan membekukan interaksi permainan. Surat untuk Diriku opsional dan privat: syukur, perbaikan, langkah kecil. Tidak disimpan pada perangkat kelompok. Peserta tanpa perangkat dapat menulis di kertas pribadi.

Pagi: kelompok memilih satu bekal kebiasaan realistis tanpa poin. Panitia memberi apresiasi berdasarkan pengamatan konkret: kompak, kreatif, suportif, dan kontribusi. Hindari label yang merendahkan tim lain.

### 7.10 Kapsul Fajar

Admin membuka kartu nama peserta/kelompok, badge keikutsertaan, dan pesan panitia. Foto hanya muncul jika sudah dimoderasi dan sesuai izin publikasi. Surat pribadi tersedia hanya pada akun penulis. Survei tiga pertanyaan bersifat opsional dan tidak mengunci kenangan. Peserta tidak otomatis dimasukkan grup atau membagikan nomor HP ke peserta lain.

## 8. Aturan skor dan target

| Misi | Maksimum per kelompok |
|---|---:|
| 1 — Kesamaan | 30 |
| 2 — Pesan Terpisah | 50 |
| 3 — Tujuh Poin Ilmu | 40 |
| 4 — Jembatan Amanah | 40 |
| 5 — Kebaikan | 30 |
| Total | 190 |

Tidak ada bonus tersembunyi. Target awal bersama = pembulatan ke atas dari 70% × 190 × jumlah kelompok aktif saat permainan dimulai. Contoh enam kelompok: 798 dari 1.140 poin. Nilai ini merupakan rancangan awal untuk diuji dalam simulasi.

Skor hanya berubah setelah validasi server. Satu penugasan menghasilkan satu penyelesaian efektif. Koreksi menggunakan transaksi selisih dan alasan, tidak menghapus sejarah. Peringkat opsional hanya muncul saat jeda; nilai sama mendapat posisi sama, tanpa penentu berdasarkan kecepatan. Penutup utama tetap menekankan progres bersama.

## 9. State dan kondisi khusus

```mermaid
stateDiagram-v2
    [*] --> Locked
    Locked --> Available: sesi dan slot dibuka
    Available --> InProgress: mulai oleh operator/petugas
    InProgress --> Submitted: kirim jawaban
    Submitted --> RevisionRequested: perlu perbaikan
    RevisionRequested --> InProgress: revisi sebelum batas waktu
    Submitted --> Completed: validasi
    Available --> Expired: slot berakhir
    InProgress --> Expired: slot berakhir
    RevisionRequested --> Expired: slot berakhir
```

Kiriman yang diterima server sebelum batas waktu boleh dinilai setelah slot tutup. Ditolak validasi berarti `revision_requested`, bukan kehilangan poin. Setelah kedaluwarsa, admin dapat membuka ulang dengan alasan. Pembatalan dan koreksi penyelesaian adalah aksi admin terpisah yang tercatat.

| Kondisi | Tindakan |
|---|---|
| Internet putus | Jadwal cache tetap terbaca; draf disimpan hanya pada perangkat tepercaya; petugas gunakan lembar cadangan |
| Jawaban terkirim berulang | Server mengembalikan hasil permintaan pertama; poin tidak berganda |
| Draf baru tersinkron setelah slot tutup | Jangan anggap waktu lokal sebagai bukti; admin rekonsiliasi catatan petugas |
| Mode hening di tengah misi | Bekukan waktu tersisa; saat lanjut, server memperpanjang deadline sebesar durasi jeda |
| Waktu pos habis | Hentikan aktivitas, simpan kiriman yang telah diterima; pindah sesuai arahan petugas |
| Peserta terlambat | Check-in, panitia tentukan kelompok; tak perlu mengulang semua misi |
| Peserta pulang/istirahat | Tandai tidak aktif; tanpa penalti personal; fasilitator sesuaikan tugas |
| Kelompok kekurangan anggota | Panitia gabung/ubah tugas; riwayat dan penyesuaian skor dicatat sebelum lanjut |
| QR bocor | QR bukan bukti hadir fisik; validasi petugas tetap diperlukan; token dapat diputar |
| Fasilitator salah nilai | Admin koreksi dengan alasan, nama pelaku, dan waktu |
| Sesi HP hilang | Pulihkan dengan kode pribadi atau verifikasi langsung panitia; cabut binding lama |

## 10. Batas MVP dan kriteria penerimaan

MVP: registrasi kondisional, tiket/check-in, kelompok, operator, agenda, lima misi berurutan, validasi, ledger skor, mode hening, proyektor agregat, puzzle penutup, kapsul dasar, dan survei.

Tahap berikutnya: Paspor Ukhuwah lintas kelompok, pertanyaan termoderasi, surat pribadi digital, dan galeri foto. Kapsul MVP tetap berjalan tanpa fitur ini. Tidak ada chat bebas, pembayaran, verifikasi OTP, atau pengiriman pesan otomatis pada MVP.

Acara siap disimulasikan jika:

- Peserta kuliah sekaligus bekerja bisa mengisi kedua bagian; peserta nonkeduanya tetap bisa daftar.
- Data privat tidak muncul pada perangkat peserta lain/proyektor.
- Peserta tanpa HP dapat ikut seluruh misi inti.
- Dua petugas tidak dapat memberi poin ganda untuk penugasan yang sama.
- Pause/resume mempertahankan sisa waktu, termasuk setelah halaman dimuat ulang.
- Misi fisik tetap dapat dicatat dan direkonsiliasi ketika koneksi terputus.
- Admin dapat menutup perjalanan tanpa bergantung pada satu kelompok yang absen.
- Seluruh materi sahabat dan alat permainan telah ditinjau pembina/panitia.

## Tambahan: kuis pribadi dan pengumuman akhir

- Peserta yang sudah daftar bisa memilih tema kuis dari tiketnya tanpa OTP atau check-in terlebih dahulu.
- Teks soal muncul setelah **Mulai soal · 10 detik**. Waktu dihitung server, tetap berjalan saat refresh/pindah halaman, dan hanya satu soal bisa berjalan tiap peserta. Benar +10 poin; salah atau kehabisan waktu 0. Tiap soal hanya bisa mendapat skor sekali.
- Urutan soal per tema dan pilihan jawaban diacak untuk tiap peserta, lalu dipertahankan saat refresh atau pemulihan tiket. Peserta mendapat kumpulan soal yang sama; yang berbeda urutannya. Penilaian tetap mengikuti jawaban yang benar, bukan huruf pilihan peserta lain.
- Skor pribadi tetap diperbarui saat bermain, tetapi peserta hanya melihat status jawaban tersimpan atau waktu habis. Kunci, penanda benar/salah per soal, dan pembahasan baru dibuka bersama setelah admin menutup kuis dan mengumumkan hasil akhir. Menyelesaikan tema atau melewati deadline tidak membuka pembahasan lebih awal.
- Kuis berhenti per kelompok selama sesi misi aktif. Setelah misinya disetujui panitia, anggota kelompok boleh kuis dengan sisa waktu. Sebelum sesi dibuka atau setelah sesi diakhiri/habis, kuis tersedia kembali. Mode hening juga menghentikan kuis. Soal yang sudah terbuka tidak mendapat waktu tambahan.
- Peringkat 10 besar memakai skor kuis, terpisah dari Lentera Kebersamaan. Proyektor hanya menampilkan nama panggilan dan poin.
- Menjelang penutup, admin menyembunyikan peringkat. Memulai puzzle penutup juga menyembunyikannya otomatis. Kuis bisa tetap berjalan setelah misi selesai, tanpa memperlihatkan perubahan peringkat.
- Saat pengumuman akhir, admin menutup kuis dan mengumumkan peringkat. Skor baru tidak lagi diterima dan peringkat akhir disimpan tetap. Gunakan tampilan **Kuis 10 besar** pada proyektor untuk pengumuman.
- Admin membuat tema, soal pilihan ganda, kunci, pembahasan, dan sumber. Tema/soal dapat disembunyikan. Isi soal yang sudah dibuka peserta dikunci.

Detail alur, aturan jeda, dan pengumuman: [Kuis pribadi](./KUIS-PRIBADI.md).


## Pembaruan alur sesi dan penutupan

Lima sesi memakai tab berurutan untuk peserta dan panitia. Sesi berikutnya terbuka setelah panitia mengakhiri tahap sebelumnya untuk seluruh acara. Persetujuan jawaban hanya menyelesaikan misi kelompok dan membuka kuis pengisi waktu; persetujuan tidak memajukan rundown acara.

Panitia memilih tab sesi, mengatur durasi, lalu menekan **Mulai sesi**. **Selesaikan misi & tambah Lentera** menyetujui jawaban dan membuka jeda kuis bagi seluruh anggota kelompok itu. **Akhiri sesi** menutup tahap untuk seluruh kelompok di acara itu, tanpa nilai atau completion otomatis. Panitia membuka sesi berikutnya secara manual. **Hentikan waktu pengerjaan** hanya menghentikan kiriman satu kelompok dan tidak membuka tahap berikutnya.

Saat jeda, peserta juga dapat mengikuti Tantangan Kenalan. Menjelang pengumuman, peringkat kuis dan kenalan disembunyikan bersama. Setelah peringkat akhir diumumkan dan Kapsul Fajar dibuka, peserta mendapatkan Buku Kenangan privat yang bisa disimpan lewat cetak ke PDF. Lihat [panduan Buku Kenangan](BUKU-KENANGAN.md).


Misi 1 juga menjadi waktu persiapan foto profil masing-masing dan foto kelompok oleh pengirim jawaban. Foto tidak menjadi syarat poin. Peserta terlambat dapat melengkapi foto lewat tiket dan memperbarui foto bersama melalui operator kelompok/panitia. Setelah penutupan, foto terbaru dipakai dalam Buku Kenangan PDF dan kartu Story 9:16. Lihat [panduan](BUKU-KENANGAN.md). Kuis memakai [trivia berujukan](BANK-TRIVIA.md) dalam lima tema yang tetap.


## Cek pemahaman setelah sesi

Panitia menyiapkan kuis wajib dari tema yang sesuai materi kajian, memilih soal yang telah dibahas atau mengambil acak dari bank. Draf belum terlihat peserta. Setelah kajian selesai, buka kuis untuk peserta; peserta terlambat tetap mendapat tugas sesi yang dibuka. Pantau jumlah soal dicoba, jawaban dikirim, dan nilai. Tutup sesi tanpa memberi penyelesaian otomatis kepada peserta yang belum mengerjakan. Hasil pembahasan baru dibuka saat pengumuman akhir. Trivia bebas tetap tersedia sesuai jeda misi, tanpa kuota soal tiap tema.


## Pembaruan: sesi selesai dan misi mandiri

Status sesi dipisahkan dari penilaian kelompok. Migrasi 027 menambahkan `game_sessions` per acara. Akhiri sesi menandai tahap acara dan `session_ended_at` seluruh assignment terkait, tanpa completion atau skor otomatis. Tahap berikutnya menunggu pembukaan manual. Persetujuan kelompok lebih awal tetap memberi jeda kuis, tetapi tidak membuka tahap acara berikutnya. Ketentuan teknis dan bukti uji ada pada [tindak lanjut review](TINDAK-LANJUT-REVIEW-2026-12-06.md).

Panduan mandiri tersedia di masing-masing tab. Misi 2 menggunakan empat kartu digital dan mengizinkan koreksi lebih dari tiga kali tanpa pendamping wajib. Misi 3 berisi tujuh poin ceramah ustadz; Misi 4 memakai dua kertas (alas rata + zigzag) dan uji koin 10 detik; Misi 5 menyediakan enam area kebersihan satu set per acara. Penilaian dilakukan dari hasil yang dikirim di aplikasi, bukan penyerahan kertas atau kewajiban datang ke petugas. Alat fisik untuk Misi 4 disiapkan sebelum sesi; pendamping membantu hanya ketika diperlukan.


## Pembaruan materi misi — 7 Desember 2026

Migrasi `035` menerapkan materi Misi 2–5 untuk acara baru dan misi lama yang belum memiliki kiriman. Misi yang sudah memiliki kiriman dipertahankan sebagai riwayat agar jawaban dan penilaian lama tidak berubah makna. Batas nilai tetap 50/40/40/30; total lima misi tetap 190 Lentera. Kunci teknis rubrik Misi 3 dipertahankan untuk kompatibilitas, dengan label baru sesuai rangkuman ceramah. Tugas bawaan lama yang belum diklaim diganti enam area; tugas yang sudah diklaim dan tugas buatan panitia dipertahankan. Penugasan beberapa kelompok tidak menggandakan enam tugas bawaan.
