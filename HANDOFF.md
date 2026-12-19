# Handoff Catatan AI Agent: Dhanis Pro

Terakhir diperbarui: 2026-12-20

Dokumen ini adalah catatan serah terima untuk AI Agent berikutnya (Antigravity, OpenCode, Claude Code, Codex, Gemini CLI, atau agent lain). Baca dokumen ini bersama [AGENTS.md](./AGENTS.md), [PRODUCT.md](./PRODUCT.md), dan [DESIGN.md](./DESIGN.md) sebelum melanjutkan pekerjaan.

## 1. Status Utama Saat Ini

- **Domain publik aplikasi:** `https://dhanisproduction.vercel.app/`
- **Project Vercel:** `dhanisproduction` (sebelumnya `dhanis-pro`)
- **Project ID Vercel:** `prj_gpDKvAu5tAhq95KWgIcOEV1inUNB`
- **Team ID Vercel:** `team_kL0SqcMvC4KyEIOcf2Aknb06`
- **Status domain baru:** aktif dan terverifikasi, `GET https://dhanisproduction.vercel.app/api/v1/health` mengembalikan HTTP `200`.
- **Domain lama:** `dhanis-pro.vercel.app` sudah dihapus dari project Vercel dan sekarang mengembalikan HTTP `404`.
- **Repositori GitHub:** `https://github.com/izzulfata052-ui/dhanisproduction` (publik, lisensi MIT; sebelumnya `izzulfata052-ui/dhanis-pro`).
- **Deployment:** Vercel terhubung ke GitHub `izzulfata052-ui/dhanisproduction` branch `main`. Alias deployment lama dengan slug `dhanis-pro-*` dapat masih terlihat di daftar alias internal sampai deployment berikutnya, tetapi bukan domain produksi utama.

## 2. Perubahan yang Sudah Dilakukan

Perubahan domain dari `www.soundsystemjogja.id` dan `dhanis-pro.vercel.app` menjadi `dhanisproduction.vercel.app` sudah diterapkan pada:

- Metadata dan SEO: `index.html`, `sitemap.xml`, `robots.txt`, `llms.txt`.
- Data dan konteks AI: `js/data.js`, `js/ai-agent.js`, `js/core/state.js`, `api/_lib/ai.mjs`, `api/ai_service.php`.
- Fallback URL API: `api/v1.mjs`.
- Konfigurasi dan dokumentasi: `.env.example`, `.env.production.example`, `.env` lokal (tidak di-commit), `README.md`, `AGENTS.md`, `PRODUCT.md`, `DEPLOYMENT-VERCEL.md`, `DEPLOYMENT-PRODUCTION.md`.
- Test: assertion sitemap di `tests/csp-and-assets.mjs`.
- Tampilan footer: tautan `llms.txt` dan tautan domain di footer dihapus dari `index.html`. File `llms.txt`, tag `<link rel="alternate" href="./llms.txt">` di `<head>`, dan handle Instagram `@soundsystemjogja.id` tetap dipertahankan.
- Service Worker: `CACHE_NAME` di `sw.js` dinaikkan ke `dhanis-pro-shell-v55`.
- Vercel lokal link: `.vercel/project.json` (tidak di-commit) sudah memakai `projectName: dhanisproduction`.

## 3. Referensi Lama yang Sengaja Dipertahankan

Jangan mengganti teks berikut hanya karena masih mengandung `soundsystemjogja.id`:

- Handle dan tautan Instagram resmi: `@soundsystemjogja.id` dan `https://www.instagram.com/soundsystemjogja.id/`.
- Metadata asal aset dan provenance historis: `dataOrigin: 'Aset visual & draf katalog soundsystemjogja.id'` di `js/data.js` dan `database/seed.sql`, `sourceLabel` Google Maps, komentar provenance di `js/data.js`, serta dokumen audit historis `anti-slop/audit-001-2026-12-02.md`.

## 4. Verifikasi

- Suite penuh sudah dijalankan pada 2026-12-20 dan lulus semua:

```powershell
powershell -ExecutionPolicy Bypass -File tests\run-all.ps1
```

- Setelah mengubah kode atau konfigurasi, jalankan ulang perintah tersebut.
- Jika mengubah `styles/*.css`, `js/theme-init.js`, atau `js/app.js`, ikuti aturan cache busting di `AGENTS.md`: bump query string `?v=` di `index.html`, `404.html`, dan `sw.js`, serta bump `CACHE_NAME` di `sw.js`.

## 5. Status Git dan Langkah Berikutnya

- Perubahan domain dan pembersihan footer sudah di-commit ke branch `main` (commit `89b967a`) dan di-push ke `origin` (`izzulfata052-ui/dhanisproduction`).
- Vercel auto-deploy dari branch `main` sudah berjalan dan halaman live `https://dhanisproduction.vercel.app/` sudah memuat canonical domain baru, tanpa tautan `llms.txt` maupun tautan domain lama di footer; `llms.txt` tetap aktif di `/llms.txt` dan tag `<link rel="alternate">` tetap ada di `<head>`.
- Sebelum mengubah apa pun, tetap jalankan `git status` dan `git diff` terlebih dahulu.
- Jangan pernah menulis kredensial, token Vercel, `.env`, atau `GEMINI_API_KEY` ke dokumen maupun Git.
- Jika pengguna meminta perubahan domain lagi, perbarui file aplikasi, dokumentasi, test, dan state Vercel sekaligus. Ingat bahwa rename project Vercel tidak otomatis menghapus domain `.vercel.app` lama.
