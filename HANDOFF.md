# Handoff Catatan AI Agent: Dhanis Pro

Terakhir diperbarui: 2026-12-27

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

Dokumentasi kontribusi dan tata kelola repository kini mencakup `CONTRIBUTING.md`, `CODE_OF_CONDUCT.md`, `SECURITY.md`, dan `ASSET-LICENSES.md`. GitHub Actions menjalankan pemeriksaan sintaks JavaScript/PHP dan CodeQL untuk JavaScript serta workflow Actions; Dependabot memeriksa dependency npm dan GitHub Actions.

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

- Suite penuh terakhir dilaporkan lulus pada 2026-12-20 sebelum perubahan dokumentasi dan workflow governance:

```powershell
powershell -ExecutionPolicy Bypass -File tests\run-all.ps1
```

- Suite ini memerlukan lingkungan Windows + XAMPP + MariaDB. GitHub Actions menjalankan pemeriksaan sintaks PHP/JavaScript dan CodeQL, bukan E2E MariaDB. Jalankan ulang suite lokal setelah perubahan kode atau konfigurasi aplikasi.
- Jika mengubah `styles/*.css`, `js/theme-init.js`, atau `js/app.js`, ikuti aturan cache busting di `AGENTS.md`: bump query string `?v=` di `index.html`, `404.html`, dan `sw.js`, serta bump `CACHE_NAME` di `sw.js`.

## 5. Status Repository dan Langkah Berikutnya

- Branch `main` adalah sumber deploy Vercel dan memuat perubahan domain, pembersihan footer, serta dokumentasi kontribusi dan pemeriksaan otomatis.
- Vercel auto-deploy dari branch `main` sudah berjalan dan halaman live `https://dhanisproduction.vercel.app/` sudah memuat canonical domain baru, tanpa tautan `llms.txt` maupun tautan domain lama di footer; `llms.txt` tetap aktif di `/llms.txt` dan tag `<link rel="alternate">` tetap ada di `<head>`.
- Sebelum mengubah apa pun, tetap jalankan `git status` dan `git diff` terlebih dahulu.
- Jangan pernah menulis kredensial, token Vercel, `.env`, atau `GEMINI_API_KEY` ke dokumen maupun Git.
- Jika pengguna meminta perubahan domain lagi, perbarui file aplikasi, dokumentasi, test, dan state Vercel sekaligus. Ingat bahwa rename project Vercel tidak otomatis menghapus domain `.vercel.app` lama.
- Tinjau status Required checks pada perlindungan branch `main` di GitHub setelah workflow CI berhasil berjalan. Aktifkan aturan PR dan status check sesuai alur tim; perubahan pengaturan ini memerlukan akses administrator repository.

## 6. Tim desain di ruang kerja

Profil Codex berada di `.codex/agents/` dan skill proyek di `.agents/skills/`. Mulai dari [panduan Design Agent Team](./docs/design-agent-team.md) untuk pembagian peran, cakupan halaman, penyiapan sumber, dan validasi. `AGENTS.md` mengarahkan tugas desain ke panduan tersebut.

Skill `$dhanis-impeccable` dan profil `dhanis_impeccable_designer` mendukung perencanaan, kritik, dan penyempurnaan UI. Sumber Impeccable tercatat di `.agents/design-tools/sources.json` dan tersedia dalam cache workspace setelah penyiapan.

## 7. Peningkatan Desain Menyeluruh (Single AI Design Agent: 2026-12-25)

Audit, perbaikan antarmuka, perbaikan deep-link boot `/admin/`, dan verifikasi lintas peran telah dikerjakan secara mandiri oleh satu AI Design Agent dengan acuan `DESIGN.md`, `PRODUCT.md`, `antislop` (mode `during`), serta panduan `.agents/skills/` tanpa subagent.

### Keputusan Desain Utama
- **Hierarki Tema Gelap & Warna Semantik:** Memulihkan perbedaan teks primer (`#F4F3EF`) vs sekunder (`#B9B5AE`) pada tema gelap (`styles/tokens.css`, `404.html`), dan menghapus override rata putih pada `.alert`, `.badge`, `.form-error`, dan `.btn-danger` agar status semantik tetap jelas dan lolos kontras AA/AAA (`>= 6.14:1` di gelap, `>= 6.05:1` di terang).
- **Keterbacaan & Komponen Bersama:** Padding kanan `#right-side-nav` dibatasi ke `html[data-portal="customer"]`, bilah bawah mobile kosong disembunyikan (`.mobile-bottom-nav:empty`), tabel dokumen cetak dibungkus `.table-wrap`, `.badge` memakai `align-self: flex-start`, target sentuh `<summary>` FAQ diperbesar ke `min-height: 48px`, `.tabs-bar` mobile dibuat satu baris scrollable, dan dialog konfirmasi aksesibel (`openConfirmModal`) menggantikan `window.confirm`.
- **Alur Publik, Pelanggan & Dhanis AI:** Label tombol login footer diselaraskan menjadi `"Masuk Akun Pelanggan"`, tombol Jeda/Lanjut ditambahkan pada hero slideshow dan ribbon merek, chip filter aktif & breadcrumb semantik ditambahkan di Katalog/Detail/Blog, progres 3 langkah + rincian item langkah 3 + checkbox persetujuan privasi ditambahkan pada form sewa, strip lifecycle 6 tahap ditambahkan pada pesanan/tracking, ganti kata sandi tersedia di profil pelanggan, dan tombol Coba Ulang ditambahkan untuk gangguan koneksi Dhanis AI.
- **Portal Operasional Internal (Admin, Staff, Owner):** Transisi rute internal tidak lagi diblokir preloader layar penuh; guard rute `/admin/` menunggu `state.authHydrated` sebelum merender Login/403 sehingga deep-link `#staff-prep` langsung terbuka bersih; Admin mendapat KPI jump links, hitungan tab status, grup aksi kartu booking, badge kalender mobile ringkas (`<= 640px`), 4 ringkasan inventaris, dan tab filter pembayaran; Staff mendapat 3 kartu KPI, CTA adaptif status, progres checklist, dan peringatan BR-021 tanpa data harga/keuangan; Owner mendapat filter periode (`Semua`, `Bulan Ini`, `30d`, `90d`), persentase tertagih, tabel pendamping grafik kategori, filter status + baris total laporan CSV, dan ringkasan peran akun.
- **Cache Busting:** `sw.js` dinaikkan ke `dhanis-pro-shell-v59` (di atas `v58` dari upstream `origin/main`) dengan `?v=20261225b`.

### Hasil Verifikasi Tahap 1 (2026-12-25)
- `powershell -ExecutionPolicy Bypass -File tests\run-all.ps1`: **5/5 PASS** (termasuk `privacy.html` / `terms.html` dari `origin/main` setelah rebase).
- `python .agents/design-tools/validate.py`: **lulus** (`7 skills, 8 agents, 6 sources, 6 architecture components`).
- Chrome DevTools MCP: 0 error console, 0 overflow (`360px`-`1440px`), deep-link `/admin/#staff-prep` langsung terbuka tanpa kilasan `HTTP 403`.
- Deploy Vercel `dhanis-pro-shell-v59` (`?v=20261225b`) aktif: `GET /api/v1/health` 200 (`vercel-node-postgres`), `GET /admin/` 200, 0 error console, 0 overflow Light/Dark di `https://dhanisproduction.vercel.app/`.

## 8. Eksekusi Roadmap Tahap 2 sampai Tahap 4 (2026-12-25)

- **Tahap 2 (Security Hardening, Backup Neon & Audit Akun):**
  - Fallback password default di `tests/api-e2e.mjs` dihapus; test kini membaca `DHANIS_TEST_PASS` dari environment variable atau `.env`/`.env.local` (CI `.github/workflows/ci.yml` sudah mengisi `DHANIS_TEST_PASS` secara eksplisit). Placeholder kosong `DHANIS_TEST_PASS=` ditambahkan ke `.env.example`.
  - Ditambahkan `scripts/backup-postgres.mjs` untuk ekspor read-only seluruh tabel publik Neon Postgres ke `backups/` (di-ignore Git) beserta verifikasi integritas `--verify <file>` berbasis SHA-256 dan pengecekan 8 tabel kritis.
  - Backup diverifikasi utuh (`neon-backup-20261224-190003.json`, `152.1 KB`, `22` tabel, SHA-256 valid).
  - Audit read-only akun Neon Postgres (`users` + `roles`, tanpa `password_hash`): 6 akun (`2` Admin aktif, `1` Owner aktif, `1` Staff aktif, `1` Customer aktif, `1` Customer nonaktif).
  - Temuan skema: Neon Postgres memiliki `22` tabel dan **belum memiliki** tabel migrasi `004` (`privacy_consents`, `data_requests`) yang sudah diterapkan di MariaDB/PHP.
- **Tahap 3 (Konversi Pelanggan, Blog Reader, Staf Lapangan & Vercel E2E):**
  - `js/core/utils.js` menambahkan helper `copyTextToClipboard(text)` (`navigator.clipboard` + fallback textarea).
  - `js/views/customer.js`, `js/core/state.js`, dan `js/app.js` menambahkan banner konfirmasi pasca pengajuan (`Salin Kode Booking`, `Konfirmasi WhatsApp`, `Tutup`) serta tombol `Salin Kode` pada hasil pelacakan dan kartu pesanan.
  - `js/views/blog.js`, `js/views/home.js`, `js/app.js`, dan `styles/components.css` menambahkan halaman baca artikel penuh `#blog-detail/<id>` (`renderBlogDetail`) dengan breadcrumb semantik, gambar hero responsif, teks `65ch`, daftar poin utama, tag, tautan salin artikel, dan 2 panduan terkait (tanpa label estimasi waktu baca).
  - `admin/views/staff.js` dan `admin/app.js` menambahkan filter jadwal tugas (`Semua`, `Hari Ini`, `7 Hari Ke Depan`) beserta jumlahnya dan kolom catatan kondisi opsional (`note_<equipmentId>`) saat pengembalian unit (tetap bebas dari harga/Rp/tagihan/pembayaran).
  - Perbaikan bug `handleAiReset` di `api/_lib/ai.mjs` (`jsonOk(res, { reset: true })`).
  - Ditambahkan suite E2E produksi `tests/vercel-e2e.mjs` untuk memverifikasi header CSP, `/admin/`, `llms.txt`, kebijakan privasi/syarat, 404 `/api/index.php`, `/api/v1/health`, katalog publik, ketersediaan inventaris, proteksi `401`, `/api/v1/ai/chat`, SSE `/api/v1/ai/stream`, dan `/api/v1/ai/reset`.
- **Tahap 4 (Analitik Owner & Rilis `dhanis-pro-shell-v61`):**
  - `admin/views/owner.js` menambahkan panel **Rekap Bulanan & Utilisasi Armada** (rasio unit siap sewa, unit teralokasi aktif, tingkat tertagih periode, serta tabel rekap bulanan per `YYYY-MM` dengan baris total).
  - Perbaikan `label-content-name-mismatch` pada `#mobile-menu-btn` (`index.html`, `admin/index.html`, `js/app.js`, `admin/app.js`) dan `button.equip-zoom-link` (`js/views/catalog.js`, `js/views/home.js`) agar nama aksesibel selalu memuat label teks tampak.
  - Penyelarasan `tests/vercel-e2e.mjs`: `/api/index.php` menerima blokir `403` atau `404`, dan `/api/v1/inventory/availability` memakai parameter `start_date` & `end_date`.
  - Cache busting dinaikkan ke `?v=20261225d` (`index.html`, `admin/index.html`, `privacy.html`, `terms.html`, `sw.js`) dan `CACHE_NAME = 'dhanis-pro-shell-v61'` di `sw.js`.
  - Verifikasi produksi awal (`v60`): `node tests/vercel-e2e.mjs` **lulus seluruhnya** (`11/11` cek); Lighthouse mobile Accessibility **100**, SEO **100**, Agentic Browsing **100**, Best Practices **77** (catatan cookie pihak ketiga Google Maps); Lighthouse desktop Accessibility **100**, SEO **100**, Agentic Browsing **85** (CLS `0.228`), Best Practices **77**.

### Temuan Data Produksi & Pekerjaan Lanjutan Memerlukan Akun Eksternal
- Terdeteksi 1 entri produk uji bernama `contohh` masih berstatus `Published` di database Neon Postgres produksi; disarankan diarsipkan/dihapus dari Portal Admin (`/admin/`).
- Integrasi notifikasi WhatsApp/Email gateway resmi (mis. Fonnte/Wablas/Resend/SMTP produksi).
- Integrasi payment gateway otomatis (Midtrans / Xendit) bila beralih dari verifikasi transfer manual.
- Domain kustom produksi (mis. `dhanisproduction.com` / `.id`) jika diinginkan di atas `dhanisproduction.vercel.app`.
- Penyelarasan migrasi `004` (`privacy_consents` / `data_requests`) dan endpoint `/api/v1/privacy/data-request` ke backend Vercel Node + Neon Postgres bila formulir hak data di `privacy.html` ingin diaktifkan di Vercel.

## 9. Integrasi WebGL2 SmearCarousel di Katalog (`#catalog`, 2026-12-26)

- Dibuat modul mandiri Vanilla ES Module [smear-carousel.js](./js/components/smear-carousel.js) tanpa pustaka 3D tambahan (mempertahankan CSP ketat `script-src 'self'`, `package.json`, dan seluruh pengujian E2E).
- Spesifikasi inti: mesh bidang `72 x 12`, vertex shader GLSL ES 3.00 dengan dorongan tepi kubik dan horn flare kuadratik, fragment shader dengan `coverGLSL` (`object-fit: cover`), directional smear blur 16-tap berbasis mipmap dengan jitter IGN, SDF rounded corners + hairline border bertema, fisika spring redaman kritis (`k = 70`), drag/throw momentum, wheel horizontal/shift snapping, click-to-center (Newton-Raphson inverse bend), keyboard `ArrowLeft`/`ArrowRight`/`Home`/`End`, `ResizeObserver`, `IntersectionObserver`, `visibilitychange`, pemulihan `webglcontextlost`/`webglcontextrestored`, warm-up tekstur 1x1, pemuatan same-origin bebas CORS, dan fallback `scroll-snap-type: x mandatory` saat WebGL2 tidak tersedia atau `prefers-reduced-motion: reduce`.
- Guard filter kosong dan reset `active = 0` saat array `items` berubah mencegah crash ketika berpindah dari 9 produk ke 1 produk.
- Terintegrasi di [catalog.js](./js/views/catalog.js), [app.js](./js/app.js), [state.js](./js/core/state.js), dan [components.css](./styles/components.css) melalui view-mode switcher `"Tampilan Carousel"` / `"Tampilan Grid"`, sinkron penuh dengan pencarian SKU, urutan harga, filter kategori, navigasi `#product-detail/<slug>`, dan penghitung `"Daftar Kebutuhan"`.
- Cache busting dinaikkan ke **`dhanis-pro-shell-v76`** / `?v=20261226j` (`sw.js` juga mencache `./favicon.ico`, `./assets/icons/favicon-48.png`, `./assets/icons/favicon-96.png`, `./js/components/smear-carousel.js?v=20261226j`, `./js/views/home.js?v=20261226j`, dan `./js/views/catalog.js?v=20261226j`).
- **Perbaikan Tombol Terpotong di `SmearCarousel` (`2026-12-26`, `v76` / `?v=20261226j`):** Mengubah `.smear-carousel-shell` dari tinggi tetap (`height: 68svh; max-height: 640px;`) ke `height: auto; min-height: 0; max-height: none;`, mengatur `.smear-stage` menjadi `flex: 0 0 auto; height: clamp(280px, 42svh, 390px); min-height: 280px;`, serta memberi `flex: 0 0 auto;` pada `.smear-meta-panel` agar tombol aksi (`Hitung Estimasi Paket`, `Lihat Portofolio`, dan lainnya) tidak pernah terpotong pada layar laptop maupun desktop.
- **Logo Google Search & Favicon Standar (`2026-12-26`, `v75`):** Membuat ulang seluruh ikon persegi `#0A0A0A` (`favicon-32.png`, `favicon-48.png`, `favicon-96.png`, `favicon-144.png`, `apple-touch-icon.png`, `icon-192.png`, `icon-512.png`) dan menambahkan `favicon.ico` multi-size (`16/32/48`) di root, mendeklarasikan `<link rel="icon">` kelipatan `48px` di `index.html`, `admin/index.html`, `privacy.html`, `terms.html`, dan `404.html`, menambahkan properti `logo` (`ImageObject` `512x512`) dan skema `WebSite` (`Dhanis Production`) di JSON-LD `index.html`, menyinkronkan `manifest.webmanifest`, memperbarui `lastmod` `sitemap.xml`, serta menambahkan header cache `/favicon.ico` di `vercel.json`.
- **Pembersihan Tombol Jeda & Bar Durasi (2026-12-26, `v74` / `?v=20261226i`):** Menghapus seluruh tampilan tombol `Jeda`/`Lanjut` serta garis durasi/progress bar pada carousel `SmearCarousel` (`.smear-autoplay-btn`, `.smear-progress-track`) dan slideshow hero (`.hero-progress-track`, `#hero-progress-bar`). Rotasi otomatis pada seluruh 5 carousel dan hero slideshow tetap berjalan mulus tanpa mengubah indikator progress formulir/checklist operasional.
- **Perbaikan Auto-Rotation WebGL2 SmearCarousel (2026-12-26, `v73` / `?v=20261226h`):** Menghapus jebakan hover pada seluruh area `.smear-carousel-shell` (kini jeda hover hanya aktif pada kontrol tombol `Prev/Next`, CTA aksi, dan tombol `Jeda`/`Lanjut`), menambahkan langkah awal cepat (`<= 1.8s`), indikator progress hairline monokrom 2px, tombol manual `Jeda`/`Lanjut` (`min-height: 44px`), evaluasi `inViewport` awal via `getBoundingClientRect()`, serta query `?v=20261226h` pada seluruh sub-import ES module (`app.js`, `home.js`, `catalog.js`) agar browser tidak pernah memuat modul lama.
- **Auto-Rotating WebGL2 SmearCarousel (2026-12-26, `v72` / `?v=20261226g`):** Menambahkan dukungan `autoplay` bertahap (`segments: 3.8s`, `featured: 4.3s`, `portfolio: 3.4s`, `guides: 4.8s`, `catalog: 4.5s`), mode opsional `continuousSpeed`, `loop`, pause otomatis saat hover/focus/drag/off-screen (`IntersectionObserver` dengan `rootMargin: 120px`), cooldown `1200ms` setelah interaksi manual, cap DPR mobile `1.5`, dukungan `badge`/`ctaLabel`/`onCardAction`, `aria-live="off"` saat autoplay aktif, serta sinkronisasi dinamis `prefers-reduced-motion: reduce` (fallback CSS scroll-snap tanpa duplikasi listener).
- **Perluasan ke Beranda (`#home`, 2026-12-26):** 4 bagian utama (**Paket Berdasarkan Segmen Acara**, **Paket Utama & Perlengkapan Pilihan**, **Dokumentasi Acara di Lapangan**, dan **Catatan Lapangan & Panduan Teknis**) kini memakai WebGL2 `SmearCarousel` + view-mode switcher independen (`"Tampilan Carousel"` / `"Tampilan Grid"`), termasuk dukungan `highlights` opsional, pelepasan konteks WebGL (`WEBGL_lose_context`) saat `destroy()`, update in-place filter portofolio & estimator segmen tanpa teardown carousel lain, serta sinkron tema & fallback `prefers-reduced-motion`.
- **Full-Screen Mobile & Dock WhatsApp Reaktif Scroll (2026-12-26):** Menambahkan `viewport-fit=cover` (`index.html`, `admin/index.html`), menghapus padding kanan asimetris `54px/60px/64px` di bawah `960px` agar tampilan mobile memakai lebar layar penuh simetris dengan `env(safe-area-inset-*)`, serta mengaktifkan kembali `#right-side-nav` khusus WhatsApp di sisi kanan mobile dengan animasi scroll (`data-scroll-dir="down"` menyusut jadi ikon bulat `46x46px`, `data-scroll-dir="up"` mengembang menampilkan label `"WhatsApp"`, disertai inersia vertikal `--scroll-drift` halus dan dukungan penuh `prefers-reduced-motion`).
- **Dock Desktop Reaktif Scroll: Dhanis AI & WhatsApp (2026-12-26, `v68` / `?v=20261226d`):** Di `@media (min-width: 960px)`, `#right-side-nav` menyusut halus dari `78px` (label `"Dhanis AI"` & `"WhatsApp"` tampil, tinggi item `62px`) menjadi rail ikon ringkas `50px` (tinggi item `48px`, ikon `scale(1.1)`) saat `data-scroll-dir="down"`, mengembang kembali seketika saat `:hover` / `:focus-within` atau scroll naik (`data-scroll-dir="up"`), menggunakan inersia vertikal trailing (`maxDrift: 14px` desktop, `8px` mobile, settle `200ms`, guard lompatan `y === 0` saat pindah rute), serta menonaktifkan animasi dan menjaga dock `78px` terbuka pada `@media (prefers-reduced-motion: reduce) and (min-width: 960px)`.
- **Desktop Full-Screen & Floating Capsule Dock (2026-12-26, `v69` / `?v=20261226e`):** Mengubah `--container-max` dari `1280px` menjadi `100%` di `styles/tokens.css`, memakai gutter responsif simetris `clamp(24px, 3vw, 48px)` pada header, `#main-content`, dan footer, menghapus padding kanan asimetris `92px`, menetapkan `.nav-drawer-panel { left: 0; }`, membatasi proporsi hero pada layar lebar (`aspect-ratio: 16 / 10; max-height: 540px;` mulai `1280px`), serta memindahkan `#right-side-nav` desktop menjadi kapsul melayang kanan-bawah (`148px`, `border-radius: 16px` <-> `52px`, `border-radius: 26px` saat `data-scroll-dir="down"`, `justify-content: flex-start` + `padding-left: 15px` agar ikon stabil di tengah, `maxDrift: 18px`, settle `220ms`, hover/focus membuka kembali ke `148px`, dan tetap terbuka `148px` pada `prefers-reduced-motion: reduce`).
- **Palet Monokrom Hitam & Putih (2026-12-26, `v70` / `?v=20261226f`):** Mengubah token teks, tautan, harga, tombol aktif, dan permukaan di mode terang menjadi monokrom hitam-putih (`#000000` / `#0A0A0A` / `#4A4A4A` di atas `#FFFFFF` / `#F8F8F8` / `#F0F0F0`) dan mode gelap menjadi inversi seragam (`#FFFFFF` / `#B5B5B5` di atas `#0A0A0A` / `#141414` / `#1F1F1F`, teks `#0A0A0A` pada tombol aktif putih). Warna semantik status (`success`/`warning`/`error`/`info`), bintang rating Google, dan ikon WhatsApp tetap dipertahankan. Diselaraskan pada `styles/tokens.css`, `styles/components.css`, `js/components/smear-carousel.js`, `404.html`, `DESIGN.md`, `.impeccable/design.json`, serta matriks kontras di `tests/csp-and-assets.mjs`.

## 10. Pembaruan SEO, Animasi Tema, Ergonomi Mobile & Google OAuth Pelanggan (2026-12-26 sampai 2026-12-27, v77 sampai v84)

- **Verifikasi Google Search Console & Nama Situs (`v77`-`v78`, commit `edffb8e` & `adcab85`):** Menambahkan meta tag `google-site-verification` di `index.html` serta menyelaraskan sinyal nama situs (`WebSite` JSON-LD, `og:site_name`, `application-name`, `<title>`, `ROUTE_TITLES` dinamis di `js/app.js`, dan `manifest.webmanifest`) menjadi `dhanisproduction` dengan `alternateName` `["Dhanis Production", "Dhanis Pro"]`.
- **Animasi Studio Eclipse Dial Mode Gelap/Terang (`v79`, commit `3002435`):** Menambahkan transisi monokrom berarah (cincin gerhana tipis, rotasi bulan-matahari, dan 8 sinar mekar searah jarum jam) pada `#theme-toggle-btn` di `index.html`, `admin/index.html`, `styles/components.css`, `js/app.js`, dan `admin/app.js`, mendukung `prefers-reduced-motion: reduce`.
- **Penyempurnaan Ergonomi Mobile (`v80`, commit `bdf045e`):** Menghapus seluruh teks mikro `< 12px` di layar `360px`/`375px`, memperbesar ikon bottom nav ke `20x20px` dan logo header mobile, merapikan rasio hero `16/10` + CTA `50/50`, memperbaiki hierarki `H2` strip Dhanis AI, merapatkan `.smear-stage` mobile ke `228px`, membuat dropdown `#cat-sort` lebar `100%`, merapatkan floating WhatsApp mobile (`103x44px`), dan menata pill sosial footer menjadi grid `2x2`.
- **Pembersihan Switcher Carousel/Grid (`v81`, commit `9f8855a`):** Menghapus seluruh tombol `Tampilan Carousel` / `Tampilan Grid` pada `#home` dan `#catalog` sambil mempertahankan kelima carousel WebGL2 otomatis tetap aktif.
- **Login Pelanggan Google & Email + Persistensi Profil (`v82`-`v84`, commit `d89958b`, `24b559d`, `3bc2d4f`):**
  - Menambahkan tombol login/daftar Google, Apple (otomatis tersembunyi selama kredensial Apple Developer belum aktif), dan Email dengan logo SVG inline pada `#login` dan `#register`.
  - Menambahkan backend OAuth 2.0 / OIDC murni tanpa dependensi eksternal (`api/_lib/oauth.mjs` untuk Vercel Node.js/Postgres dan `api/oauth_service.php` untuk paritas lokal PHP/MariaDB, diblokir akses langsung `403` via `.htaccess`), dengan `state` HMAC-SHA256, `nonce`, PKCE S256, verifikasi RS256 JWKS, pembuatan tabel `user_oauth_identities` idempoten, isolasi peran internal (`admin`/`staff`/`owner` ditolak), dan log audit.
  - Menambahkan endpoint `PATCH /api/v1/auth/profile` (CSRF-protected) di kedua backend untuk menyimpan nama dan nomor WhatsApp akun pelanggan secara permanen, beserta UX pintar (lencana `Segera Aktif` otomatis hilang saat `google === true`, form email otomatis terbuka saat `google === false`, dan perbaikan bug agar ikon amplop `#login-submit-btn` tidak hilang setelah gagal login).
  - Menambahkan cakupan uji otomatis `/api/oauth_service.php` `403`, `GET /api/v1/auth/providers`, redirect `302` OAuth Google, serta guard `401`/`403` dan update profil di `tests/csp-and-assets.mjs`, `tests/api-e2e.mjs`, dan `tests/vercel-e2e.mjs` (`12/12`).
- **Aktivasi Produksi Google Cloud Console (`gen-lang-client-0343170683`):** OAuth Consent Screen `Dhanis Production` dipublikasikan **External - In production** dengan URL Privacy Policy & Terms of Service resmi, OAuth 2.0 Client ID Web `Dhanis Production Web` dibuat dengan origin dan redirect URI produksi + lokal, serta `GOOGLE_CLIENT_ID` dan `GOOGLE_CLIENT_SECRET` sudah dikonfigurasi di Vercel Environment Variables (`dhanisproduction`, tanpa pernah menyimpan nilai secret di repository).
