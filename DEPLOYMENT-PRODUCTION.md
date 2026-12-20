# Panduan Persiapan Deploy Server Produksi Dhanis Pro (`https://dhanisproduction.vercel.app/`)

Dokumen ini berisi langkah terstruktur untuk memindahkan **Dhanis Pro** dari lingkungan pengembangan lokal XAMPP ke server produksi HTTPS pada domain `https://dhanisproduction.vercel.app/`.

---

## 1. Prasyarat Server Produksi

- **Web Server:** Apache `2.4+` dengan modul `mod_rewrite`, `mod_headers`, dan `mod_deflate` aktif (`AllowOverride All` pada VirtualHost/DocumentRoot). *(Catatan: bila memakai Nginx, konversi aturan `.htaccess` di bagian routing `/api/v1/*` dan blokir folder sensitif ke `location` Nginx).*
- **PHP Runtime:** PHP `8.2+` dengan ekstensi `pdo_mysql`, `mysqli`, `curl`, `openssl`, `mbstring`, `fileinfo`, `intl`, `gd`, `zip`, `json`; utilitas `gpg` untuk backup terenkripsi.
- **Database:** MariaDB `10.4+` / MySQL `8.0+` (`utf8mb4` / `utf8mb4_unicode_ci`).
- **SSL/TLS & Domain:** Sertifikat HTTPS aktif (Let's Encrypt / Cloudflare SSL Full Strict) untuk `dhanisproduction.vercel.app`.

---

## 2. Pengemasan Bundle Produksi Bersih

Jalankan perintah berikut di komputer lokal untuk memvalidasi kode dan mengemas ZIP bersih tanpa `.env`, `.git`, file uji, maupun data sementara:

```powershell
powershell -ExecutionPolicy Bypass -File "C:\Users\Acer\.gemini\antigravity\scratch\dhanis-pro-prototype\scripts\prepare-production.ps1"
```

Hasil bundle akan dibuat di `dist/dhanis-pro-production-<timestamp>.zip` beserta checksum `.sha256`.

---

## 3. Unggah File & Konfigurasi Izin di Server

1. Ekstrak isi `dhanis-pro-production-<timestamp>.zip` ke DocumentRoot domain (`public_html` atau `/var/www/dhanisproduction.vercel.app`).
2. Pastikan direktori upload bukti pembayaran dapat ditulis oleh proses PHP/web server dan terisolasi dari eksekusi HTTP langsung:
   ```bash
   mkdir -p storage/uploads/payments logs backups
   chmod 750 storage storage/uploads storage/uploads/payments backups logs
   ```
3. Salin `.env.production.example` menjadi `.env`, isi kredensial DB produksi (bukan `root` kosong) dan `GEMINI_API_KEY` valid, lalu kunci izin file:
   ```bash
   cp .env.production.example .env
   nano .env
   chmod 600 .env
   ```
   > **Keamanan:** `api/bootstrap.php` akan otomatis menolak berjalan jika `APP_ENV=production` masih memakai `DB_USERNAME=root` tanpa kata sandi, dan `api/index.php` selalu menonaktifkan pesan detail exception ketika `APP_ENV=production`.

---

## 4. Inisialisasi Database MariaDB Produksi & Akun Awal

1. Buat database dan user khusus hak terbatas di MariaDB/MySQL produksi:
   ```sql
   CREATE DATABASE dhanis_pro CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
   CREATE USER 'dhanis_app_user'@'localhost' IDENTIFIED BY '<GANTI_PASSWORD_DB_KUAT>';
   GRANT SELECT, INSERT, UPDATE, DELETE, LOCK TABLES ON dhanis_pro.* TO 'dhanis_app_user'@'localhost';
   FLUSH PRIVILEGES;
   ```
2. Impor skema, seluruh migrasi operasional, privasi, dan katalog dasar:
   ```bash
   mysql -u dhanis_app_user -p dhanis_pro < database/schema.sql
   mysql -u dhanis_app_user -p dhanis_pro < database/migrations/002_operational_and_rate_limits.sql
   mysql -u dhanis_app_user -p dhanis_pro < database/migrations/003_cms_and_ops_upgrades.sql
   mysql -u dhanis_app_user -p dhanis_pro < database/migrations/004_privacy_consent_and_data_requests.sql
   mysql -u dhanis_app_user -p dhanis_pro < database/seed.sql
   ```
3. **Wajib** buat kata sandi unik yang kuat untuk akun `Owner`, `Admin`, `Staff`, dan akun uji `Customer` via environment variables (min. 12 karakter, `seed-auth-users.php` menolak kata sandi lemah saat `APP_ENV=production`):
   ```bash
   export SEED_OWNER_PASSWORD='<PASSWORD_OWNER_KUAT_MIN_12>'
   export SEED_ADMIN_PASSWORD='<PASSWORD_ADMIN_KUAT_MIN_12>'
   export SEED_STAFF_PASSWORD='<PASSWORD_STAFF_KUAT_MIN_12>'
   export SEED_CUSTOMER_PASSWORD='<PASSWORD_CUSTOMER_KUAT_MIN_12>'
   php scripts/seed-auth-users.php --reset-passwords
   unset SEED_OWNER_PASSWORD SEED_ADMIN_PASSWORD SEED_STAFF_PASSWORD SEED_CUSTOMER_PASSWORD
   ```
   *(Atau bersihkan data booking/quotation contoh di tabel operasional bila Anda ingin database produksi mulai dari 0 transaksi sambil mempertahankan tabel `roles`, `equipment_categories`, `equipment`, dan `users`.)*

---

## 5. Aktivasi HTTPS, Redirect & HSTS

File `.htaccess` di root proyek sudah menyiapkan aturan otomatis:
- **HTTPS 301 Redirect:** Otomatis mengarahkan traffic `http://` pada domain selain `localhost`/`127.0.0.1` menuju `https://` (mendukung TLS langsung dan header proxy `X-Forwarded-Proto`).
- **HSTS (`Strict-Transport-Security`):** Aktif otomatis saat Apache melayani koneksi `HTTPS`.
- **Cookie Sesi `DHANIS_SESSID`:** `api/bootstrap.php` otomatis menyalakan flag `Secure=true`, `HttpOnly=true`, `SameSite=Lax` saat mendeteksi HTTPS (langsung maupun via Cloudflare/reverse proxy).

---

## 6. Checklist Verifikasi Pasca-Deploy (`https://dhanisproduction.vercel.app/`)

1. Buka `https://dhanisproduction.vercel.app/api/v1/health` -> pastikan HTTP `200`, `"status": "ok"`, `"ai_llm_configured": true`.
2. Buka `http://dhanisproduction.vercel.app/` -> pastikan otomatis redirect `301` ke `https://dhanisproduction.vercel.app/`.
3. Buka `https://dhanisproduction.vercel.app/.env`, `.../storage/`, dan `.../api/operations_service.php` -> pastikan seluruhnya mengembalikan **HTTP `403 Forbidden`**.
4. Login sebagai `owner` dan `admin` -> pastikan cookie `DHANIS_SESSID` berstatus `Secure` + `HttpOnly`, lalu uji streaming `Dhanis AI` (`POST /api/v1/ai/stream`) dan pengajuan booking + upload bukti bayar.
5. Siapkan file kunci backup acak di luar DocumentRoot dengan permission `600`, lalu pasang `DB_USERNAME`, `DB_PASSWORD`, `BACKUP_DIR`, dan `BACKUP_ENCRYPTION_KEY_FILE` melalui secret manager atau environment cron yang terlindungi. Skrip menolak backup plaintext dan membuat OpenPGP AES-256 encrypted archive dengan integrity protection serta checksum. Jadwalkan harian dengan `cron`, simpan salinan terenkripsi off-site, dan pertahankan minimum 30 hari.
   ```bash
   15 2 * * * /var/www/dhanisproduction/scripts/backup-database.sh >> /var/log/dhanis-backup.log 2>&1
   ```
   Uji restore berkala di database terisolasi: verifikasi checksum, dekripsi (`gpg --batch --pinentry-mode loopback --passphrase-file "$BACKUP_ENCRYPTION_KEY_FILE" --decrypt backup.sql.gz.gpg`) lalu `gzip -dc` dan impor SQL. Jangan simpan kunci bersama backup.
6. Jalankan `php scripts/apply-retention.php` untuk melihat kandidat retensi. Jalankan `php scripts/apply-retention.php --apply` hanya setelah persetujuan pemilik bisnis dan lakukan backup penuh terlebih dahulu.
7. Jalankan `php scripts/cleanup-orphaned-payment-proofs.php` untuk dry-run file bukti pembayaran yang tidak lagi direferensikan dan berumur lebih dari 24 jam. Jalankan dengan `--apply` hanya setelah review dan backup.
8. Aktifkan MFA/2FA wajib untuk semua akun maintainer dan gunakan akun database khusus berhak minimum. Di GitHub Settings, aktifkan secret scanning, push protection, Dependabot alerts, dan branch protection `main` dengan CI + CodeQL required checks dan minimal satu review. Aktifkan notifikasi Actions agar workflow `Production health monitor` yang gagal ditindaklanjuti; workflow memeriksa homepage, kebijakan, dan API setiap 15 menit. Perlakukan workflow push berstatus `action_required` sebagai insiden konfigurasi Actions sampai admin menyetujuinya.
