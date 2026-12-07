# Retensi data acara

Penanggung jawab: pengelola aplikasi yang ditunjuk panitia MTA Pemuda Cabang Depok, DIY. Masa simpan database aplikasi: 90 hari setelah `ends_at` acara. Jam akhir disimpan sebagai timestamptz; pergantian WIB tidak mengubah tenggat server.

## Operasi harian

`npm run local:start` menjalankan pengatur akhir acara. Saat mulai dan setiap satu jam, proses ini memanggil `purge_due_events`. Kegagalan dicatat tanpa payload pribadi dan dicoba kembali. Pada hosted, jalankan `scripts/event-clock.mjs` sebagai proses terkelola dengan environment service role, atau jadwalkan RPC service role yang sama. Pantau log dan tabel `retention_runs`; jangan hanya mengandalkan kedaluwarsa tiket.

Pratinjau lokal:

```powershell
npm.cmd run local:retention
```

Jalankan penghapusan acara yang sudah jatuh tempo:

```powershell
npm.cmd run local:retention -- --apply
```

Skrip ini hanya menyambung Supabase lokal. RPC di server menolak acara yang belum melewati 90 hari, masih live, atau tidak memiliki tanggal akhir. Pemanggilan berulang tidak menghapus ulang. Pendaftaran dan permainan tidak dibuka kembali.

## Cakupan penghapusan

Penghapusan mencakup biodata, kontak, foto, binding, kode/tiket, kuis/jawaban/attempt, kenalan/catatan, buku dan ranking beku, kiriman/review/skor misi, kelompok, puzzle, kapsul, survei, push/subscription, serta request dan audit operasional acara. Semua berada dalam satu transaksi; jika satu langkah gagal, seluruh penghapusan batal untuk dicoba kembali.

Identitas anonim hanya dihapus bila tidak dipakai binding atau penugasan acara lain. Akun staf permanen tetap ada. Metadata acara diarsipkan; audit retensi hanya memuat ID acara, waktu, dan jumlah baris tiap kategori, tanpa nama, nomor HP, kode, atau foto. Maintenance yang sama membersihkan bucket rate limit berumur lebih dari dua hari; bucket memakai hash dan jendela waktu per jam.

## Backup dan pemulihan

Kode aplikasi tidak dapat menghapus backup yang berada di akun provider atau perangkat panitia. Sebelum menerima data nyata, pengelola wajib:

1. Mencatat lokasi backup, pemilik akses, rentang acara di dalamnya, tanggal pembuatan, dan tanggal penghapusan. Catatan tidak memuat biodata.
2. Mengatur masa simpan backup agar salinan data acara yang melewati batas tidak terus tersimpan. Gunakan backup terpisah per acara bila kebijakan backup gabungan tidak dapat memenuhi batas tersebut. Salinan unduhan foto/buku peserta berada di perangkat pemiliknya, bukan backup operasional panitia.
3. Menyimpan backup terenkripsi dengan akses terbatas; jangan memasukkan `.env`, akun uji, atau dump ke Git.
4. Merekam bukti penghapusan backup pada provider/perangkat dan penanggung jawabnya. Fitur aplikasi tidak boleh dianggap sebagai bukti bahwa salinan eksternal juga telah dihapus.
5. Saat restore, tutup akses publik, terapkan migrasi terbaru, jalankan penutupan acara dan `purge_due_events`, lalu verifikasi `retention_runs` serta contoh jumlah data sebelum membuka layanan kembali.

Kesiapan backup produksi baru dapat dinyatakan setelah kebijakan pada provider yang benar-benar dipakai telah dikonfigurasi dan uji restore/penghapusan berhasil. Tidak ada konfigurasi provider backup produksi yang dibuat atau diklaim terverifikasi dalam tindak lanjut lokal ini.
