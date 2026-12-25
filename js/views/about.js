import {
  COMPANY_INFO,
  HQ_GALLERY,
  TRUST_STATS,
  QUALITY_STANDARDS,
  PORTFOLIO_ITEMS,
  GOOGLE_REVIEWS_META,
  LEGAL_DOCS
} from '../data.js';
import { esc, renderResponsiveImg, standardIconSvg } from '../core/utils.js';

export function renderAbout() {
  const communityFeedSpec = [
    { id: 'PF-01', tag: 'Konser' },
    { id: 'PF-04', tag: 'Wedding' },
    { id: 'PF-08', tag: 'Corporate' },
    { id: 'PF-10', tag: 'Pensi Kampus' },
    { id: 'PF-09', tag: 'Stage Lighting' },
    { id: 'PF-12', tag: 'Rigging & Power' }
  ];
  const communityItems = communityFeedSpec
    .map((entry) => {
      const pf = PORTFOLIO_ITEMS.find((p) => p.id === entry.id);
      return pf ? { pf, tag: entry.tag } : null;
    })
    .filter(Boolean);
  const serviceAreaInline = COMPANY_INFO.serviceArea.replace(/^Seluruh\b/, 'seluruh');
  const mainHq = HQ_GALLERY[0];
  const subHq = HQ_GALLERY.slice(1);

  return `
    <section class="editorial-section about-hero-grid" aria-labelledby="about-heading">
      <div>
        <h1 id="about-heading" style="margin-bottom:14px;">Tentang ${esc(COMPANY_INFO.brandName)}</h1>
        <p class="hero-lead" style="margin-bottom:14px;">
          Berbasis di Bantul, Yogyakarta sejak ${COMPANY_INFO.sinceYear}, Dhanis Production menyediakan layanan penyewaan sound system, tata cahaya panggung, layar LED videotron, genset silent, alat musik backline, dan rigging panggung lengkap dengan sound engineer dan kru lapangan.
        </p>
        <p style="font-size:0.95rem;color:var(--color-text-secondary);margin-bottom:20px;">
          Seluruh unit dirawat, diuji coba, dan dimuat ke flight case langsung dari workshop kami di ${esc(COMPANY_INFO.address)}. Kami melayani kebutuhan konser, resepsi pernikahan, acara kampus, dan kegiatan instansi di ${esc(serviceAreaInline)}.
        </p>
        <div class="stage-cta-row" style="margin-bottom:0;">
          <a href="#catalog" class="btn btn-primary btn-lg" data-nav="catalog">Lihat Katalog Alat</a>
          <a href="#rental-request" class="btn btn-secondary btn-lg" data-nav="rental-request">Ajukan Permintaan Sewa</a>
          <a class="btn btn-secondary btn-lg" href="${esc(COMPANY_INFO.whatsappUrl)}" target="_blank" rel="noopener noreferrer">WhatsApp 24 Jam</a>
        </div>
      </div>

      <div class="about-hq-gallery">
        ${
          mainHq
            ? `
          <button type="button" class="hq-photo-tile about-hq-main-tile" data-lightbox-hq="0" aria-label="Perbesar foto: ${esc(mainHq.caption)}">
            <span class="hq-photo-frame">
              <img src="${esc(mainHq.src)}" alt="${esc(mainHq.alt)}" width="800" height="540" loading="eager" decoding="async">
            </span>
            <span class="hq-photo-label">${esc(mainHq.caption)}</span>
          </button>`
            : ''
        }
        <div class="about-hq-subgrid">
          ${subHq
            .map(
              (hq, idx) => `
            <button type="button" class="hq-photo-tile" data-lightbox-hq="${idx + 1}" aria-label="Perbesar foto: ${esc(hq.caption)}">
              <span class="hq-photo-frame">
                <img src="${esc(hq.src)}" alt="${esc(hq.alt)}" width="400" height="280" loading="lazy" decoding="async">
              </span>
              <span class="hq-photo-label">${esc(hq.caption)}</span>
            </button>`
            )
            .join('')}
        </div>
      </div>
    </section>

    <section class="editorial-section" aria-labelledby="about-stats-heading">
      <div class="page-header" style="margin-bottom:20px;border-bottom:none;padding-bottom:0;">
        <div>
          <h2 id="about-stats-heading">Statistik Pengalaman &amp; Kapasitas</h2>
          <p class="page-desc">Rekam jejak operasional lapangan di Yogyakarta dan Jawa Tengah sejak tahun ${COMPANY_INFO.sinceYear}.</p>
        </div>
      </div>
      <dl class="about-stats-ledger">
        ${TRUST_STATS.map(
          (st) => `
          <div class="about-stat-cell">
            <span class="about-stat-tick" aria-hidden="true"></span>
            <dt class="about-stat-label">${esc(st.label)}</dt>
            <dd class="about-stat-value">${esc(st.isDecimal ? Number(st.target).toFixed(1) : Number(st.target).toLocaleString('id-ID'))}${esc(st.suffix)}</dd>
          </div>`
        ).join('')}
      </dl>
    </section>

    <section class="editorial-section" aria-labelledby="about-adv-heading">
      <div class="page-header" style="margin-bottom:20px;border-bottom:none;padding-bottom:0;">
        <div>
          <h2 id="about-adv-heading">Keunggulan Layanan &amp; Standar Lapangan</h2>
          <p class="page-desc">Prosedur kerja rutin mulai dari pengecekan unit di gudang hingga pengawalan acara oleh teknisi kami.</p>
        </div>
      </div>
      <div class="about-advantages-ledger">
        ${QUALITY_STANDARDS.map(
          (std) => `
          <article class="about-advantage-row">
            <span class="standard-icon-mark" aria-hidden="true">${standardIconSvg(std.icon)}</span>
            <div>
              <h3 style="font-size:1.05rem;margin-bottom:4px;">${esc(std.title)}</h3>
              <p style="font-size:0.9rem;color:var(--color-text-secondary);margin:0;">${esc(std.desc)}</p>
            </div>
          </article>`
        ).join('')}
      </div>
      <div class="about-ops-strip">
        <div>
          <strong>Konsultasi 24 Jam</strong>
          <span>${esc(COMPANY_INFO.availabilityNote)}</span>
        </div>
        <div>
          <strong>Kebijakan DP &amp; Pelunasan</strong>
          <span>${esc(COMPANY_INFO.dpPolicy)}</span>
        </div>
        <div>
          <strong>Survei &amp; Cek Unit Langsung</strong>
          <span>Panitia acara dipersilakan mengecek fisik alat di workshop Bantul sebelum acara.</span>
        </div>
      </div>
    </section>

    <section class="editorial-section instagram-editorial" aria-labelledby="about-ig-heading">
      <div class="instagram-head">
        <div class="instagram-identity">
          <span class="instagram-icon-badge" aria-hidden="true">
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">
              <rect x="2" y="2" width="20" height="20" rx="5" ry="5"/>
              <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z"/>
              <line x1="17.5" y1="6.5" x2="17.51" y2="6.5"/>
            </svg>
          </span>
          <div>
            <h2 id="about-ig-heading" style="margin:0 0 4px;">Komunitas Instagram ${esc(COMPANY_INFO.brandHandle)}</h2>
            <p style="margin:0;font-size:0.9rem;color:var(--color-text-secondary);">
              <strong>${esc(COMPANY_INFO.instagramFollowers)} Pengikut</strong> &middot; Dokumentasi setting panggung konser, resepsi wedding, dan acara terbaru di Yogyakarta.
            </p>
          </div>
        </div>
        <div style="display:flex;flex-wrap:wrap;gap:8px 16px;align-items:center;">
          <a class="btn btn-primary" href="https://www.instagram.com/soundsystemjogja.id/" target="_blank" rel="noopener noreferrer">Ikuti @soundsystemjogja.id</a>
          <a href="#portfolio" class="equip-zoom-link" data-nav="portfolio">Lihat portofolio lengkap</a>
        </div>
      </div>

      <div class="instagram-grid">
        ${communityItems
          .map(
            ({ pf, tag }) => `
          <button type="button" class="instagram-tile" data-lightbox-pf="${esc(pf.id)}" aria-label="Lihat dokumentasi ${esc(pf.title)}">
            <span class="instagram-tile-frame">
              ${renderResponsiveImg(pf.src, `${pf.title}: ${pf.subtitle}`, {
                className: 'instagram-tile-img',
                width: 480,
                height: 360
              })}
            </span>
            <span class="instagram-tile-label">${esc(tag)}</span>
          </button>`
          )
          .join('')}
      </div>

      <div class="instagram-foot">
        <span>Rating Google Maps: <strong style="color:var(--color-text-primary);">${GOOGLE_REVIEWS_META.score.toFixed(1)}/5.0</strong> (${GOOGLE_REVIEWS_META.totalCount} ulasan terverifikasi)</span>
        <a class="reviews-inline-link" href="${esc(COMPANY_INFO.mapsUrl)}" target="_blank" rel="noopener noreferrer">Lokasi Workshop Bantul di Google Maps</a>
      </div>
    </section>
  `;
}

export function renderLegalPage(kind) {
  const doc = LEGAL_DOCS[kind];
  if (!doc) {
    return `<div class="state-box" style="max-width:600px;margin:24px auto;"><h1>Dokumen tidak ditemukan</h1><p class="page-desc">Tautan dokumen legal yang Anda buka tidak tersedia.</p><a href="#home" class="btn btn-primary" data-nav="home">Kembali ke Beranda</a></div>`;
  }
  const breadcrumbLabel = kind === 'privacy' ? 'Kebijakan Privasi' : 'Syarat & Ketentuan Sewa';
  const sectionsHtml = doc.sections
    .map(
      (sec) => `
      <section class="legal-section">
        <h2>${esc(sec.heading)}</h2>
        <ul>
          ${sec.items.map((item) => `<li>${esc(item)}</li>`).join('')}
        </ul>
      </section>`
    )
    .join('');

  return `
    <article class="legal-page-article">
      <nav class="breadcrumb-nav" aria-label="Breadcrumb">
        <ol class="breadcrumb-list">
          <li><a href="#home" class="breadcrumb-link" data-nav="home">Beranda</a></li>
          <li aria-hidden="true">/</li>
          <li aria-current="page">${esc(breadcrumbLabel)}</li>
        </ol>
      </nav>

      <header class="page-header" style="margin-bottom:20px;">
        <div>
          <h1>${esc(doc.title)}</h1>
          <p class="page-desc">${esc(doc.updated)}</p>
        </div>
        <div class="page-actions">
          <a href="#home" class="btn btn-secondary" data-nav="home">Kembali ke Beranda</a>
        </div>
      </header>

      <div class="card legal-prose legal-page-body">
        ${sectionsHtml}
        <div class="legal-page-actions">
          <a class="btn btn-primary" href="${esc(COMPANY_INFO.whatsappUrl)}" target="_blank" rel="noopener noreferrer">Tanya Admin via WhatsApp</a>
          <a class="btn btn-secondary" href="mailto:${esc(COMPANY_INFO.email)}">Kirim Email Resmi</a>
          ${kind === 'privacy' ? `<a class="btn btn-secondary" href="./privacy.html#data-request-form">Formulir Permintaan Data</a>` : `<a class="btn btn-secondary" href="#privacy" data-nav="privacy">Lihat Kebijakan Privasi</a>`}
        </div>
      </div>
    </article>
  `;
}

export function renderTerms() {
  return renderLegalPage('terms');
}

export function renderPrivacy() {
  return renderLegalPage('privacy');
}
