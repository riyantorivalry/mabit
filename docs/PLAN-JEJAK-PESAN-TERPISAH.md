# Jejak Pesan Terpisah · Misi 5 pagi

Kelompok berjalan melalui empat pos, menerima satu petunjuk di tiap pos, lalu kembali ke majlis untuk menyusun pesan. Satu HP operator menampilkan posisi kelompok. Petunjuk terbuka otomatis dari GPS. Panitia mengatur rute serta memantau progres dari majlis.

## Rundown

| WIB         | Kegiatan                                                              |
| ----------- | --------------------------------------------------------------------- |
| 19.30–19.45 | Misi 1 · Kita Punya Kesamaan                                          |
| 19.45–20.00 | Jeda dan persiapan sambungan Kajian MTA Pusat                         |
| 20.00–22.00 | Kajian MTA Pusat                                                      |
| 22.00–22.20 | Misi 2 · Tujuh Poin Ilmu                                              |
| 22.20–22.35 | Kuis individu                                                         |
| 22.35–22.50 | Misi 3 · Jembatan Amanah                                              |
| 05.00–05.20 | Nasihat pagi dan refleksi                                             |
| 05.20–05.35 | Misi 4 · Kebaikan yang Menggerakkan                                   |
| 05.35–06.05 | Misi 5 · Jejak Pesan Terpisah                                         |
| 06.05–06.30 | Minum, merapikan diri, dan rekap nilai                                |
| 06.30–07.15 | Pengumuman hasil, Pesan & Kartu Kenangan, dan penutup sesuai proposal |

Agenda kustom tetap dikelola panitia dari **Susunan acara**. Jika acara memakai slot sarapan dan penutup sampai 07.45, kegiatan setelah 06.30 bisa mengikuti jadwal acara itu. Acara yang sudah memulai permainan menyimpan urutan dan hasil yang dipakai saat itu.

## Penyiapan rute

1. Di **Pengaturan → Pos Misi 5**, siapkan pos utama kapan saja sebelum sesi dibuka. Tentukan Pos 1–4 dan titik finis di majlis. Setiap titik punya nama, koordinat, radius, dan petunjuk lokasi.
2. Klik peta untuk menempatkan titik atau isi lintang dan bujur. Peta menampilkan penanda pos dan titik finis. Kelompok bebas memilih jalan untuk mencapai pos aktif.
3. Mulai uji radius sekitar 25–40 meter. Ukur dengan Android dan iPhone. Pilih titik yang mudah dicapai dan tersedia tempat untuk berhenti membaca pesan.
4. Pilih kelompok untuk membuat pos khusus dari pos utama. Ubah titik yang diperlukan dan simpan. Kelompok tanpa pos khusus mendapat pos utama. Untuk menghapus pos khusus, pilih **Pakai kembali pos utama**.
5. Simpan pos utama sebelum membuka Misi 5. Saat sesi dibuka, pengaturan pos dikunci. Pantau jumlah kartu dan status kembali ke majlis di **Kegiatan → Misi & Lentera → Progres Jejak Pesan Terpisah**.

Pada panel progres, admin acara bisa melihat posisi terbaru HP operator setiap kelompok, pos tujuan, dan waktu pembaruan dalam WIB. Operator mengirim posisi saat GPS aktif dan layar jelajah terbuka. Lokasi yang tidak diperbarui lebih dari 20 detik ditandai abu-abu. Aplikasi menyimpan satu posisi terbaru per kelompok selama misi, tanpa riwayat perjalanan.

## Alur kelompok

1. Operator yang sudah check-in memulai misi dan menekan **Aktifkan GPS**. Anggota lain bisa mengikuti progres di aplikasi masing-masing.
2. Pos aktif disorot pada peta. Saat dua pembacaan GPS baru yang cukup akurat berada dalam radius pos aktif, server mencatat pos tersebut dan aplikasi membuka pesan. Dengan layar jelajah tetap terbuka, proses berjalan otomatis.
3. Kartu didapat dalam urutan **Dengar, Bergerak, Sambut, Sepakati**. Isi tiap kartu membantu kelompok menyimpulkan urutan pesan saat finis.
4. Setelah kartu keempat, peserta diarahkan kembali ke majlis. Pembacaan GPS di titik majlis membuka puzzle. Kelompok menyusun **Sambut → Dengar → Sepakati → Bergerak**. Jika belum tepat, operator bisa mencoba lagi.
5. Penyelesaian memberi **50 Lentera**. Saat panitia mengakhiri sesi, kelompok yang sudah menemukan sebagian kartu menerima **10 Lentera per kartu**. Penyimpanan ulang atau dua HP operator yang mengirim bersamaan tidak menggandakan nilai.

## Implementasi

- **React + MapLibre GL JS + OpenFreeMap.** Peta dasar memakai OpenFreeMap. Aplikasi menampilkan posisi HP dan status pos sebagai lapisan tersendiri. Daftar petunjuk tetap bisa dibaca jika peta dasar gagal dimuat. [OpenFreeMap Quick Start](https://openfreemap.org/quick_start/)
- **GPS di browser.** Izin lokasi diberikan saat operator mengaktifkan GPS di halaman HTTPS. Lokasi dipantau selama layar jelajah aktif. Permintaan ke server dikirim saat HP mendekati pos; database menyimpan kunjungan yang diterima, metode validasi, dan waktu. [Geolocation watchPosition](https://developer.mozilla.org/en-US/docs/Web/API/Geolocation/watchPosition)
- **Supabase.** RPC memeriksa pengirim kelompok, acara aktif, status sesi, urutan pos, jarak, akurasi, dan kebaruan kedua pembacaan. Pesan dikirim setelah kunjungan tercatat. Penyelesaian menggunakan tabel skor, penilaian, dan riwayat Lentera yang sudah dipakai misi lain.
- **Bantuan di majlis.** Bila pembacaan GPS atau jaringan bermasalah, aplikasi memberi petunjuk teks. Admin bisa mencatat pos aktif kelompok dengan alasan setelah memeriksa situasinya. Panitia tidak perlu standby di pos.

## Skenario penerimaan

- Panitia menyimpan rute, melihatnya kembali, dan membuka Misi 5 setelah empat misi sebelumnya selesai.
- Kelompok melihat titik aktif, mendapat empat pesan otomatis secara berurutan, lalu mendapat puzzle hanya setelah tiba kembali di majlis.
- Lokasi jauh, data lama, akurasi rendah, dan pos di luar urutan tidak membuka pesan. Pemuatan ulang dan perubahan operator mempertahankan progres kelompok.
- Puzzle yang benar menambah 50 Lentera satu kali. Pengakhiran lebih awal mencatat kartu yang telah sah. Peserta yang selesai kembali bisa mengambil kuis selama aturan acara mengizinkan.
- Uji lapangan pada kedua jenis HP mencakup izin lokasi ditolak, sambungan putus, penanda yang membingungkan, dan waktu satu putaran.
