# Deploy Jejak Sahabat ke VPS

Domain produksi adalah `man-of-islam.web.id`. Caddy menyajikan frontend dan meneruskan endpoint aplikasi ke Supabase pada domain yang sama. Studio dan akses langsung ke database tersedia melalui loopback VPS. GitHub Actions menguji dan membangun aplikasi, lalu menerbitkan frontend saat workflow dijalankan secara manual dari branch utama.

## Masuk lewat SSH dan clone repo privat

Dari PowerShell di komputer kamu, ganti `USER_VPS` dan `IP_VPS` dengan informasi dari panel. Cocokkan fingerprint SSH pertama dengan konsol VPS. Tambahkan `-p PORT_SSH` jika penyedia memakai port selain 22.

```powershell
ssh USER_VPS@IP_VPS
```

Perintah berikut dijalankan di VPS melalui Bash, dengan akun yang punya akses `sudo`. Pasang Git dan buat key khusus untuk clone.

```bash
sudo apt update
sudo apt install -y git openssh-client curl ca-certificates openssl jq
install -d -m 700 ~/.ssh
ssh-keygen -t ed25519 -f ~/.ssh/mabit_github -C mabit-vps
cat ~/.ssh/mabit_github.pub
```

Di [Settings → Deploy keys](https://github.com/riyantorivalry/mabit/settings/keys), tambahkan isi file `.pub` dan biarkan **Allow write access** kosong. Saat koneksi pertama ke GitHub, cocokkan fingerprint dengan [fingerprint resmi GitHub](https://docs.github.com/en/authentication/keeping-your-account-and-data-secure/githubs-ssh-key-fingerprints). Private key tetap di VPS.

```bash
sudo install -d -m 0755 -o "$(id -un)" -g "$(id -gn)" /opt/mabit /srv/mabit-web
GIT_SSH_COMMAND="ssh -i $HOME/.ssh/mabit_github -o IdentitiesOnly=yes" \
  git clone git@github.com:riyantorivalry/mabit.git /opt/mabit
git -C /opt/mabit config core.sshCommand "ssh -i $HOME/.ssh/mabit_github -o IdentitiesOnly=yes"
```

## Siapkan VPS dan DNS

1. Arahkan record A `man-of-islam.web.id` ke IPv4 VPS. Gunakan record AAAA hanya jika IPv6 VPS juga aktif. Buka TCP 80 dan 443 serta port SSH yang dipakai.
2. Pasang [Docker Engine untuk Ubuntu](https://docs.docker.com/engine/install/ubuntu/) dan Compose 2.24.4 atau lebih baru. Perintah Compose di bawah menggunakan `sudo`. Ikuti [instalasi manual Supabase](https://supabase.com/docs/guides/self-hosting/docker#manual-installation) sampai file Compose dan kredensial produksi siap. Gunakan versi stack dengan layanan `api-gw`, `supavisor`, dan `functions`. Jalankan stack pertama kali dengan kedua file Compose pada langkah berikut.
3. Pasang [Node.js 24](https://nodejs.org/en/download) dan jalankan `cd /opt/mabit && npm ci` agar CLI Supabase mengikuti lockfile. Untuk jalur SSH, akun SSH yang menyiapkan direktori pada langkah sebelumnya juga menerbitkan frontend.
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
sudo docker compose -f docker-compose.yml -f /opt/mabit/deploy/compose.yml config --quiet
sudo docker compose -f docker-compose.yml -f /opt/mabit/deploy/compose.yml up -d --wait
sudo docker compose -f docker-compose.yml -f /opt/mabit/deploy/compose.yml ps
```

Gunakan Supabase CLI dari checkout aplikasi. Masukkan URL `postgresql://postgres:PASSWORD@127.0.0.1:5434/postgres` saat diminta. Ganti `PASSWORD` dengan nilai `POSTGRES_PASSWORD` dari `.env` Supabase. Encode karakter khusus pada bagian password URL jika diperlukan. Tinjau daftar migrasi sebelum menjalankan perintah kedua.

```bash
cd /opt/mabit
read -r -s -p 'Production Postgres URL: ' mabit_db_url
printf '\n'
npx supabase db push --db-url "$mabit_db_url" --dry-run
npx supabase db push --db-url "$mabit_db_url"
unset mabit_db_url
```

Buat acara produksi dengan slug `jejak-sahabat` serta akun panitia sesuai README. Biarkan pendaftaran tertutup sampai uji selesai. Akses Studio melalui tunnel SSH ke port 8000 VPS dan login dengan kredensial dashboard produksi. Untuk mengaktifkan Web Push, siapkan worker dan pasangan kunci sesuai [panduan Web Push](PUSH-NOTIFIKASI.md).

Untuk membuka Studio, jalankan di terminal PowerShell lain pada komputer kamu dan biarkan sesi tetap terbuka. Akses `http://127.0.0.1:8000` di browser. Gunakan SQL Editor untuk mengisi judul, kapasitas, waktu, dan lokasi acara, lalu ikuti [langkah pemberian akses panitia](../README.md#mengaktifkan-dashboard-panitia). File `supabase/seed.sql` berisi data pengembangan.

```powershell
ssh -N -L 8000:127.0.0.1:8000 USER_VPS@IP_VPS
```

Di SQL Editor Studio, contoh berikut membuat acara dengan kapasitas 100 dan pendaftaran tertutup. Sesuaikan judul dan deskripsi, lalu isi lokasi serta waktu acara yang sebenarnya sebelum membuka pendaftaran.

```sql
insert into public.events (slug, title, description, capacity, registration_open, status)
values ('jejak-sahabat', 'Jejak Sahabat', 'Acara mabit', 100, false, 'live')
on conflict (slug) do nothing;
```

## Build dan publish langsung lewat SSH

Di `/opt/mabit`, buat `.env.production.local`. Salin nilai `SUPABASE_PUBLISHABLE_KEY` dari konfigurasi Supabase ke `VITE_SUPABASE_PUBLISHABLE_KEY`. Legacy anon key juga bisa dipakai. Semua nilai `VITE_*` dapat dibaca browser.

```dotenv
VITE_SUPABASE_URL=https://man-of-islam.web.id
VITE_SUPABASE_PUBLISHABLE_KEY=GANTI_DENGAN_PUBLISHABLE_KEY
VITE_EVENT_SLUG=jejak-sahabat
```

Jalankan blok berikut di VPS. Symlink `current` baru dipindah setelah build dan penyalinan berhasil. Caddy membaca rilis baru tanpa restart.

```bash
(
  set -eu
  umask 022
  cd /opt/mabit
  npm run build
  test -s dist/index.html
  cd /srv/mabit-web
  mkdir -p releases
  release_dir=$(mktemp -d "releases/ssh-$(date -u +%Y%m%dT%H%M%SZ)-XXXXXX")
  chmod 0755 "$release_dir"
  cp -R /opt/mabit/dist/. "$release_dir/"
  ln -s "$release_dir" ".current-${release_dir##*/}"
  mv -Tf ".current-${release_dir##*/}" current
)

curl -fsS -o /dev/null https://man-of-islam.web.id/e/jejak-sahabat
read -r -p 'Supabase publishable key: ' mabit_public_key
curl -fsS -H "apikey: $mabit_public_key" https://man-of-islam.web.id/auth/v1/health
unset mabit_public_key
```

Buka halaman acara di HP, uji registrasi, pemulihan tiket, check-in kamera, kuis, dan unggah foto dengan data uji. Jika HTTPS gagal, periksa DNS dan port 80/443, lalu lihat log Caddy dengan `sudo docker compose -f docker-compose.yml -f /opt/mabit/deploy/compose.yml logs --tail 80 caddy` dari direktori Docker Supabase.

Untuk rilis berikutnya dari checkout Git yang sudah memiliki akses repo, jalankan `git -C /opt/mabit pull --ff-only`, lalu `npm ci` dari checkout tersebut. Jika VPS memakai snapshot source lokal, ikuti bagian **Update dari source lokal** di bawah. Jika ada perubahan DB, simpan backup di luar VPS dan terapkan migrasi sebelum publish frontend baru. Jalankan `sudo docker compose -f docker-compose.yml -f /opt/mabit/deploy/compose.yml up -d --force-recreate --no-deps functions` dari direktori Supabase jika kode Edge Functions berubah. Setelah itu ulangi blok build dan publish.

Untuk rollback frontend, lihat isi `/srv/mabit-web/releases`, lalu jalankan dari `/srv/mabit-web` dengan mengganti `NAMA_RILIS_LAMA` dengan rilis yang sudah diuji. Perubahan database dan Edge Functions membutuhkan penanganan tersendiri.

```bash
test -s releases/NAMA_RILIS_LAMA/index.html &&
  ln -s releases/NAMA_RILIS_LAMA .current-rollback &&
  mv -Tf .current-rollback current
```

## Update dari source lokal

Deployment VPS saat ini memakai snapshot workspace lokal di `/opt/mabit`. Gunakan alur ini untuk mengirim perubahan dari `D:\Project\mabit`; `git pull` memerlukan checkout Git dan akses repo yang disiapkan terpisah. Contoh berikut memakai akun `root`, port SSH `20240`, dan private key deployment lokal yang sudah dipasang di VPS.

### 1. Uji dan kirim source dari PowerShell lokal

Jalankan tes dari folder project. Lanjutkan hanya jika tes lulus.

```powershell
Set-Location D:\Project\mabit
npm.cmd test -- --maxWorkers=2 --hookTimeout=120000
```

Buat arsip source dan kirim ke VPS. Pengecualian `.env*` mencegah konfigurasi lokal menimpa konfigurasi produksi. `node_modules`, `dist`, kredensial deployment, dan backup di `.local` tidak termasuk dalam daftar source yang diarsipkan.

```powershell
$deployKey = 'D:\Project\mabit\.local\vps-deploy-ed25519'

& C:\Windows\System32\tar.exe -czf .local/mabit-update.tar.gz `
  --exclude='.env*' --exclude='.temp' --exclude='.branches' `
  src shared public scripts supabase deploy `
  package.json package-lock.json index.html `
  tsconfig.json tsconfig.tests.json vite.config.ts
if ($LASTEXITCODE -ne 0) { throw 'Pembuatan arsip gagal' }

& C:\Windows\System32\OpenSSH\scp.exe -i $deployKey -P 20240 `
  -o IdentitiesOnly=yes -o StrictHostKeyChecking=yes `
  .local/mabit-update.tar.gz root@217.217.46.211:/opt/mabit-update.tar.gz
if ($LASTEXITCODE -ne 0) { throw 'Pengiriman source gagal' }

& C:\Windows\System32\OpenSSH\ssh.exe -i $deployKey -p 20240 `
  -o IdentitiesOnly=yes -o StrictHostKeyChecking=yes root@217.217.46.211
```

### 2. Backup database di VPS

Perintah Bash berikut dijalankan setelah masuk SSH. `pipefail` memastikan kegagalan `pg_dump` menghentikan proses backup.

```bash
set -euo pipefail
umask 077
stamp=$(date -u +%Y%m%dT%H%M%SZ)

mkdir -p /root/mabit-backups
docker exec supabase-db pg_dump -U postgres -d postgres --no-owner |
  gzip > "/root/mabit-backups/before-update-$stamp.sql.gz"
printf 'Backup: /root/mabit-backups/before-update-%s.sql.gz\n' "$stamp"
```

Sebelum menerapkan migrasi, salin backup ke komputer melalui terminal PowerShell lain. Ganti `TIMESTAMP` dengan waktu pada nama file yang baru dicetak.

```powershell
& C:\Windows\System32\OpenSSH\scp.exe `
  -i D:\Project\mabit\.local\vps-deploy-ed25519 -P 20240 `
  -o IdentitiesOnly=yes -o StrictHostKeyChecking=yes `
  root@217.217.46.211:/root/mabit-backups/before-update-TIMESTAMP.sql.gz `
  D:\Project\mabit\.local\
if ($LASTEXITCODE -ne 0) { throw 'Pengambilan backup gagal' }
```

### 3. Perbarui source dan migrasi di VPS

Kembali ke sesi SSH. Ekstraksi mempertahankan `.env.production.local` dan `.env.push` produksi karena file tersebut tidak ada dalam arsip. Ekstraksi tidak menghapus file lama; jika perubahan menghapus atau mengganti nama file source, tinjau dan hapus file lama yang bersangkutan di VPS secara terpisah.

```bash
tar -xzf /opt/mabit-update.tar.gz -C /opt/mabit
cd /opt/mabit
npm ci
```

Jika ada migrasi SQL baru, gunakan URL database produksi seperti pada bagian **Jalankan backend dan terapkan migrasi**. Jalankan dry run terlebih dahulu dan tinjau daftar migrasi sebelum menerapkannya.

```bash
read -r -s -p 'Production Postgres URL: ' mabit_db_url
printf '\n'
npx supabase db push --db-url "$mabit_db_url" --dry-run
# Jalankan setelah hasil dry run ditinjau dan backup tersimpan di luar VPS:
npx supabase db push --db-url "$mabit_db_url"
unset mabit_db_url
```

Jangan menjalankan reset database, seed pengembangan, atau skrip konfigurasi awal yang membuat ulang kredensial Supabase, `REGISTRATION_HMAC_SECRET`, maupun pasangan kunci push saat update.

### 4. Build dan publish frontend di VPS

Build menggunakan environment produksi yang sudah ada. Symlink `current` baru dipindahkan setelah build dan penyalinan selesai; Caddy membaca frontend baru tanpa restart.

```bash
(
  set -eu
  umask 022
  cd /opt/mabit
  npm run build
  test -s dist/index.html

  cd /srv/mabit-web
  mkdir -p releases
  release_dir=$(mktemp -d "releases/ssh-$(date -u +%Y%m%dT%H%M%SZ)-XXXXXX")
  chmod 0755 "$release_dir"
  cp -R /opt/mabit/dist/. "$release_dir/"
  ln -s "$release_dir" ".current-${release_dir##*/}"
  mv -Tf ".current-${release_dir##*/}" current
)
```

### 5. Perbarui layanan yang berubah dan verifikasi

Jika mengubah `supabase/functions` atau `shared`, recreate Functions agar semua worker memuat kode baru:

```bash
cd /opt/supabase
docker compose -f docker-compose.yml -f /opt/mabit/deploy/compose.yml \
  config --quiet
docker compose -f docker-compose.yml -f /opt/mabit/deploy/compose.yml \
  up -d --force-recreate --no-deps --wait functions
```

Jika mengubah `scripts/push-worker.mjs` atau dependensinya, restart worker push:

```bash
systemctl restart mabit-push.service
systemctl is-active mabit-push.service
```

Perubahan `deploy/compose.yml` atau `deploy/Caddyfile` juga membutuhkan penerapan konfigurasi layanan terkait; publish frontend saja tidak menerapkan konfigurasi tersebut.

```bash
curl -fsS -o /dev/null https://man-of-islam.web.id/e/jejak-sahabat
```

Buka aplikasi dan uji fitur yang berubah, termasuk login panitia dan alur peserta bila terdampak. Perintah `curl` hanya memastikan halaman dapat diakses. Untuk rollback frontend, gunakan langkah rollback pada bagian sebelumnya; rollback database dan Functions ditangani terpisah.

## GitHub Actions (opsional)

- Tambahkan repository variable `SUPABASE_PUBLISHABLE_KEY` dengan nilai publishable key atau anon key produksi. Jika memakai Web Push, tambahkan `PUSH_PUBLIC_KEY`.
- Buat GitHub environment `production`. Tambahkan variables `VPS_HOST`, `VPS_USER`, dan bila perlu `VPS_PORT`.
- Tambahkan environment secrets `VPS_SSH_KEY` dan `VPS_KNOWN_HOSTS`. Gunakan key khusus untuk akun deploy. Isi known hosts dengan entri host key yang telah dicocokkan dengan fingerprint dari konsol VPS.
- Setelah backend dan DNS siap, buka **Actions → Build and deploy to VPS → Run workflow** pada branch utama. Workflow membuat direktori rilis baru dan mengganti symlink `/srv/mabit-web/current` setelah ekstraksi berhasil.

Perubahan migrasi SQL dan Edge Functions tetap diterapkan lewat checkout di VPS. Backup database sebelum perubahan skema, jalankan dry run migrasi, lalu recreate layanan Functions setelah memperbarui checkout. Uji anonymous sign-in, registrasi, check-in QR, akses panitia, dan unggah foto di domain produksi dengan data uji sebelum membuka pendaftaran.
