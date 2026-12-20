# Dhanis Pro (Dhanis Production / dhanisproduction.vercel.app)

Platform web manajemen penyewaan perlengkapan event dan konsultan **Dhanis AI Agent** untuk mitra **Dhanis Production** (`https://dhanisproduction.vercel.app/`), disusun untuk proyek **Mobile Computing Kelompok 6 (`ngargon nyuukk`)**.

## Ringkasan Arsitektur

- **Frontend Aktif:** Responsive Mobile-First Web App (Vanilla ES Modules, HTML5, CSS3, PWA Service Worker) dengan aset visual proyek Dhanis Production, modul katalog, portofolio, Google Maps Bantul, ulasan klien, serta simulasi 4 peran (`Customer`, `Admin`, `Staff`, `Owner`) dan Dhanis AI Agent.
- **Backend REST API:** PHP 8.2 pada Apache dengan PDO dan MariaDB. Skema yang tersimpan di `database/schema.sql` mendefinisikan 20 tabel; jumlah tabel pada instalasi lokal dapat berbeda jika migrasi belum diterapkan.
- **Otomasi:** GitHub Actions menjalankan pemeriksaan sintaks JavaScript dan PHP serta analisis CodeQL untuk JavaScript dan workflow Actions.

## Mulai Cepat (Quickstart Lokal)

1. **Siapkan workspace:**
   Clone repository ini, lalu buka direktori root repository di editor pilihan Anda. Aturan workspace tersedia di `.agents/rules/dhanis-pro-environment.md`.
2. **Akses Aplikasi Full-Stack (Apache + PHP API + MariaDB):**
   Pastikan Apache & MySQL berjalan di XAMPP (`C:\xampp\xampp-control.exe`), lalu buka:
   - Aplikasi Dhanis Pro: `http://localhost/dhanis-pro/`
   - API Health Check: `http://localhost/dhanis-pro/api/v1/health`
   - phpMyAdmin: `http://localhost/phpmyadmin/`
3. **Periksa Lingkungan & Koneksi Database:**
   ```powershell
   powershell -ExecutionPolicy Bypass -File .\scripts\check-environment.ps1
   powershell -ExecutionPolicy Bypass -File .\scripts\test-database.ps1
   ```
4. **Mode Frontend Statis Alternatif (Tanpa Apache, Port `4173`):**
   ```powershell
   powershell -ExecutionPolicy Bypass -File .\scripts\start-project.ps1
   ```
   Buka `http://127.0.0.1:4173/` (gunakan `.\scripts\stop-project.ps1` untuk menghentikan).
5. **Siapkan konfigurasi lokal:** Salin `.env.example` menjadi `.env` dan isi hanya dengan kredensial lokal. File `.env` diabaikan Git dan diblokir dari HTTP Apache. Jangan pernah menaruh password produksi atau `AI_API_KEY` di repository Git maupun kode frontend.

## Struktur Direktori Utama

```text
dhanisproduction/
├── .agents/
│   └── rules/
│       └── dhanis-pro-environment.md
├── .github/
│   ├── ISSUE_TEMPLATE/
│   └── workflows/
├── .env.example
├── .gitignore
├── admin/
├── api/
├── assets/
│   ├── fonts/
│   └── images/
├── database/
├── docs/
├── index.html
├── js/
├── manifest.webmanifest
├── scripts/
├── styles/
├── sw.js
├── tests/
├── package.json
├── package-lock.json
├── LICENSE
├── CONTRIBUTING.md
├── CODE_OF_CONDUCT.md
├── SECURITY.md
├── ASSET-LICENSES.md
├── LOCAL-ENVIRONMENT.md
├── DEVELOPMENT-GUIDE.md
└── ENVIRONMENT-CHECKLIST.md
```

## Dokumentasi Terkait

- [CODE_OF_CONDUCT.md](./CODE_OF_CONDUCT.md) - Ekspektasi perilaku dan cara melaporkan pelanggaran kode etik.
- [CONTRIBUTING.md](./CONTRIBUTING.md) - Panduan setup lokal, alur kontribusi, standar perubahan, dan pengujian.
- [SECURITY.md](./SECURITY.md) - Cara melaporkan kerentanan secara privat dan panduan pengujian yang bertanggung jawab.
- [ASSET-LICENSES.md](./ASSET-LICENSES.md) - Inventaris sumber dan ketentuan lisensi aset visual/font.
- [LICENSE](./LICENSE) - Lisensi MIT untuk perangkat lunak proyek; materi pihak ketiga tetap tunduk pada lisensi masing-masing.
- [LOCAL-ENVIRONMENT.md](./LOCAL-ENVIRONMENT.md) - Snapshot lingkungan lokal Windows/XAMPP terakhir diverifikasi, bukan jaminan keadaan terkini.
- [DEVELOPMENT-GUIDE.md](./DEVELOPMENT-GUIDE.md) - Alur kerja harian Google Antigravity + XAMPP, manajemen dependensi, dan Git.
- [ENVIRONMENT-CHECKLIST.md](./ENVIRONMENT-CHECKLIST.md) - Daftar uji verifikasi dan panduan troubleshooting.
- [HANDOFF.md](./HANDOFF.md) - Catatan status domain, deployment, dan verifikasi terakhir.
- [docs/ENVIRONMENT/APACHE-XAMPP-CHANGES-PENDING-APPROVAL.md](./docs/ENVIRONMENT/APACHE-XAMPP-CHANGES-PENDING-APPROVAL.md) - Rincian perubahan sistem/XAMPP yang menunggu persetujuan pengguna.
