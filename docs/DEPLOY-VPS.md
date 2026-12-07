# Deploy Jejak Sahabat ke VPS

Domain produksi adalah `man-of-islam.web.id`. Caddy menyajikan frontend dan meneruskan endpoint aplikasi ke Supabase pada domain yang sama. Studio dan akses langsung ke database tersedia melalui loopback VPS. GitHub Actions menguji dan membangun aplikasi, lalu menerbitkan frontend saat workflow dijalankan secara manual dari branch utama.

## Siapkan VPS dan DNS

1. Arahkan record A `man-of-islam.web.id` ke IPv4 VPS. Gunakan record AAAA hanya jika IPv6 VPS juga aktif. Buka TCP 80 dan 443 serta port SSH yang dipakai.
2. Pasang Docker Engine dan Compose 2.24.4 atau lebih baru. Ikuti [instalasi manual Supabase](https://supabase.com/docs/guides/self-hosting/docker#manual-installation) dan buat kredensial produksi sebelum menjalankan stack. Gunakan versi stack dengan layanan `api-gw`, `supavisor`, dan `functions`.
3. Tempatkan checkout aplikasi pada path tetap, misalnya `/opt/mabit`. Pasang Node.js 24 dan jalankan `npm ci` di checkout tersebut untuk memakai versi Supabase CLI dari lockfile. Buat direktori publik `sudo install -d -o mabit-deploy -g mabit-deploy -m 0755 /srv/mabit-web` setelah membuat akun SSH `mabit-deploy`. Akun CI hanya perlu hak tulis di direktori ini.
4. Tambahkan pengaturan berikut ke `.env` Supabase di VPS dan lindungi file tersebut dengan `chmod 600 .env`. Buat nilai HMAC sekali dengan `openssl rand -hex 32` dan simpan bersama backup database.

```dotenv
MABIT_RELEASE_DIR=/opt/mabit
SITE_URL=https://man-of-islam.web.id
SUPABASE_PUBLIC_URL=https://man-of-islam.web.id
API_EXTERNAL_URL=https://man-of-islam.web.id
FUNCTIONS_VERIFY_JWT=false
REGISTRATION_HMAC_SECRET=GANTI_DENGAN_SECRET_PRODUKSI
```

Nilai `FUNCTIONS_VERIFY_JWT` mengikuti konfigurasi repo. Registration, check-in, dan staff-admin memverifikasi sesi di handler. Push-message memverifikasi tiket yang diterbitkan aplikasi.

## Jalankan backend dan terapkan migrasi

Dari direktori Docker Supabase di VPS, gunakan kedua file Compose pada setiap perintah pengelolaan stack ini.

```bash
docker compose -f docker-compose.yml -f /opt/mabit/deploy/compose.yml config --quiet
docker compose -f docker-compose.yml -f /opt/mabit/deploy/compose.yml up -d --wait
docker compose -f docker-compose.yml -f /opt/mabit/deploy/compose.yml ps
```

Gunakan Supabase CLI dari checkout aplikasi dengan URL Postgres langsung di `127.0.0.1:5434`. Masukkan URL produksi saat diminta. Password dalam URL perlu di-encode bila mengandung karakter khusus.

```bash
cd /opt/mabit
read -r -s -p 'Production Postgres URL: ' mabit_db_url
printf '\n'
npx supabase db push --db-url "$mabit_db_url" --dry-run
npx supabase db push --db-url "$mabit_db_url"
unset mabit_db_url
```

Buat acara produksi dengan slug `jejak-sahabat` serta akun panitia sesuai README. Biarkan pendaftaran tertutup sampai uji selesai. Akses Studio melalui tunnel SSH ke port 8000 VPS dan login dengan kredensial dashboard produksi. Untuk mengaktifkan Web Push, siapkan worker dan pasangan kunci sesuai [panduan Web Push](PUSH-NOTIFIKASI.md).

## Siapkan GitHub Actions

- Tambahkan repository variable `SUPABASE_PUBLISHABLE_KEY` dengan nilai publishable key atau anon key produksi. Jika memakai Web Push, tambahkan `PUSH_PUBLIC_KEY`.
- Buat GitHub environment `production`. Tambahkan variables `VPS_HOST`, `VPS_USER`, dan bila perlu `VPS_PORT`.
- Tambahkan environment secrets `VPS_SSH_KEY` dan `VPS_KNOWN_HOSTS`. Gunakan key khusus untuk akun deploy. Isi known hosts dengan entri host key yang telah dicocokkan dengan fingerprint dari konsol VPS.
- Setelah backend dan DNS siap, buka **Actions → Build and deploy to VPS → Run workflow** pada branch utama. Workflow membuat direktori rilis baru dan mengganti symlink `/srv/mabit-web/current` setelah ekstraksi berhasil.

Perubahan migrasi SQL dan Edge Functions tetap diterapkan lewat checkout di VPS. Backup database sebelum perubahan skema, jalankan dry run migrasi, lalu recreate layanan Functions setelah memperbarui checkout. Uji anonymous sign-in, registrasi, check-in QR, akses panitia, dan unggah foto di domain produksi dengan data uji sebelum membuka pendaftaran.
