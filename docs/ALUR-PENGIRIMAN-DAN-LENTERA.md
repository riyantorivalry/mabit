# Mengirim jawaban dan mendapatkan Lentera

Jawaban dikirim melalui aplikasi oleh **pengirim jawaban kelompok** yang dipilih panitia. Panitia memeriksa dan memberi nilai melalui dashboard. Foto profil/foto kegiatan tersimpan untuk kenangan; mengunggah foto belum mengirim jawaban misi.

## Peserta: tiga kesamaan Sesi 1

1. Buka acara yang benar, lalu **Misi kelompok → Sesi 1**. Peserta harus sudah check-in dan mendapat kelompok.
2. Perhatikan nama **Pengirim jawaban**. Satu anggota itu yang mengirim; anggota lainnya tetap ikut berdiskusi.
3. Pada bagian **Kirim jawaban lewat aplikasi**, tekan **Mulai misi** lalu **Isi jawaban kelompok**.
4. Isi **Kesamaan 1, Kesamaan 2, Kesamaan 3** dengan tiga kesamaan berbeda, lalu centang anggota yang ikut.
5. Tekan **Kirim jawaban**. Tunggu sampai statusnya **Menunggu dicek**. Tidak perlu menyerahkan jawaban offline ke panitia.

Jika hanya ada foto yang berhasil diunggah, lanjutkan langkah di atas. Foto dan jawaban misi merupakan dua kiriman yang berbeda.

## Panitia: nilai kiriman yang masuk

Buka **Misi & Lentera → Penilaian Lentera**, lalu pilih **Nilai Sesi N** untuk kelompok yang bersangkutan. Cek isi jawaban, isi rubrik jika ada, centang konfirmasi pemeriksaan, lalu tekan **Selesaikan misi & tambah ... Lentera**.

| Sesi | Kiriman lewat aplikasi | Maksimum per kelompok |
|---|---|---:|
| 1 — Kita Punya Kesamaan | Tiga kesamaan + anggota yang ikut | 30 |
| 2 — Pesan Terpisah | Urutan kartu, alasan, keterlibatan anggota, pelajaran ukhuwah | 50 |
| 3 — Tujuh Poin Ilmu | Tujuh poin materi ustadz | 40, sesuai rubrik |
| 4 — Jembatan Amanah | Laporan rancangan, peran, percobaan, dan hasil uji koin | 40, sesuai rubrik |
| 5 — Kebaikan yang Menggerakkan | Klaim area kebersihan + laporan hasil kegiatan | 30 |

Total maksimum: **190 Lentera per kelompok**. Nilai rubrik 0 menghasilkan 0 Lentera. Pengulangan permintaan yang sama tidak menggandakan nilai; koreksi panitia dicatat sebagai selisih pada riwayat.

## Mengakhiri sesi dan membuka kembali sesi

**Akhiri sesi** menutup waktu dan membuka kelayakan tahap berikutnya. Tombol ini tidak membuat jawaban, tidak menyetujui hasil, dan tidak menambah nilai. Kiriman yang sudah masuk tetap dapat dinilai setelah sesi ditutup.

Jika sesi terlanjur ditutup sebelum kiriman masuk:

1. Admin membuka tab sesi tersebut.
2. Atur durasi, isi **Alasan membuka kembali sesi**, lalu tekan **Buka kembali Sesi N untuk kirim jawaban**.
3. Pengirim kelompok kembali mengirim lewat halaman misi. Foto, kiriman sebelumnya, dan nilai yang sudah disetujui tetap tersimpan.
4. Panitia menilai kiriman dan mengakhiri sesi lagi sebelum melanjutkan.

Pembukaan kembali hanya diizinkan pada acara yang masih aktif, di luar mode hening, dan sebelum sesi berikutnya pernah dimulai. Tindakan diaudit. Tidak ada pembukaan kembali otomatis pada acara pengguna.

## Tampilan proyektor

Header menampilkan nomor sesi, status, judul, indikator lima tahap, dan arahan berikutnya. Panel Lentera menunjukkan total bersama, persentase target, sisa menuju target, dan kartu progres tiap kelompok. Maksimum enam kartu tampil per halaman bergilir. Status **Sesi selesai** tidak berarti semua jawaban sudah disetujui.

Waktu pembaruan di kanan bawah memakai jam dan menit WIB, misalnya **06.40 WIB**, tanpa detik. Mode hening, penyembunyian ranking, dan prioritas puzzle/kapsul tetap berlaku.

## Verifikasi pengembangan

- Pengujian database memakai seluruh migrasi, termasuk konten aktivitas terbaru dan pembukaan kembali sesi.
- Sesi 1–5 diuji: menutup sebelum kiriman → pembukaan kembali yang sah → kirim jawaban → tutup → setujui → Lentera 30/50/40/40/30. Percobaan ulang tidak menggandakan nilai.
- Percobaan peserta/nonadmin membuka kembali sesi, alasan terlalu pendek, dan upaya mundur setelah sesi berikutnya dimulai ditolak.
- Browser lokal berhasil mengirim tiga kesamaan melalui form peserta pada sesi yang dibuka kembali, menilai melalui tombol antrean panitia, dan menaikkan Lentera fixture dari 30 ke 60. Data acara peserta sebenarnya tidak diberi nilai otomatis.
- Proyektor diuji dengan 20 kelompok pada 1366×768 serta 1920×1080. Header, panel, enam kartu, dan footer muat tanpa scroll; format pembaruan hanya jam/menit WIB.
