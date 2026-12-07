# Notifikasi push HP

Peserta membuka tiket atau halaman fitur peserta, membuka **Notifikasi di HP**, lalu menekan **Aktifkan notifikasi HP** dan memberi izin browser. Tidak menggunakan SMS atau OTP. Tombol **Matikan notifikasi** menghentikan langganan perangkat tersebut.

Notifikasi tersedia untuk anggota kelompok saat sesi misi dibuka, peserta saat kuis wajib dibuka, dan peserta yang baru masuk 10 besar trivia. Ranking diberi maksimal satu pemberitahuan per peserta per acara agar tidak berulang setiap jawaban. Pesan misi dan kuis yang sudah ditutup, peserta nonaktif, serta langganan yang dimatikan tidak dikirim lagi.

## Menjalankan lokal

```powershell
node node_modules/supabase/dist/supabase.js migration up
node scripts/setup-push-local.mjs
node node_modules/supabase/dist/supabase.js functions serve --env-file supabase/.env.local
```

Di terminal terpisah:

```powershell
node scripts/push-worker.mjs --local
```

`npm run local:start` juga menyiapkan kunci dan menjalankan worker. Kunci privat tersimpan dalam `.env.push` yang diabaikan Git. Kunci publik dimasukkan ke `.env.local`; restart Vite jika pengaturannya baru dibuat. Worker lokal saat ini sudah dijalankan untuk pengembangan.

Browser desktop boleh menguji lewat localhost. Untuk HP sungguhan, buka aplikasi melalui **HTTPS**, gunakan alamat Supabase yang dapat diakses HP, dan arahkan `PUSH_RESOLVE_URL` ke URL HTTPS Edge Function yang dapat diakses perangkat. Alamat `127.0.0.1` pada HP menunjuk ke HP tersebut, bukan komputer pengembangan.

Pada iPhone/iPad, tambahkan web app ke Home Screen dan buka dari ikon tersebut, lalu aktifkan izin notifikasi. Dukungan Web Push Home Screen tersedia mulai iOS/iPadOS 16.4. [Dokumentasi WebKit](https://webkit.org/blog/13878/web-push-for-web-apps-on-ios-and-ipados/).

## Deploy

1. Terapkan migrasi `020` dan `021`, lalu deploy fungsi `push-message` dengan `verify_jwt=false` sesuai config. Fungsi ini memakai tiket acak terbatas, bukan sesi login peserta.
2. Atur `VITE_PUSH_PUBLIC_KEY` pada build frontend dan sajikan aplikasi lewat HTTPS, termasuk `push-sw.js` dan manifest.
3. Pada proses Node server yang terus berjalan, atur `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `PUSH_PUBLIC_KEY`, `PUSH_PRIVATE_KEY`, `PUSH_SUBJECT` (URL situs acara atau mailto pengelola), dan `PUSH_RESOLVE_URL` (`https://<project>.supabase.co/functions/v1/push-message`). Jalankan `node scripts/push-worker.mjs`. Alternatifnya gunakan penjadwal untuk `node scripts/push-worker.mjs --once`.
4. Kunci publik/privat harus sepasang dan sama dengan frontend. Kunci privat serta service role hanya berada pada worker, tidak boleh menjadi variabel `VITE_`.

## Ranking tersembunyi

Server tidak membuat notifikasi ranking saat ranking tersembunyi atau mode hening. Worker memeriksa ulang sebelum mengirim. Payload push hanya berisi tiket acak, tanpa teks ranking atau nama peserta. Saat push tiba, service worker mengambil isi pesan melalui Edge Function yang memeriksa ulang status ranking, versi visibilitas, keanggotaan 10 besar, izin langganan, dan umur pesan. Pesan ranking lama tetap batal walaupun ranking kemudian dibuka lagi.

Pesan yang sudah tampil sebelum panitia menyembunyikan ranking tidak dapat ditarik kembali dari semua HP. Pemeriksaan terakhir dan tampilan notifikasi juga bukan satu transaksi lintas perangkat; perubahan tepat setelah pemeriksaan memiliki jeda jaringan kecil. Tidak ada angka peringkat atau skor yang disertakan dalam payload push.

Antrean memakai klaim dan retry, maksimal lima percobaan; notifikasi kedaluwarsa setelah lima menit. Pengiriman provider memiliki TTL 60 detik. Langganan dengan respons 404/410 dinonaktifkan. Gangguan jaringan, izin browser, mode fokus, dan penghematan baterai dapat menunda atau menggagalkan tampilnya notifikasi. Push bukan satu-satunya penanda pergantian sesi; tampilan aplikasi tetap mengikuti server.

Tes server dan service worker mencakup ranking tersembunyi, tiket salah, penutupan sesi, anggota kelompok, dan langganan nonaktif. Pengujian notifikasi pada HP fisik membutuhkan izin pada perangkat dan URL HTTPS; itu tidak dapat digantikan oleh tes antrean lokal.
