# Tantangan Kenalan dan Buku Kenangan

## Buat peserta

1. Dari tiket, buka **Ikut Tantangan Kenalan**. Bagikan **kode kenalan K-ABC123** dan nama panggilanmu ke teman yang baru dikenal. Kode ini berbeda dari kode tiket pribadi; kode tiket jangan dibagikan.
2. Ngobrol langsung, lalu isi kode dan nama panggilan teman, asal kota/komunitas, hobi, hal yang disukai, dan hal yang tidak disukai. Centang bahwa kalian sudah mengobrol dan temanmu setuju dicatat. Cukup cerita ringan yang mau dia bagikan.
3. Orang yang sama dihitung sekali. Tidak bisa mencatat diri sendiri. Temanmu boleh mencatat perkenalannya denganmu lewat akunnya sendiri.
4. Jumlah kenalan dan 10 besar terlihat di halaman tantangan peserta dan dashboard panitia. Catatan lengkap hanya bisa dibaca pemilik catatan. Saat peringkat disembunyikan, papan kenalan ikut disembunyikan; jumlah kenalanmu sendiri tetap tampil.
5. Tantangan mengikuti waktu jeda kuis: tersedia saat kelompokmu tidak sedang menjalankan sesi misi, termasuk setelah panitia menyetujui misi kelompokmu. Mode hening dan penutupan kuis menghentikan pengiriman baru.

## Menyiapkan buku

Dari tiket, buka **Buku Kenangan & foto pribadiku**, lalu **Siapkan foto untuk bukumu**. Foto dapat disiapkan sebelum acara berakhir:

- Satu foto pribadi; unggahan baru mengganti foto sebelumnya.
- Maksimal empat foto kegiatan pribadi, masing-masing boleh diberi cerita singkat.
- JPG, PNG, atau WebP maksimal 12 MB per berkas. Aplikasi memperkecil foto otomatis.

Buku lengkap terbuka setelah **Kapsul Fajar dibuka** dan **peringkat akhir diumumkan**. Isinya nama dan foto pribadi, peringkat kuis, peringkat kenalan, peringkat dan foto kelompok, foto kegiatan, uraian kegiatan, makna acara, serta catatan teman baru. Belum ikut kuis atau belum punya kelompok ditampilkan dengan keterangan yang sesuai, tanpa membuat peringkat palsu.

Peringkat di buku disimpan saat pengumuman akhir. Penambahan foto atau perubahan cerita setelahnya tidak mengubah peringkat tersebut. Skor kuis dan kenalan tidak menambah Lentera Kebersamaan.

## Buat panitia

Tab **Kenalan** menampilkan papan jumlah kenalan, tanpa membuka catatan pribadi. Tab **Buku Kenangan** menyediakan:

- Pesan pembuka, uraian kegiatan, dan makna yang ingin dibawa pulang.
- Unggah foto pribadi/kegiatan untuk peserta tertentu.
- Satu foto untuk tiap kelompok, serta maksimal enam foto kegiatan bersama.
- Hapus foto yang keliru sebelum dibagikan dalam buku.

Album pribadi peserta lain tidak ikut masuk ke bukumu. Foto profil teman terlihat di layar catatan kenalan setelah kamu mencatat perkenalan dengannya. Foto kelompok hanya masuk ke buku anggota kelompok tersebut; foto kegiatan bersama masuk ke buku peserta acara. Pakai foto yang memang boleh dibagikan kepada peserta.

## Foto saat Misi 1 dan peserta terlambat

Di tab **Misi 1**, setiap peserta menyiapkan foto profilnya, sementara pengirim jawaban mengunggah foto kelompok. Foto tidak menambah poin dan bukan syarat kelulusan misi. Ada dua sumber: **Pilih dari file / galeri** atau **Foto langsung**. Pada HP yang mendukung, pilihan kedua membuka kamera selfie untuk foto pribadi dan kamera belakang untuk foto kelompok. Browser lain dapat menampilkan pemilih berkas.

Peserta yang datang di tengah acara tetap bisa membuka **Foto profil & foto kelompok** di tiket atau menyiapkan foto lewat Buku Kenangan. Tidak perlu mengulang Misi 1. Setelah anggota baru bergabung, pengirim jawaban atau admin mengganti foto kelompok agar semua anggota ikut terfoto. Hanya satu foto terbaru disimpan untuk kelompok; semua anggota mendapat pembaruan saat halaman diperbarui, biasanya dalam 15 detik. Bila sudah mengunduh PDF atau Story sebelumnya, buat ulang agar foto terbaru ikut masuk.

## Frame Story WA dan IG

Setelah buku dibuka, bagian **Bawa pulang ceritanya** membuat gambar PNG 1080 × 1920 dengan frame polaroid, warna fajar, foto utama, foto profil, pencapaian pribadi/kelompok, dan identitas Mabit Pemuda MTA Cabang Depok, DIY. Pilih foto dan salah satu kalimat:

- Datang bawa nama. Pulang bawa saudara.
- Semalam bersama. Ceritanya selamanya.
- Satu malam. Banyak cerita baik.

Tekan **Buat kartu Story**, periksa pratinjau, lalu **Simpan gambar Story**. Unggah gambar itu lewat Status WA atau Story IG. **Bagikan gambar** memakai menu berbagi perangkat bila didukung. Aplikasi tidak mengunggah otomatis ke akun sosmed. Nomor HP, kode tiket, dan catatan pribadi teman tidak masuk frame.

## Simpan PDF

Setelah buku terbuka, tekan **Simpan PDF**, pilih **Simpan sebagai PDF** pada jendela cetak browser, lalu simpan. Jika memakai HP, pilihan ini mengikuti menu cetak/bagikan browser. Gunakan browser yang mendukung cetak ke PDF. Tata letak cetak memakai A4 dan menyertakan foto; tombol dan navigasi tidak ikut dicetak.

Ini memakai fitur cetak browser, sehingga bukan unduhan PDF otomatis satu klik. Buku web tetap dapat dibaca tanpa membuat PDF.

## Catatan teknis MVP

Rute peserta: `/e/:slug/friends` dan `/e/:slug/memories`. Migrasi `012` menyimpan kode kenalan, catatan, dan snapshot papan akhir. Migrasi `013` menyimpan pengaturan buku, foto, serta snapshot peringkat lengkap tiap peserta.

Foto dikompresi di browser ke JPEG maksimal 1.200 piksel, lalu disimpan sebagai data URL dalam tabel privat PostgreSQL, maksimal 400 KB per foto. Batas jumlah foto menjaga ukuran respons MVP. Versi ini tidak memerlukan Supabase Storage, termasuk pada setup lokal tanpa layanan Storage. Untuk acara besar, penyimpanan foto sebaiknya dipindahkan ke bucket privat dengan URL bertanda tangan dan pagination; hal itu belum diimplementasikan.

Tabel memakai RLS dan tidak dapat dibaca langsung oleh peserta. RPC memeriksa identitas dan keanggotaan acara. Admin hanya mendapat daftar metadata foto lewat snapshot pengelolaan; buku peserta memuat foto yang boleh dilihat peserta itu saja. Nomor HP, kode tiket pribadi, dan token akun tidak masuk ke buku atau PDF.
