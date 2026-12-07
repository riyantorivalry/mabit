# Kuis wajib setelah kajian atau sesi acara

Kuis wajib dipakai untuk mengecek pemahaman setelah kajian atau memberi challenge setelah sesi tertentu. Kuis ini berbeda dari trivia bebas: ada tugas per sesi dan daftar penyelesaian peserta. Tema tetap mengikuti lima tema acara.

## Langkah panitia

1. Buka dashboard panitia sebagai admin, lalu tab **Kuis wajib**.
2. Isi nama sesi, misalnya **Setelah kajian adab berteman**, lalu pilih tema materi.
3. Pilih **Pilih sesuai materi kajian** dan centang soal yang benar-benar sudah dibahas. Alternatifnya, pilih **Ambil acak dari tema** dan masukkan jumlah soal. Jumlah bisa sampai seluruh soal yang tersedia dalam tema; tidak ada kuota tiga soal.
4. Tambahkan arahan jika perlu, lalu tekan **Siapkan kuis wajib**. Statusnya masih draf dan belum terlihat oleh peserta. Periksa soal melalui **Lihat soal sesi ini**.
5. Setelah kajian selesai, tekan **Buka untuk peserta**. Kuis tampil sebagai tugas di halaman peserta; pengingat dalam aplikasi muncul pada tiket, misi, trivia, dan halaman fitur peserta.
6. Buka **Lihat progres & nilai peserta** untuk memantau jumlah soal yang dicoba, jumlah jawaban yang dikirim, dan nilai pemahaman masing-masing peserta.
7. Setelah waktu pengerjaan sesi dianggap cukup, tekan **Tutup sesi kuis**. Jawaban baru tidak diterima; progres dan nilai tetap tersimpan. Sesi yang ditutup tidak dapat dibuka ulang; siapkan sesi baru jika perlu challenge susulan.

Jumlah soal dalam satu kuis wajib adalah pilihan untuk sesi tersebut, bukan batas bank trivia. Soal disalin saat draf dibuat, sehingga perubahan bank setelahnya tidak mengubah soal yang sudah disiapkan. Untuk mengganti materi, buat draf baru; hindari membuka draf yang keliru.

## Langkah peserta

Buka **Kuis wajib setelah sesi** dari tiket atau **Kuis wajib** pada navigasi. Pilih sesi yang masih perlu dikerjakan, mulai soal, pilih jawaban, dan kirim sebelum 10 detik habis. Lanjutkan sampai seluruh soal selesai.

Urutan soal serta pilihan jawaban diacak dan disimpan per peserta. Refresh, berganti HP dengan memulihkan tiket, atau mengirim ulang permintaan tidak mengulang waktu dan tidak menggandakan nilai. Hanya satu soal boleh berjalan pada satu waktu, termasuk antara trivia bebas dan kuis wajib.

Soal yang kehabisan waktu dihitung **sudah dicoba**, dengan nilai 0. Admin bisa membedakan jumlah soal yang dicoba dari jawaban yang benar-benar dikirim. Status selesai berarti semua soal sudah dicoba, bukan jaminan semua jawaban benar.

Peserta yang datang terlambat otomatis melihat sesi yang sudah dibuka, termasuk yang masih aktif, tanpa mengulang registrasi. Sesi yang ditutup terlihat dengan progres yang tersimpan; peserta terlambat tidak memperoleh penyelesaian atau nilai otomatis.

## Waktu, nilai, dan pembahasan

- Server menentukan deadline 10 detik setiap soal.
- Benar mendapat 10 poin, salah atau waktu habis 0.
- Nilai pemahaman pribadi tampil langsung. Nilai ini dicatat terpisah dari ranking trivia dan Lentera Kebersamaan agar penugasan ulang materi tidak menggandakan skor permainan.
- Kunci, hasil benar/salah per soal, dan pembahasan peserta dibuka bersama saat ranking akhir kuis diumumkan. Admin bisa memeriksanya lebih dahulu.
- Sesi misi kelompok yang masih aktif dan mode hening menjeda izin membuka/mengirim soal. Deadline soal yang sudah dimulai tetap berjalan.
- Pengumuman akhir menutup pengiriman pada semua kuis, termasuk sesi wajib yang belum ditutup manual.
- Tugas wajib dipantau melalui dashboard. Versi ini tidak memblokir misi berikutnya atau Buku Kenangan berdasarkan nilai kelulusan, dan belum memiliki batas nilai lulus.

Pengingat tetap tampil di dalam aplikasi. Push HP juga tersedia setelah peserta mengaktifkan izin, dengan setup HTTPS dan worker pengirim; lihat [panduan push](PUSH-NOTIFIKASI.md).

## Teknis

Rute peserta `/e/:slug/required-quiz`. Migrasi `018` menyediakan tabel privat sesi, salinan soal, pengerjaan peserta, dan percobaan 10 detik; `019` menambah pemilihan soal manual. RLS menutup pembacaan langsung. RPC memeriksa acara, pemilik peserta, admin, urutan waktu, dan versi sesi.

RPC: `get_required_quiz_snapshot`, `manage_required_quiz`, dan `play_required_quiz`. Kedua mode kuis memakai penguncian peserta yang sama untuk mencegah timer paralel. Tidak ada perubahan pada ledger skor trivia atau Lentera.

Uji API lokal memakai acara simulasi tersendiri:

```powershell
node scripts/e2e-required-quiz-local.mjs
```


Pembaruan alur: ketika halaman/sesi kuis wajib dibuka, soal langsung dibuka dan timer dimulai. Sesudah menjawab atau waktu habis, tekan Lanjut saat siap mencoba soal berikutnya. Tidak ada nomor soal atau pilihan loncat nomor.


Pembaruan jeda peserta: hanya soal pertama pada tema/sesi yang belum pernah dicoba dibuka otomatis. Sesudah jawaban tersimpan atau waktu habis, soal berikutnya menunggu tombol **Lanjut**. Selama jeda belum ada percobaan atau timer baru di server; berpindah halaman lalu kembali tetap menunggu Lanjut. Timer soal yang sudah terlanjur dibuka tetap berjalan 10 detik dan tidak dapat diulang melalui refresh. Penomoran soal tetap tidak ditampilkan.
