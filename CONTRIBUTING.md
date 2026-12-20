# Panduan Kontribusi

Terima kasih telah membantu mengembangkan Dhanis Pro. Panduan ini menjelaskan cara menyiapkan lingkungan, membuat perubahan, dan mengirim kontribusi secara aman.

Semua kontributor diharapkan mengikuti [Kode Etik](./CODE_OF_CONDUCT.md).

## Sebelum Memulai

- Baca `AGENTS.md`, `HANDOFF.md`, `PRODUCT.md`, dan `DESIGN.md`.
- Gunakan `main` sebagai branch dasar.
- Jangan commit `.env`, kredensial database, API key, token, atau file rahasia lain.
- Buat perubahan yang terfokus dan hindari mengganti area produk yang tidak terkait.

## Menyiapkan Lingkungan

Proyek ini menggunakan:

- Frontend: HTML5, CSS3, dan JavaScript ES Modules tanpa build step.
- Backend: PHP 8.2, Apache 2.4, dan MariaDB 10.4.
- Lingkungan Windows: XAMPP dan Google Antigravity.

Untuk penggunaan lokal:

1. Salin `.env.example` menjadi `.env`.
2. Isi kredensial database dan konfigurasi lokal yang diperlukan.
3. Jalankan Apache dan MySQL melalui XAMPP.
4. Pastikan aplikasi dapat diakses melalui `http://localhost/dhanis-pro/`.

Untuk pratinjau frontend statis:

```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\start-project.ps1
```

Buka `http://127.0.0.1:4173/` dan gunakan `Ctrl+F5` setelah perubahan frontend agar Service Worker tidak memakai cache lama.

Lihat `DEVELOPMENT-GUIDE.md` untuk alur kerja harian lengkap.

## Alur Kontribusi

1. Perbarui branch `main` dan buat branch kerja:

   ```bash
   git switch main
   git pull --ff-only
   git switch -c <jenis>/<deskripsi-singkat>
   ```

   Contoh nama branch: `fix/booking-validation`, `docs/contributing-guide`, atau `feature/catalog-filter`.

2. Buat perubahan kecil yang dapat ditinjau.
3. GitHub Actions menjalankan pemeriksaan sintaks PHP/JavaScript dan analisis CodeQL pada Pull Request. Jalankan suite integrasi penuh secara lokal bila lingkungan Windows + XAMPP + MariaDB tersedia:

   ```powershell
   powershell -ExecutionPolicy Bypass -File tests\run-all.ps1
   ```

   Suite integrasi memerlukan Apache, MariaDB, akun uji lokal, dan path XAMPP yang dikonfigurasi. Pemeriksaan CI tidak menggantikan pengujian integrasi tersebut.

4. Periksa diff dan pastikan tidak ada file rahasia atau hasil build yang tidak sengaja ikut berubah:

   ```bash
   git status
   git diff
   ```

5. Commit dan buka Pull Request ke `main`.

## Standar Perubahan

### Frontend

- Pertahankan arsitektur Native ES Modules.
- Jangan menambahkan inline `<script>`, `onclick=`, atau resource font eksternal.
- Pertahankan target sentuh minimum `44px`, hierarki heading, dan ruang warna WCAG AA.
- Uji tampilan pada viewport minimal `360px` dan desktop.
- Jangan menambahkan copy atau data bisnis baru yang belum diverifikasi.
- Jika mengubah `styles/*.css`, `js/theme-init.js`, atau `js/app.js`, perbarui query string `?v=` di `index.html`, `404.html`, dan `sw.js`, serta naikkan `CACHE_NAME` di `sw.js`.

### Backend dan Database

- Gunakan PDO prepared statements dengan `PDO::ATTR_EMULATE_PREPARES => false`.
- Jangan mengabaikan pemeriksaan RBAC atau CSRF pada endpoint mutasi.
- Pertahankan validasi server-side dan response JSON yang tidak diwarnai oleh PHP warning.
- Hindari commit `.env`, skrip migrasi lokal yang berisi kredensial, dan dump database berisi data sensitif.
- Pertahankan aturan bisnis yang tercantum di `PRODUCT.md`, terutama BR-001 hingga BR-025.

### Dokumentasi

- Gunakan Bahasa Indonesia yang jelas dan tidak berlebihan.
- Jangan menyimpan kredensial, nama internal rahasia, atau data produksi sensitif.
- Sinkronkan perubahan domain, konfigurasi, deployment, atau prosedur lintas README dan dokumen terkait.
- Catat asal, pemegang hak, lisensi, dan atribusi semua aset baru di [ASSET-LICENSES.md](./ASSET-LICENSES.md).

## Pengujian dan Kualitas

Minimal, pastikan:

- PHP lint lulus untuk kode PHP yang diubah.
- JavaScript ES Modules dan Service Worker lolos pemeriksaan sintaks.
- Tidak ada error console pada pratinjau.
- Tidak ada horizontal overflow pada tampilan mobile dan desktop.
- Kontras warna lulus WCAG AA.
- Perubahan API tidak melanggar RBAC, CSRF, rate limit, atau locking persediaan.

## Pull Request

Deskripsi Pull Request sebaiknya mencakup:

- Ringkasan perubahan.
- File atau modul utama yang terdampak.
- Cara pengujian yang dijalankan.
- Dampak pada keamanan, data, deployment, atau UI.
- Screenshot untuk perubahan visual yang signifikan.

Kontributor bertanggung jawab memastikan perubahan dapat ditinjau, tidak berisi rahasia, dan tidak merusak perilaku yang sudah diverifikasi.

## Melaporkan Masalah Keamanan

Jangan melaporkan kerentanan melalui issue atau Pull Request publik. Ikuti petunjuk pelaporan privat di [SECURITY.md](./SECURITY.md).

## Melaporkan Pelanggaran Kode Etik

Untuk melaporkan perilaku yang tidak dapat diterima, kirim laporan privat sesuai petunjuk di [CODE_OF_CONDUCT.md](./CODE_OF_CONDUCT.md).
