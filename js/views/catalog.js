import { CATEGORIES, PORTFOLIO_CATEGORIES, PORTFOLIO_ITEMS } from '../data.js';
import { calculateAvailability } from '../ai-agent.js';
import { esc, rp, todayISO, hasLocalPhpApi, renderResponsiveImg, isPublishedEquipment } from '../core/utils.js';
import { state } from '../core/state.js';
import { showToast, pulseSwap, renderBrandLoader } from '../core/ui.js';
import { createSmearCarousel } from '../components/smear-carousel.js?v=20261226j';

let activeCarousel = null;
let activeCatalogCallbacks = null;

function mapEquipmentToSmearItems(items) {
  return items.map((item) => ({
    id: item.id,
    slug: item.slug || item.id,
    sku: item.sku,
    category: item.categoryLabel,
    title: item.name,
    caption: item.shortDesc || `${item.brand} · ${item.model}`,
    src: item.image || './assets/images/portfolio/portfolio-01.jpg',
    alt: item.imageAlt || item.name,
    price: item.showPrice !== false ? rp(item.unitPrice) : 'Hubungi Admin',
    unit: item.showPrice !== false ? item.priceUnit : 'Penawaran khusus'
  }));
}

export function destroyCatalogShowcase() {
  if (activeCarousel) {
    activeCarousel.destroy();
    activeCarousel = null;
  }
}

export function syncCatalogShowcaseTheme() {
  activeCarousel?.syncTheme?.();
}

export function mountCatalogShowcase(callbacks = null) {
  if (callbacks && typeof callbacks === 'object') {
    activeCatalogCallbacks = callbacks;
  }
  if (state.route !== 'catalog' || state.catalogViewMode !== 'carousel') {
    destroyCatalogShowcase();
    return;
  }
  const items = getFilteredCatalogItems();
  if (items.length === 0) {
    destroyCatalogShowcase();
    return;
  }
  const host = document.getElementById('catalog-smear-root');
  if (!host) {
    destroyCatalogShowcase();
    return;
  }
  destroyCatalogShowcase();
  const cbs = activeCatalogCallbacks || {};
  activeCarousel = createSmearCarousel(host, {
    items: mapEquipmentToSmearItems(items),
    autoplay: 4.5,
    smear: 0.35,
    flare: 0.35,
    depth: 0.18,
    spacing: 1.08,
    radius: 14,
    onViewSpec: typeof cbs.onViewSpec === 'function' ? cbs.onViewSpec : null,
    onAddToList: typeof cbs.onAddToList === 'function' ? cbs.onAddToList : null
  });
}

export function renderFlagshipProductCard(item) {
  const imgSrc = item.image || './assets/images/hero/hero-banner.webp';
  const imgAlt = item.imageAlt || item.name;
  return `
    <article class="flagship-card">
      <div>
        <div class="equip-visual">
          ${renderResponsiveImg(imgSrc, imgAlt, {
            className: 'equip-photo',
            width: 640,
            height: 400,
            sizes: '(max-width: 900px) 92vw, 640px'
          })}
        </div>
        <div class="equip-meta-bar">
          <span style="font-size:0.78rem;font-weight:700;color:var(--color-text-secondary);">${esc(item.sku)} &middot; ${esc(item.brand)} &middot; ${esc(item.categoryLabel)}</span>
          <button type="button" class="equip-zoom-link" data-lightbox-eq="${esc(item.id)}" aria-label="Lihat foto penuh: ${esc(item.name)}">Lihat foto penuh</button>
        </div>
      </div>
      <div style="min-width:0;">
        <h3 style="font-size:clamp(1.25rem, 2vw, 1.55rem);margin-bottom:6px;">${esc(item.name)}</h3>
        <p style="font-size:0.92rem;color:var(--color-text-secondary);margin-bottom:12px;">${esc(item.shortDesc)}</p>
        <ul class="spec-list">
          ${(item.specs || [])
            .slice(0, 4)
            .map((s) => `<li class="spec-row"><span class="spec-key">${esc(s.label)}</span><span class="spec-val">${esc(s.value)}</span></li>`)
            .join('')}
        </ul>
        <div style="display:flex;justify-content:space-between;align-items:baseline;gap:8px;flex-wrap:wrap;margin:14px 0;">
          <span style="font-weight:800;font-size:1.25rem;font-variant-numeric:tabular-nums;color:var(--color-accent-ink);">${item.showPrice ? rp(item.unitPrice) : 'Hubungi Admin'}</span>
          <span style="font-size:0.8rem;color:var(--color-text-secondary);">${item.showPrice ? esc(item.priceUnit) : 'Penawaran khusus'}</span>
        </div>
        <div style="display:flex;flex-wrap:wrap;gap:10px;">
          <a href="#product-detail/${encodeURIComponent(item.id)}" class="btn btn-primary" style="flex:1;" data-detail-id="${esc(item.id)}">Lihat Spesifikasi Lengkap</a>
          <button type="button" class="btn btn-secondary" data-add-draft="${esc(item.id)}">+ Daftar Kebutuhan</button>
        </div>
      </div>
    </article>`;
}

export function renderProductCard(item) {
  const imgSrc = item.image || './assets/images/hero/hero-banner.webp';
  const imgAlt = item.imageAlt || item.name;
  return `
    <article class="card card-interactive" style="display:flex;flex-direction:column;justify-content:space-between;">
      <div>
        <div class="equip-visual">
          ${renderResponsiveImg(imgSrc, imgAlt, {
            className: 'equip-photo',
            width: 480,
            height: 300,
            sizes: '(max-width: 640px) 92vw, (max-width: 1024px) 46vw, 380px'
          })}
        </div>
        <div class="equip-meta-bar">
          <span style="font-size:0.78rem;font-weight:700;color:var(--color-text-secondary);">${esc(item.sku)} &middot; ${esc(item.categoryLabel)}</span>
          <button type="button" class="equip-zoom-link" data-lightbox-eq="${esc(item.id)}" aria-label="Lihat foto penuh: ${esc(item.name)}">Lihat foto penuh</button>
        </div>
        <h3 style="margin-bottom:4px;">${esc(item.name)}</h3>
        <p style="font-size:0.85rem;color:var(--color-text-secondary);margin-bottom:10px;">${esc(item.brand)} &middot; ${esc(item.model)}</p>
        <p style="font-size:0.9rem;">${esc(item.shortDesc)}</p>
        <ul class="spec-list">
          ${(item.specs || [])
            .slice(0, 3)
            .map((s) => `<li class="spec-row"><span class="spec-key">${esc(s.label)}</span><span class="spec-val">${esc(s.value)}</span></li>`)
            .join('')}
        </ul>
      </div>
      <div>
        <div style="display:flex;justify-content:space-between;align-items:baseline;margin:10px 0 12px;">
          <span style="font-weight:800;font-size:1.05rem;font-variant-numeric:tabular-nums;">${item.showPrice ? `${rp(item.unitPrice)}` : 'Hubungi Admin'}</span>
          <span style="font-size:0.78rem;color:var(--color-text-secondary);">${item.showPrice ? esc(item.priceUnit) : 'Penawaran khusus'}</span>
        </div>
        <p style="font-size:0.75rem;color:var(--color-text-secondary);margin-bottom:12px;">Ketersediaan unit dicek sesuai tanggal acara Anda.</p>
        <div style="display:flex;flex-wrap:wrap;gap:8px;">
          <a href="#product-detail/${encodeURIComponent(item.id)}" class="btn btn-primary" style="flex:1;" data-detail-id="${esc(item.id)}">Lihat Spesifikasi</a>
          <button type="button" class="btn btn-secondary" data-add-draft="${esc(item.id)}">+ Daftar</button>
        </div>
      </div>
    </article>`;
}

function getFilteredCatalogItems() {
  let items = state.equipment.filter((e) => isPublishedEquipment(e));
  if (state.catalogCategory !== 'all') {
    items = items.filter((e) => e.category === state.catalogCategory);
  }
  if (state.catalogQuery.trim()) {
    const q = state.catalogQuery.trim().toLowerCase();
    items = items.filter(
      (e) =>
        e.name.toLowerCase().includes(q) ||
        e.sku.toLowerCase().includes(q) ||
        e.brand.toLowerCase().includes(q) ||
        e.shortDesc.toLowerCase().includes(q)
    );
  }
  if (state.catalogSort === 'price-asc') items = [...items].sort((a, b) => a.unitPrice - b.unitPrice);
  if (state.catalogSort === 'price-desc') items = [...items].sort((a, b) => b.unitPrice - a.unitPrice);
  return items;
}

function renderCatalogResultsInner(items) {
  if (items.length === 0) {
    return `<div class="state-box"><h3>Unit yang dicari belum ditemukan</h3><p class="page-desc">Coba ubah kata kunci pencarian, pilih kategori lain, atau tanyakan saran paket yang sesuai untuk acara Anda.</p><div style="display:flex;gap:8px;flex-wrap:wrap;justify-content:center;"><button type="button" class="btn btn-secondary" id="catalog-reset-btn">Reset Filter</button><a href="#ai-customer" class="btn btn-primary" data-nav="ai-customer">Tanya Paket Acara</a></div></div>`;
  }
  if (state.catalogViewMode === 'carousel') {
    return `<div id="catalog-smear-root" class="smear-carousel-host"></div>`;
  }
  return `<div class="grid-3">${items.map((item) => renderProductCard(item)).join('')}</div>`;
}

function renderCatalogActiveFiltersHtml() {
  const chips = [];
  if (state.catalogCategory !== 'all') {
    const cat = CATEGORIES.find((c) => c.slug === state.catalogCategory);
    chips.push(`<button type="button" class="filter-chip" id="catalog-clear-cat" aria-label="Hapus filter kategori ${esc(cat?.name || state.catalogCategory)}">Kategori: ${esc(cat?.name || state.catalogCategory)} <span aria-hidden="true">&times;</span></button>`);
  }
  if (state.catalogQuery.trim()) {
    chips.push(`<button type="button" class="filter-chip" id="catalog-clear-query" aria-label="Hapus kata kunci ${esc(state.catalogQuery.trim())}">Cari: "${esc(state.catalogQuery.trim())}" <span aria-hidden="true">&times;</span></button>`);
  }
  if (state.catalogSort !== 'default') {
    const sortLabel = state.catalogSort === 'price-asc' ? 'Harga Terendah' : 'Harga Tertinggi';
    chips.push(`<button type="button" class="filter-chip" id="catalog-clear-sort" aria-label="Hapus urutan ${esc(sortLabel)}">Urutan: ${esc(sortLabel)} <span aria-hidden="true">&times;</span></button>`);
  }
  if (chips.length === 0) return '';
  return `<div class="filter-active-bar" role="region" aria-label="Filter katalog aktif">${chips.join('')}<button type="button" class="btn btn-ghost" id="catalog-reset-btn">Reset Semua Filter</button></div>`;
}

export function updateCatalogResultsUI() {
  const items = getFilteredCatalogItems();
  const heading = document.getElementById('catalog-results-heading');
  const container = document.getElementById('catalog-results-body');
  const activeBarWrap = document.getElementById('catalog-active-filters');
  if (heading) heading.textContent = `Daftar Perlengkapan (${items.length} produk)`;
  if (activeBarWrap) activeBarWrap.innerHTML = renderCatalogActiveFiltersHtml();

  document.querySelectorAll('[data-cat-tab]').forEach((el) => {
    el.setAttribute('aria-pressed', el.dataset.catTab === state.catalogCategory ? 'true' : 'false');
  });
  document.querySelectorAll('[data-catalog-view]').forEach((el) => {
    el.setAttribute('aria-pressed', el.dataset.catalogView === state.catalogViewMode ? 'true' : 'false');
  });

  if (!container) return;
  const existingHost = document.getElementById('catalog-smear-root');
  if (state.catalogViewMode === 'carousel' && activeCarousel && existingHost && items.length > 0) {
    activeCarousel.updateItems(mapEquipmentToSmearItems(items));
    return;
  }

  destroyCatalogShowcase();
  container.innerHTML = renderCatalogResultsInner(items);
  if (state.catalogViewMode === 'carousel' && items.length > 0) {
    mountCatalogShowcase(activeCatalogCallbacks);
  } else {
    pulseSwap(container);
  }
}

export function renderCatalog() {
  const items = getFilteredCatalogItems();
  return `
    <div class="page-header">
      <div>
        <h1>Katalog Perlengkapan Event</h1>
        <p class="page-desc">Jelajahi paket sound system, mixer digital, mikrofon, lighting, LED screen, alat musik backline, genset silent, dan rigging panggung.</p>
      </div>
      <div class="page-actions">
        <a href="#ai-customer" class="btn btn-secondary" data-nav="ai-customer">Tanya Dhanis AI</a>
        <a href="#rental-request" id="catalog-draft-link" class="btn btn-primary" data-nav="rental-request">Daftar Kebutuhan (${state.reqDraft.items.length})</a>
      </div>
    </div>

    <div class="catalog-toolbar">
      <div class="catalog-controls-row">
        <div class="form-group" style="margin-bottom:0;">
          <label for="cat-search" class="form-label">Cari Perlengkapan / SKU</label>
          <input id="cat-search" type="search" class="form-control" value="${esc(state.catalogQuery)}" placeholder="Contoh: Line Array, Genset, Shure, SS-PS-10K">
        </div>
        <div class="form-group" style="margin-bottom:0;">
          <label for="cat-sort" class="form-label">Urutkan</label>
          <select id="cat-sort" class="form-control">
            <option value="default" ${state.catalogSort === 'default' ? 'selected' : ''}>Urutan Standar</option>
            <option value="price-asc" ${state.catalogSort === 'price-asc' ? 'selected' : ''}>Harga Terendah</option>
            <option value="price-desc" ${state.catalogSort === 'price-desc' ? 'selected' : ''}>Harga Tertinggi</option>
          </select>
        </div>
      </div>
      <div class="tabs-bar catalog-filter-strip" role="group" aria-label="Filter kategori produk">
        ${CATEGORIES.map(
          (c) => `<button type="button" class="tab-btn" aria-pressed="${state.catalogCategory === c.slug}" data-cat-tab="${esc(c.slug)}">${esc(c.name)}</button>`
        ).join('')}
      </div>
      <div id="catalog-active-filters">${renderCatalogActiveFiltersHtml()}</div>
    </div>

    <section aria-labelledby="catalog-results-heading">
      <div class="catalog-results-header">
        <h2 id="catalog-results-heading" style="font-size:1.1rem;margin:0;">Daftar Perlengkapan (${items.length} produk)</h2>
        <div class="catalog-view-switch" role="group" aria-label="Pilih tampilan katalog">
          <button type="button" class="tab-btn" data-catalog-view="carousel" aria-pressed="${state.catalogViewMode === 'carousel'}">Tampilan Carousel</button>
          <button type="button" class="tab-btn" data-catalog-view="grid" aria-pressed="${state.catalogViewMode === 'grid'}">Tampilan Grid</button>
        </div>
      </div>
      <div id="catalog-results-body">${renderCatalogResultsInner(items)}</div>
    </section>
  `;
}

export function renderPortfolio() {
  const pfSource = Array.isArray(state.portfolioItems) && state.portfolioItems.length > 0 ? state.portfolioItems : PORTFOLIO_ITEMS;
  const items =
    state.portfolioCategory === 'all'
      ? pfSource
      : pfSource.filter((p) => p.category === state.portfolioCategory);
  return `
    <div class="page-header">
      <div>
        <h1>Portofolio &amp; Dokumentasi Event</h1>
        <p class="page-desc">Galeri ${pfSource.length} dokumentasi produksi konser, wedding, acara korporasi, pentas seni kampus, rigging panggung, dan genset oleh Dhanis Production.</p>
      </div>
      <div class="page-actions">
        <a class="btn btn-secondary" href="https://www.instagram.com/soundsystemjogja.id/" target="_blank" rel="noopener noreferrer">Instagram @soundsystemjogja.id</a>
        <a href="#ai-customer" class="btn btn-primary" data-nav="ai-customer">Konsultasi Acara Serupa</a>
      </div>
    </div>

    <div class="catalog-toolbar">
      <div class="tabs-bar" style="margin-bottom:0;border-bottom:none;padding-bottom:0;" role="group" aria-label="Filter kategori dokumentasi">
        ${PORTFOLIO_CATEGORIES.map(
          (pc) => `<button type="button" class="tab-btn" aria-pressed="${state.portfolioCategory === pc.slug}" data-pf-cat="${esc(pc.slug)}">${esc(pc.label)} (${pc.slug === 'all' ? pfSource.length : pfSource.filter((x) => x.category === pc.slug).length})</button>`
        ).join('')}
      </div>
    </div>

    <section aria-labelledby="portfolio-results-heading">
      <h2 id="portfolio-results-heading" style="font-size:1.1rem;margin:0 0 14px;">Dokumentasi Produksi (${items.length} foto)</h2>
      <div class="portfolio-grid">
        ${items
          .map(
            (pf) => `
          <article class="card card-interactive portfolio-card">
            <div class="portfolio-photo-wrap">
              ${renderResponsiveImg(pf.src, `${pf.title}: ${pf.subtitle}`, {
                className: 'portfolio-photo',
                width: 480,
                height: 360
              })}
            </div>
            <div class="portfolio-body">
              <div class="equip-meta-bar" style="margin-bottom:2px;">
                <span style="font-size:0.78rem;font-weight:700;color:var(--color-text-secondary);">${esc(pf.categoryLabel)}</span>
                <button type="button" class="equip-zoom-link" data-lightbox-pf="${esc(pf.id)}" aria-label="Lihat foto penuh: ${esc(pf.title)}">Lihat foto penuh</button>
              </div>
              <h3 style="margin:0;font-size:1rem;">${esc(pf.title)}</h3>
              <p style="margin:0;font-size:0.85rem;color:var(--color-text-secondary);">${esc(pf.subtitle)}</p>
            </div>
          </article>`
          )
          .join('')}
      </div>
    </section>
  `;
}

export function renderProductDetail() {
  const published = state.equipment.filter((e) => isPublishedEquipment(e));
  const item = state.routeParam
    ? published.find((e) => e.id === state.routeParam)
    : published[0];
  if (!item) {
    return `<div class="state-box" style="max-width:560px;margin:24px auto;"><h1>Produk tidak tersedia</h1><p class="page-desc">Produk yang Anda cari tidak ditemukan atau sedang tidak tayang di katalog publik.</p><a href="#catalog" class="btn btn-primary" data-nav="catalog">Kembali ke Katalog</a></div>`;
  }
  const related = published.filter((e) => e.id !== item.id).slice(0, 3);
  const gallery = item.gallery && item.gallery.length > 0
    ? item.gallery
    : [{ src: item.image || './assets/images/hero/hero-banner.webp', caption: item.name }];
  const safeIdx = Math.min(state.detailPhotoIdx, gallery.length - 1);
  const activePhoto = gallery[safeIdx] || gallery[0];
  const draftEntry = state.reqDraft.items.find((it) => it.equipmentId === item.id);

  return `
    <nav class="breadcrumb-nav" aria-label="Breadcrumb">
      <ol class="breadcrumb-list">
        <li><a href="#catalog" class="breadcrumb-link" data-nav="catalog">Katalog</a><span aria-hidden="true">/</span></li>
        <li><a href="#catalog" class="breadcrumb-link" data-filter-cat="${esc(item.category)}">${esc(item.categoryLabel)}</a><span aria-hidden="true">/</span></li>
        <li aria-current="page" class="mono">${esc(item.sku)}</li>
      </ol>
    </nav>

    <div class="grid-2" style="margin-bottom:28px;">
      <div class="card">
        <div class="equip-visual" style="aspect-ratio:4/3;">
          ${renderResponsiveImg(activePhoto.src, activePhoto.caption || item.imageAlt || item.name, {
            className: 'equip-photo',
            width: 640,
            height: 480,
            loading: 'eager',
            sizes: '(max-width: 900px) 92vw, 560px'
          })}
        </div>
        <div class="equip-meta-bar" style="margin-bottom:12px;">
          <span style="font-size:0.82rem;font-weight:700;color:var(--color-text-secondary);">${esc(item.sku)} &middot; ${esc(activePhoto.caption || item.name)}</span>
          <button type="button" class="equip-zoom-link" data-lightbox-eq="${esc(item.id)}" data-lightbox-start="${safeIdx}" aria-label="Lihat foto penuh: ${esc(item.name)}">Lihat foto penuh</button>
        </div>
        ${
          gallery.length > 1
            ? `<div class="detail-thumb-row" role="group" aria-label="Galeri foto ${esc(item.name)}">
                ${gallery
                  .map(
                    (g, idx) => `
                  <button type="button" class="detail-thumb-btn" data-detail-photo-idx="${idx}" aria-pressed="${idx === safeIdx}" aria-label="Tampilkan foto ${idx + 1}: ${esc(g.caption)}">
                    ${renderResponsiveImg(g.src, g.caption, { width: 160, height: 100, sizes: '160px' })}
                  </button>`
                  )
                  .join('')}
              </div>`
            : ''
        }
        <div class="alert alert-info" style="margin-bottom:14px;">
          <strong>Informasi Ketersediaan Unit:</strong> Total kapasitas armada tercatat <span class="mono">${item.totalUnits}</span> unit. Ketersediaan aktual disesuaikan dengan tanggal acara dan jadwal pesanan yang telah dikonfirmasi Admin.
        </div>

        <div class="avail-checker-box">
          <div style="font-weight:700;font-size:0.88rem;margin-bottom:8px;">Cek Ketersediaan Unit per Tanggal</div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;">
            <label for="detail-avail-date" class="sr-only">Pilih tanggal acara</label>
            <input id="detail-avail-date" type="date" class="form-control" style="flex:1;min-width:165px;" min="${todayISO()}" value="${esc(state.detailAvailDate)}">
            <button type="button" id="detail-avail-check-btn" class="btn btn-secondary" data-check-sku="${esc(item.sku)}" data-check-eq="${esc(item.id)}" ${state.detailAvailLoading ? 'disabled' : ''}>${state.detailAvailLoading ? 'Memeriksa...' : 'Cek Stok Tanggal'}</button>
          </div>
          <div id="detail-avail-result" aria-live="polite" style="margin-top:10px;font-size:0.85rem;">
            ${
              state.detailAvailLoading
                ? renderBrandLoader(`Memeriksa ketersediaan stok ${item.sku}...`, 'inline')
                : state.detailAvailResult && state.detailAvailResult.eqId === item.id
                ? `<div class="alert ${state.detailAvailResult.available > 0 ? 'alert-success' : 'alert-warning'}" style="margin:0;">
                    <strong>${state.detailAvailResult.available > 0 ? `Tersedia ${state.detailAvailResult.available} dari ${state.detailAvailResult.total} unit` : 'Unit terpakai penuh pada tanggal ini'}</strong> pada <span class="mono">${esc(state.detailAvailResult.date)}</span> (${esc(state.detailAvailResult.source)}).
                  </div>`
                : `<span style="color:var(--color-text-secondary);">Pilih tanggal acara untuk mengecek ketersediaan stok ${esc(item.sku)}.</span>`
            }
          </div>
        </div>
      </div>

      <div class="card">
        <h1 style="margin-top:0;">${esc(item.name)}</h1>
        <p style="color:var(--color-text-secondary);margin-bottom:10px;">${esc(item.categoryLabel)} &middot; ${esc(item.brand)} &middot; ${esc(item.model)}</p>
        <p style="font-size:1.3rem;font-weight:800;font-variant-numeric:tabular-nums;color:var(--color-accent-ink);">${item.showPrice ? `${rp(item.unitPrice)} <span style="font-size:0.85rem;font-weight:500;color:var(--color-text-secondary);">${esc(item.priceUnit)}</span>` : 'Hubungi Admin untuk Penawaran'}</p>
        <p>${esc(item.shortDesc)}</p>

        <h2 style="font-size:1rem;margin-top:18px;">Spesifikasi Teknis</h2>
        <ul class="spec-list">
          ${(item.specs || []).map((s) => `<li class="spec-row"><span class="spec-key">${esc(s.label)}</span><span class="spec-val">${esc(s.value)}</span></li>`).join('')}
        </ul>

        <h2 style="font-size:1rem;margin-top:18px;">Termasuk dalam Paket</h2>
        <ul style="margin:6px 0 18px;padding-left:20px;font-size:0.9rem;">
          ${(item.inclusions || []).map((inc) => `<li>${esc(inc)}</li>`).join('')}
        </ul>

        ${
          draftEntry
            ? `<div class="alert alert-success" style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:8px;">
                <span>Sudah masuk daftar kebutuhan: <strong>${esc(draftEntry.qty)} unit</strong>.</span>
                <a href="#rental-request" class="btn btn-secondary" data-nav="rental-request">Buka Form Permintaan</a>
              </div>`
            : ''
        }

        <div style="display:flex;flex-wrap:wrap;gap:10px;">
          <button type="button" class="btn btn-primary btn-lg" style="flex:1;" data-add-draft="${esc(item.id)}">${draftEntry ? '+ Tambah 1 Unit Lagi' : 'Tambah ke Daftar Kebutuhan'}</button>
          <button type="button" class="btn btn-secondary btn-lg" data-ask-ai-item="${esc(item.id)}">Tanya Soal Unit Ini</button>
        </div>
      </div>
    </div>

    <section aria-labelledby="rel-heading">
      <h2 id="rel-heading">Perlengkapan Terkait Lainnya</h2>
      <div class="grid-3">${related.map((r) => renderProductCard(r)).join('')}</div>
    </section>
  `;
}

export async function checkEquipmentAvailabilityLive(eqId, sku, date, renderApp) {
  const eq = state.equipment.find((e) => e.id === eqId);
  if (!eq) return;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    showToast('Pilih tanggal acara yang valid terlebih dahulu.');
    return;
  }
  state.detailAvailDate = date;
  state.detailAvailLoading = true;
  renderApp();

  try {
    if (hasLocalPhpApi()) {
      const res = await fetch(`./api/v1/inventory/availability?sku=${encodeURIComponent(sku)}&start_date=${encodeURIComponent(date)}&end_date=${encodeURIComponent(date)}`, {
        headers: { Accept: 'application/json' }
      });
      if (res.ok) {
        const payload = await res.json();
        const d = payload?.data;
        if (d) {
          state.detailAvailResult = {
            eqId,
            date,
            available: Number(d.available_units),
            total: Number(d.total_units),
            source: 'Jadwal resmi gudang Bantul'
          };
          state.detailAvailLoading = false;
          renderApp();
          return;
        }
      }
    }
  } catch {
    // Fallback cleanly to local calculation.
  }

  const av = calculateAvailability(state.equipment, state.bookings, state.rentalOrders, eqId, date, date);
  state.detailAvailResult = {
    eqId,
    date,
    available: av ? av.available : eq.totalUnits,
    total: eq.totalUnits,
    source: 'Perhitungan Stok Lokal'
  };
  state.detailAvailLoading = false;
  renderApp();
}
