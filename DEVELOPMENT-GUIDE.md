# Panduan Pengembangan Harian (Google Antigravity + XAMPP)

Panduan ini menjelaskan alur kerja standar tim Kelompok 6 saat mengembangkan **Dhanis Pro** di Windows 11.

---

## 1. Membuka Proyek di Google Antigravity

1. Clone repository `izzulfata052-ui/dhanisproduction` atau perbarui checkout yang sudah ada.
2. Buka direktori root repository di Google Antigravity atau editor pilihan Anda.
3. Konfirmasi **Workspace Trust** hanya untuk folder proyek ini (jangan memberi akses tidak terbatas ke direktori pribadi di luar workspace).
4. Pastikan kebijakan eksekusi AI Agent meminta konfirmasi untuk perintah terminal sensitif.
5. Aturan workspace tersedia di `.agents/rules/dhanis-pro-environment.md`.

---

## 2. Alur Kerja Harian Frontend & Backend

### A. Mengembangkan Frontend (`index.html`, `styles/`, `js/`)
1. Jalankan script audit awal bila baru menyalakan laptop:
   ```powershell
   powershell -ExecutionPolicy Bypass -File .\scripts\check-environment.ps1
   ```
2. Nyalakan server pratinjau frontend lokal:
   ```powershell
   powershell -ExecutionPolicy Bypass -File .\scripts\start-project.ps1
   ```
3. Buka `http://127.0.0.1:4173/` di Chrome atau Edge. Gunakan `Ctrl + F5` setelah mengubah file agar Service Worker (`sw.js`) tidak menayangkan cache lama.
4. Uji perubahan pada viewport `375x812` (mobile) dan `1280x800` (desktop), pastikan `0` console error.

### B. Menjalankan XAMPP (Apache + MariaDB + phpMyAdmin)
1. Buka `C:\xampp\xampp-control.exe`.
2. Klik **Start** pada **Apache** dan **MySQL** (MariaDB).
3. Verifikasi layanan:
   - Apache: `http://localhost/`
   - phpMyAdmin: `http://localhost/phpmyadmin`
   - Tes koneksi database via PHP PDO proyek:
     ```powershell
     powershell -ExecutionPolicy Bypass -File .\scripts\test-database.ps1
     ```
4. Setelah selesai coding, klik **Stop** pada MySQL lalu Apache di XAMPP Control Panel sebelum mematikan laptop (menjaga kebersihan tabel InnoDB).

---

## 3. Pengelolaan Environment Variables & Secrets

1. Salin `.env.example` menjadi `.env`:
   ```powershell
   Copy-Item .\.env.example .\.env
   ```
2. Isi variabel lokal di `.env` (`DB_HOST=127.0.0.1`, `DB_PORT=3306`, `DB_DATABASE=dhanis_pro`, kredensial DB lokal, dan `AI_API_KEY` server-side bila backend AI sudah aktif).
3. **Larangan Keras:** Jangan memanggil `AI_API_KEY` langsung dari kode browser (`js/*.js`) dan jangan pernah menghapus `.env` dari `.gitignore`.

---

## 4. Manajemen Dependensi & Version Control (Git)

- Repository ini sudah menggunakan Git; jangan jalankan `git init` pada checkout yang sudah ada.
- Gunakan `npm ci` untuk memasang dependency Node.js sesuai `package-lock.json`. Frontend tidak memerlukan build step.
- Buat branch kerja dari `main`, tinjau `git diff`, lalu kirim Pull Request sesuai [CONTRIBUTING.md](./CONTRIBUTING.md).
- Pemeriksaan sintaks dan CodeQL berjalan otomatis melalui GitHub Actions. Suite integrasi lokal memerlukan XAMPP dan MariaDB; lihat `tests/run-all.ps1`.
