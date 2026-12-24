# Dhanis Pro Design Agent Team

Tim ini menyediakan peran dan alur kerja desain untuk seluruh antarmuka Dhanis Pro. Profil agen berada di `.codex/agents/`. Skill proyek berada di `.agents/skills/`. Panduan ini menjelaskan kapan setiap peran digunakan dan bagaimana hasilnya disatukan.

## Mulai menggunakan tim

Di Codex, buka proyek dari direktori akar. Minta `$dhanis-design-team` untuk meninjau, merancang, atau menerapkan perubahan. Contoh permintaan berikut dapat digunakan langsung.

> Gunakan `$dhanis-design-team` untuk meninjau alur permintaan sewa dari katalog sampai pesanan. Berikan temuan berdasarkan berkas yang ada, usulan perbaikan, dan kriteria penerimaan. Jangan ubah aplikasi dulu.

> Gunakan `$dhanis-design-team` dan `$dhanis-impeccable` untuk memperbaiki tampilan jadwal staf pada layar ponsel. Terapkan perubahan terarah, periksa hasil di browser, dan laporkan bukti yang tersedia.

Untuk pembagian kerja, minta Codex menggunakan profil yang sesuai, misalnya `dhanis_experience_researcher` dan `dhanis_interaction_designer`. Codex mengumpulkan hasil dari agen yang dijalankan. Ketersediaan delegasi mengikuti kemampuan serta izin sesi. Tugas kecil dapat dijalankan satu agen secara berurutan.

Jika sumber upstream belum tersedia, jalankan perintah berikut dari akar proyek ketika akses jaringan diizinkan.

```powershell
powershell -File .agents/design-tools/setup.ps1
```

Sumber disimpan di `tmp/dhanis-design-tools/`, yang diabaikan Git. Untuk mengambil satu sumber saja, gunakan `-Source uiux`, `-Source taste`, `-Source diagram`, `-Source understand`, `-Source archify`, atau `-Source impeccable`. Penyiapan sumber tidak memasang dependensi runtime, hook, atau pengaturan global. Skrip berhenti jika direktori sumber yang sudah ada memakai versi berbeda atau tidak lengkap. Lihat manifest `.agents/design-tools/sources.json` untuk versi yang dipakai.

Impeccable tersedia melalui skill proyek `$dhanis-impeccable`. Skill `$impeccable` yang sudah terpasang di Codex juga dapat digunakan. Untuk memakai launcher dari sumber proyek, arahkan `IMPECCABLE_HOME` ke `tmp/dhanis-design-tools/impeccable-runtime/` pada sesi PowerShell agar cache tetap berada di workspace. Launcher dapat mengunduh engine saat pertama dijalankan. Hook dan perubahan pengaturan global tetap memerlukan permintaan tersendiri.

Untuk memeriksa profil, tautan, dan peta arsitektur, jalankan perintah berikut dengan Python 3.11 atau lebih baru.

```powershell
python .agents/design-tools/validate.py
python .agents/design-tools/validate.py --check-sources
```

Perintah kedua juga memeriksa versi checkout sumber lokal. Jalankan setelah penyiapan sumber.

## Peran dan hasil kerja

| Profil | Tanggung jawab | Hasil yang diserahkan |
| --- | --- | --- |
| `dhanis_design_lead` | Menentukan cakupan, memilih peran, menyatukan keputusan | Brief, prioritas, pemilik berkas, dan keputusan akhir |
| `dhanis_experience_researcher` | Menelusuri tujuan pengguna, rute, status, dan bukti | Peta perjalanan dengan lokasi berkas dan celah informasi |
| `dhanis_visual_designer` | Menentukan hierarki, foto, tipografi, dan pemakaian token | Arah visual untuk tema terang dan gelap serta layar sempit |
| `dhanis_impeccable_designer` | Menyusun arah dan mengkritik kualitas tampilan dengan panduan Impeccable | Temuan berprioritas, usulan penyempurnaan, dan kriteria penerimaan |
| `dhanis_interaction_designer` | Merancang navigasi, formulir, fokus, dan umpan balik | Spesifikasi interaksi dan kriteria penerimaan |
| `dhanis_diagram_designer` | Menjelaskan alur, serah-terima, dan hubungan komponen | Diagram bersumber serta ringkasan teks |
| `dhanis_ui_implementer` | Menerapkan perubahan yang disetujui pada berkas yang ditugaskan | Perubahan terarah, hasil pemeriksaan, dan catatan versi aset |
| `dhanis_design_reviewer` | Memeriksa hasil terhadap brief, aksesibilitas, dan tampilan | Temuan terurut berdasarkan dampak dengan bukti pengamatan |

Koordinator menetapkan satu pemilik penulisan untuk setiap berkas. Peneliti dan peninjau mengembalikan temuan tanpa mengubah aplikasi. Peninjau mencatat halaman atau peran yang belum dapat diperiksa.

## Sumber desain

| Sumber | Pemakaian dalam proyek |
| --- | --- |
| [Taste Skill](https://github.com/Leonxlnx/taste-skill) | Arah visual, hierarki, foto nyata, dan bahasa yang jelas. Skill proyek `$dhanis-taste` menyesuaikannya dengan merek Dhanis. |
| [Diagram Design](https://github.com/cathrynlavery/diagram-design) | Diagram editorial untuk perjalanan, status, serta serah-terima. Gunakan `$dhanis-diagram-design`. |
| [Understand Anything](https://github.com/KnowifyLab/Understand-Anything) | Pemetaan domain, peran, langkah, dan sumber. Gunakan `$dhanis-understand` untuk menelusuri area terkait. |
| [Archify](https://github.com/tt-a1i/archify) | Diagram hubungan komponen dan alur kerja dengan bukti dari berkas. Gunakan `$dhanis-archify`. |
| [UI/UX Pro Max](https://github.com/nextlevelbuilder/ui-ux-pro-max-skill) | Rujukan pola formulir, navigasi, dan visualisasi data. Gunakan `$dhanis-ui-ux-pro-max` dan cocokkan saran dengan sistem desain proyek. |
| [Impeccable](https://github.com/pbakaus/impeccable) | Perencanaan, kritik, dan penyempurnaan tampilan. Gunakan `$dhanis-impeccable` untuk memilih panduan sesuai tujuan halaman dan mencatat bukti. |

`DESIGN.md` menentukan warna, tipografi, bentuk, dan jarak. `PRODUCT.md` menentukan identitas serta aturan bisnis. `HANDOFF.md` memberi konteks proyek terakhir. Untuk perubahan kode, ikuti `AGENTS.md` dan aturan workspace yang berlaku.

Sumber upstream tersedia sebagai checkout lokal setelah penyiapan. Skill proyek adalah pengarah yang dapat ditemukan Codex dan merujuk ke sumber tersebut. Nama upstream tidak otomatis muncul dalam pemilih skill Codex. Beberapa kemampuan upstream memerlukan dependensi tambahan. Pemetaan domain dalam panduan ini belum menghasilkan grafik interaktif Understand Anything.

## Cakupan antarmuka

Gunakan tabel ini untuk memilih bagian yang terdampak. Lokasi berkas adalah titik awal penelusuran, lalu periksa implementasi aktual sebelum menyimpulkan perilaku.

| Area | Pengguna dan tujuan | Titik awal | Perhatian desain |
| --- | --- | --- | --- |
| Beranda dan Tentang | Pengunjung memahami layanan dan cara menghubungi Dhanis | `js/views/home.js`, `js/views/about.js` | Foto nyata, informasi layanan, tindakan utama, potongan foto pada ponsel |
| Katalog dan detail | Pelanggan membandingkan perlengkapan dan tanggal | `js/views/catalog.js` | Pencarian, filter, spesifikasi, ketersediaan, hasil kosong |
| Portofolio dan blog | Pengunjung melihat contoh pekerjaan dan panduan | `js/views/catalog.js`, `js/views/blog.js` | Hierarki baca, galeri, navigasi kembali, gambar |
| Permintaan sewa | Pelanggan menyusun dan mengirim permintaan | `js/views/customer.js`, `js/views/home.js` | Rentang tanggal, ringkasan, estimasi, umpan balik formulir |
| Pesanan dan profil | Pelanggan melacak pesanan dan memahami langkah berikutnya | `js/views/customer.js` | Status penawaran, tagihan, pembayaran, serta pesan saat data belum tersedia |
| Dhanis AI | Pelanggan dan admin memperoleh bantuan yang relevan | `js/views/customer.js`, `js/ai-agent.js`, `admin/views/admin.js` | Kondisi menunggu, respons bertahap, kegagalan, dan cara mencoba lagi |
| Admin | Admin mengelola permintaan, penawaran, inventaris, tagihan, pembayaran, pelanggan, dan konten | `admin/views/admin.js`, `admin/app.js` | Daftar yang mudah dipindai, tindakan per status, konfirmasi, dan hasil perubahan |
| Staff | Staf melihat jadwal, menyiapkan, mengirim, serta mencatat pengembalian | `admin/views/staff.js`, `admin/app.js` | Urutan tugas lapangan, checklist, kondisi alat. Informasi harga dan pembayaran tidak tampil bagi staf. |
| Owner | Pemilik melihat ringkasan, laporan, dan pengelolaan pengguna internal | `admin/views/owner.js` | Kejelasan satuan, periode, sumber angka, tabel pendamping grafik |
| Navigasi dan komponen bersama | Semua peran berpindah halaman dan menggunakan kontrol yang konsisten | `js/app.js`, `js/core/ui.js`, `styles/tokens.css`, `styles/components.css` | Fokus, menu ponsel, dialog, tema, target sentuh, dan konsistensi |

## Alur kerja dan serah-terima

1. Koordinator mencatat tujuan, area, batas perubahan, dan kriteria penerimaan.
2. Peneliti memeriksa alur aktual serta mencatat lokasi sumber dan status penting.
3. Desainer visual dan interaksi menyusun usulan yang sesuai dengan identitas serta kebutuhan tiap peran. Desainer Impeccable meninjau hierarki, komposisi, dan detail saat diperlukan. Diagram digunakan jika memperjelas hubungan.
4. Koordinator menyelesaikan perbedaan usulan dan menetapkan berkas yang boleh diubah. Implementer bekerja setelah cakupan penerapan jelas.
5. Peninjau memeriksa hasil pada ukuran layar dan tema yang relevan. Koordinator menggabungkan bukti, keterbatasan, dan tindak lanjut.

Lihat [diagram alur tim](design-agent-team/workflow.html) untuk hubungan antarperan dan [peta antarmuka](design-agent-team/website-map.svg) untuk hubungan komponen utama. [Masukan Archify](design-agent-team/website.architecture.json) dapat digunakan kembali untuk menghasilkan diagram interaktif. Peta SVG dirapikan dengan warna dan tipografi Dhanis.

## Kriteria peninjauan

- Tujuan halaman, tindakan utama, dan langkah berikutnya mudah dikenali.
- Gunakan Bahasa Indonesia yang spesifik. Klaim, harga, foto, dan testimoni mengikuti sumber proyek.
- Periksa tampilan pada lebar 360, 375, 768, 1024, dan 1440 piksel sesuai relevansi. Target interaktif minimal 44 piksel.
- Teks biasa memenuhi rasio kontras minimal 4,5:1. Teks besar dan indikator antarmuka yang penting memenuhi minimal 3:1. Periksa tema terang dan gelap.
- Uji navigasi keyboard, fokus yang terlihat, label formulir, dan keadaan kosong, memuat, gagal, serta berhasil sesuai alur.
- Catat berkas atau tangkapan yang mendukung temuan. Tandai pemeriksaan yang belum dilakukan.
- Untuk perubahan aplikasi, ikuti ketentuan versi aset dan verifikasi proyek dalam `AGENTS.md`.

## Hasil penerapan sumber pada penyusunan tim

Pemetaan awal mengambil rute dan tampilan dari `js/views/`, `js/app.js`, serta `admin/views/`. Pemindai konteks Understand Anything dijalankan pada salinan terbatas berkas antarmuka. Hasilnya memuat sembilan berkas sumber dan sembilan tanda tangan berkas. Peta cakupan di atas disusun dari sumber tersebut dan `PRODUCT.md`.

Taste Skill memberi opsi arah untuk katalog perlengkapan. Tim mempertahankan warna, tipografi, dan foto yang ditetapkan dalam `DESIGN.md`. Pencarian UI/UX Pro Max untuk pesan validasi dan fokus menghasilkan saran mempertahankan isian, mengumumkan kesalahan, serta menampilkan fokus yang jelas. Saran ini menjadi kriteria desain. Status penerapannya pada setiap halaman masih perlu diperiksa.

Diagram Design dipakai untuk menyusun alur tim. Archify dipakai untuk menyiapkan peta hubungan antarmuka. Canva diperiksa untuk referensi merek Dhanis dan tidak menampilkan kit merek yang cocok. Panduan visual proyek tetap menjadi acuan.
