# Laporan Konfigurasi Lingkungan Lokal (Google Antigravity + XAMPP)

Dokumen ini adalah snapshot lingkungan pengembangan lokal Windows 11 yang diuji pada **3 Desember 2026**. Versi perangkat lunak, status layanan, lokasi file, dan jumlah data di bawah menggambarkan mesin tersebut pada tanggal itu, bukan kondisi yang dijamin untuk setiap checkout atau keadaan saat ini.

Skema repository telah berkembang sejak snapshot ini: `database/schema.sql` saat ini mendefinisikan **20 tabel**, sedangkan database lokal yang dicatat pada 3 Desember 2026 berisi **19 tabel**. Verifikasi dan terapkan perubahan skema sebelum mengandalkan jumlah atau isi database lokal.

---

## 1. Environment Report (Terverifikasi)

| Komponen | Versi Terdeteksi | Lokasi Instalasi | Status | Keterangan |
| :--- | :--- | :--- | :--- | :--- |
| Windows OS | Windows 11 Home 10.0.26300 (64-bit) | `C:\Windows` | Ready | Disk `C:` bebas 448.22 GB; berjalan aman tanpa hak Administrator. |
| Google Antigravity App | `2.37.0.0` | `%LOCALAPPDATA%\Programs\Antigravity` | Ready pada tanggal laporan | Workspace rules aktif di `.agents/rules/dhanis-pro-environment.md`. |
| Antigravity CLI (`agy`) | `1.5.14` | `%LOCALAPPDATA%\agy\bin\agy.exe` | Ready pada tanggal laporan | Config `~/.gemini/antigravity-cli/settings.json` tersedia. |
| XAMPP | `8.2.12` | `C:\xampp` | Ready | Apache (`80`/`443`) dan MariaDB (`3306`) aktif serta terverifikasi. |
| Apache HTTP Server | `2.4.58 (Win64)` | `C:\xampp\apache\bin\httpd.exe` | Ready | `httpd.exe -t` `Syntax OK`; Alias `/dhanis-pro` + `.htaccess` keamanan aktif. |
| PHP (CLI & Apache) | `8.2.12` | `C:\xampp\php\php.exe` | Ready | Masuk User PATH; `Asia/Jakarta`; 11 ekstensi (`mysqli`, `pdo_mysql`, `mbstring`, `openssl`, `curl`, `fileinfo`, `intl`, `gd`, `zip`, `json`, `xml`) aktif. |
| Composer | `2.11.3` | `C:\xampp\php\composer.phar` (`composer.bat`) | Ready | Terpasang resmi dari `getcomposer.org` dan masuk User PATH. |
| MariaDB Server | `10.4.32-MariaDB` | `C:\xampp\mysql\bin\mysqld.exe` | Ready | `utf8mb4` / `utf8mb4_unicode_ci`; database `dhanis_pro` berisi 19 tabel PRD & seed awal. |
| phpMyAdmin | `5.2.1` | `C:\xampp\phpMyAdmin` | Ready | HTTP 200 di `http://localhost/phpmyadmin/` (khusus lokal `Require local`). |
| Node.js & npm | `v26.13.1` / `11.20.0` | `C:\Program Files\nodejs\` | Ready | Port `4173` melayani server frontend statis opsional. |
| Python & pip | `3.11.9` (`pip 24.0`), `py 3.15.2` | `%LOCALAPPDATA%\Programs\Python\Python311` | Ready pada tanggal laporan | Siap bila diperlukan layanan AI Gateway / FastAPI. |
| Git | `2.44.0.windows.1` | `%USERPROFILE%\MinGit\cmd\git.exe` | Ready pada tanggal laporan | Repositori `.git` lokal terinisialisasi dengan `.env` terabaikan di `.gitignore`. |
| Browser | Chrome `158.0.8127.37`, Edge `158.0.4370.45` | `Program Files` | Ready | Siap untuk preview & DevTools. |

---

## 2. Arsitektur & Integrasi Lokal

- **Frontend PWA:** `index.html`, `styles/`, `js/`, `assets/images/`, `manifest.webmanifest`, `sw.js`.
- **Backend REST API PHP 8.2:** `api/bootstrap.php` dan `api/index.php` (rute `/dhanis-pro/api/v1/*` via `.htaccess` `mod_rewrite`), membaca konfigurasi dari `.env` lokal dan terhubung lewat `PDO` ke MariaDB `dhanis_pro`.
- **Database Skema & Seed:** Snapshot database saat laporan dibuat memiliki 19 tabel. Skema repository saat ini mendefinisikan 20 tabel di `database/schema.sql`; `database/seed.sql` berisi data contoh untuk lingkungan lokal.

---

## 3. Akses Lokal & Backup Konfigurasi

- **Project Root:** direktori root checkout repository pada mesin lokal.
- **URL Utama (Apache + PHP API + MariaDB):** `http://localhost/dhanis-pro/`
- **URL REST API Health Check:** `http://localhost/dhanis-pro/api/v1/health`
- **URL REST API Katalog:** `http://localhost/dhanis-pro/api/v1/products`
- **URL REST API Cek Stok (BR-005):** `http://localhost/dhanis-pro/api/v1/inventory/availability?sku=SS-LA-40K&start_date=2026-12-20&end_date=2026-12-20`
- **URL Frontend Statis Alternatif (Node.js):** `http://127.0.0.1:4173/`
- **URL Apache Root & phpMyAdmin:** `http://localhost/` dan `http://localhost/phpmyadmin/`
- **File Backup yang Dibuat Sebelum Perubahan:**
  - `C:\xampp\php\php.ini.bak-20261203`
  - `C:\xampp\mysql\bin\my.ini.bak-20261203`
  - `C:\xampp\apache\conf\httpd.conf.bak-20261203`
  - Konfigurasi Alias terpisah: `C:\xampp\apache\conf\extra\httpd-dhanis-pro.conf`

---

## 4. Database Konfigurasi & Keamanan

- **DBMS:** MariaDB `10.4.32` (`InnoDB`), Host `127.0.0.1`, Port `3306`
- **Database:** `dhanis_pro` (`utf8mb4` / `utf8mb4_unicode_ci`, 19 tabel pada snapshot 3 Desember 2026)
- **Status Koneksi:** `DB_CONNECTED=OK` (terverifikasi via `scripts/test-database.ps1` dan `/api/v1/health`)
- **Proteksi HTTP `.htaccess`:** Akses langsung ke `.env`, `.env.example`, `.git/`, `.agents/`, `database/`, `scripts/`, `docs/`, `anti-slop/`, dan `*.sql`/`*.ps1` diblokir dengan **HTTP 403 Forbidden**. Database lama (`symphonima_db`, `mysql`, `phpmyadmin`, `test`) tetap utuh.
