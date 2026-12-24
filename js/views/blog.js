import { GUIDE_CATEGORIES, TECHNICAL_GUIDES } from '../data.js';
import { esc, renderResponsiveImg } from '../core/utils.js';
import { state } from '../core/state.js';
import { pulseSwap } from '../core/ui.js';

function getFilteredGuides() {
  const q = state.blogQuery.trim().toLowerCase();
  return TECHNICAL_GUIDES.filter((g) => {
    const matchCat = state.blogCategory === 'all' || g.category === state.blogCategory;
    if (!matchCat) return false;
    if (!q) return true;
    const haystack = [
      g.title,
      g.summary,
      g.categoryLabel || '',
      ...(Array.isArray(g.tags) ? g.tags : []),
      ...(Array.isArray(g.highlights) ? g.highlights : [])
    ]
      .join(' ')
      .toLowerCase();
    return haystack.includes(q);
  });
}

function renderBlogResultsInner(items) {
  if (items.length === 0) {
    return `
      <div class="state-box">
        <h3>Artikel panduan tidak ditemukan</h3>
        <p class="page-desc">Coba gunakan kata kunci lain seperti "sound system", "genset", "lighting", "wedding", atau tanyakan langsung ke Dhanis AI.</p>
        <div style="display:flex;gap:8px;flex-wrap:wrap;justify-content:center;">
          <button type="button" class="btn btn-secondary" id="blog-reset-btn">Reset Pencarian</button>
          <button type="button" class="btn btn-primary" data-nav="ai-customer">Tanya Dhanis AI</button>
        </div>
      </div>`;
  }
  return `
    <div class="guide-grid">
      ${items
        .map(
          (g) => `
        <article class="card card-interactive guide-card">
          <div class="guide-photo-wrap">
            ${renderResponsiveImg(g.image, g.title, {
              className: 'guide-photo',
              width: 480,
              height: 300
            })}
          </div>
          <div class="guide-body">
            <div>
              <div class="guide-category-label">${esc(g.categoryLabel || 'Panduan Teknis')}</div>
              <h3 style="font-size:1.05rem;margin-bottom:6px;">${esc(g.title)}</h3>
              <p style="font-size:0.86rem;color:var(--color-text-secondary);margin:0;">${esc(g.summary)}</p>
            </div>
            <div style="display:flex;flex-wrap:wrap;gap:8px;align-items:center;justify-content:space-between;padding-top:10px;border-top:1px solid var(--color-border);">
              <button type="button" class="equip-zoom-link" data-blog-detail="${esc(g.id)}">Baca panduan lengkap</button>
              <button type="button" class="btn btn-secondary" style="min-height:44px;padding:6px 12px;font-size:0.82rem;" data-guide-ask-ai="${esc(g.id)}">Tanya AI</button>
            </div>
          </div>
        </article>`
        )
        .join('')}
    </div>`;
}

function renderBlogActiveFiltersHtml() {
  const chips = [];
  if (state.blogCategory !== 'all') {
    const cat = GUIDE_CATEGORIES.find((c) => c.slug === state.blogCategory);
    chips.push(`<button type="button" class="filter-chip" id="blog-clear-cat" aria-label="Hapus topik ${esc(cat?.label || state.blogCategory)}">Topik: ${esc(cat?.label || state.blogCategory)} <span aria-hidden="true">&times;</span></button>`);
  }
  if (state.blogQuery.trim()) {
    chips.push(`<button type="button" class="filter-chip" id="blog-clear-query" aria-label="Hapus kata kunci ${esc(state.blogQuery.trim())}">Cari: "${esc(state.blogQuery.trim())}" <span aria-hidden="true">&times;</span></button>`);
  }
  if (chips.length === 0) return '';
  return `<div class="filter-active-bar" role="region" aria-label="Filter artikel aktif">${chips.join('')}<button type="button" class="btn btn-ghost" id="blog-reset-btn">Reset Pencarian</button></div>`;
}

export function updateBlogResultsUI() {
  const items = getFilteredGuides();
  const heading = document.getElementById('blog-results-heading');
  const body = document.getElementById('blog-results-body');
  const activeWrap = document.getElementById('blog-active-filters');
  if (heading) heading.textContent = `Daftar Artikel & Panduan Teknis (${items.length} artikel)`;
  if (activeWrap) activeWrap.innerHTML = renderBlogActiveFiltersHtml();
  if (body) {
    body.innerHTML = renderBlogResultsInner(items);
    pulseSwap(body);
  }
}

export function renderBlog() {
  const items = getFilteredGuides();
  return `
    <div class="page-header">
      <div>
        <h1>Blog &amp; Panduan Teknis</h1>
        <p class="page-desc">Artikel lapangan seputar perhitungan kapasitas sound system, kebutuhan daya genset silent, tata cahaya panggung, dan checklist teknis event.</p>
      </div>
      <div class="page-actions">
        <button type="button" class="btn btn-secondary" data-nav="catalog">Lihat Katalog Alat</button>
        <button type="button" class="btn btn-primary" data-nav="ai-customer">Tanya Dhanis AI</button>
      </div>
    </div>

    <div class="catalog-toolbar">
      <div class="form-group" style="margin-bottom:0;">
        <label for="blog-search" class="form-label">Cari Artikel Panduan Teknis</label>
        <input id="blog-search" type="search" class="form-control" value="${esc(state.blogQuery)}" placeholder="Contoh: Line Array, genset, check sound, wedding outdoor, lighting">
      </div>
      <div class="tabs-bar" style="margin-top:16px;margin-bottom:0;border-bottom:none;padding-bottom:0;" role="group" aria-label="Filter topik panduan teknis">
        ${GUIDE_CATEGORIES.map((c) => {
          const count = c.slug === 'all' ? TECHNICAL_GUIDES.length : TECHNICAL_GUIDES.filter((g) => g.category === c.slug).length;
          return `<button type="button" class="tab-btn" aria-pressed="${state.blogCategory === c.slug}" data-blog-cat="${esc(c.slug)}">${esc(c.label)} (${count})</button>`;
        }).join('')}
      </div>
      <div id="blog-active-filters">${renderBlogActiveFiltersHtml()}</div>
    </div>

    <section aria-labelledby="blog-results-heading">
      <h2 id="blog-results-heading" style="font-size:1.1rem;margin:0 0 14px;">Daftar Artikel &amp; Panduan Teknis (${items.length} artikel)</h2>
      <div id="blog-results-body">${renderBlogResultsInner(items)}</div>
    </section>
  `;
}

export function renderBlogDetail() {
  const guide = TECHNICAL_GUIDES.find((g) => g.id === state.routeParam);
  if (!guide) {
    return `
      <div class="state-box" style="max-width:600px;margin:24px auto;">
        <h1>Artikel Panduan Tidak Ditemukan</h1>
        <p class="page-desc">Artikel yang Anda buka mungkin telah berpindah atau kode tautannya tidak valid.</p>
        <div style="display:flex;gap:8px;flex-wrap:wrap;justify-content:center;">
          <button type="button" class="btn btn-primary" data-nav="blog">Kembali ke Blog</button>
          <button type="button" class="btn btn-secondary" data-nav="catalog">Lihat Katalog Alat</button>
        </div>
      </div>`;
  }

  const sameCat = TECHNICAL_GUIDES.filter((g) => g.id !== guide.id && g.category === guide.category);
  const others = TECHNICAL_GUIDES.filter((g) => g.id !== guide.id && g.category !== guide.category);
  const related = [...sameCat, ...others].slice(0, 2);
  const highlights = Array.isArray(guide.highlights) ? guide.highlights : [];
  const tags = Array.isArray(guide.tags) ? guide.tags : [];

  return `
    <article class="guide-detail-article">
      <nav class="breadcrumb-nav" aria-label="Breadcrumb">
        <ol class="breadcrumb-list">
          <li><button type="button" class="breadcrumb-link" data-nav="home">Beranda</button></li>
          <li aria-hidden="true">/</li>
          <li><button type="button" class="breadcrumb-link" data-nav="blog">Blog &amp; Panduan Teknis</button></li>
          <li aria-hidden="true">/</li>
          <li aria-current="page">${esc(guide.title)}</li>
        </ol>
      </nav>

      <header class="guide-detail-header">
        <div class="guide-category-label">${esc(guide.categoryLabel || 'Panduan Teknis')}</div>
        <h1>${esc(guide.title)}</h1>
      </header>

      <div class="guide-detail-hero">
        ${renderResponsiveImg(guide.image, guide.title, {
          className: 'guide-detail-hero-img',
          width: 960,
          height: 600,
          loading: 'eager',
          sizes: '(max-width: 768px) 96vw, 920px'
        })}
      </div>

      <div class="card guide-detail-body">
        <p class="guide-detail-prose">${esc(guide.summary)}</p>

        ${
          highlights.length > 0
            ? `<section class="guide-detail-highlights" aria-labelledby="guide-highlights-heading">
                <h2 id="guide-highlights-heading">Poin Utama di Lapangan</h2>
                <ul>
                  ${highlights.map((item) => `<li>${esc(item)}</li>`).join('')}
                </ul>
              </section>`
            : ''
        }

        ${
          tags.length > 0
            ? `<div class="guide-detail-tags" aria-label="Topik terkait">
                ${tags.map((t) => `<span class="badge badge-neutral">${esc(t)}</span>`).join('')}
              </div>`
            : ''
        }

        <div class="guide-detail-actions">
          <button type="button" class="btn btn-primary" data-guide-ask-ai="${esc(guide.id)}">Tanya Dhanis AI</button>
          <button type="button" class="btn btn-secondary" data-copy-guide-url="${esc(guide.id)}">Salin Tautan Artikel</button>
          <button type="button" class="btn btn-secondary" data-nav="catalog">Lihat Katalog Alat</button>
          <button type="button" class="btn btn-secondary" data-nav="blog">Kembali ke Blog</button>
        </div>
      </div>

      ${
        related.length > 0
          ? `<section class="guide-detail-related" aria-labelledby="guide-related-heading">
              <h2 id="guide-related-heading">Panduan Terkait Lainnya</h2>
              <div class="guide-grid">
                ${related
                  .map(
                    (item) => `
                  <article class="card card-interactive guide-card">
                    <div class="guide-photo-wrap">
                      ${renderResponsiveImg(item.image, item.title, {
                        className: 'guide-photo',
                        width: 480,
                        height: 300
                      })}
                    </div>
                    <div class="guide-body">
                      <div>
                        <div class="guide-category-label">${esc(item.categoryLabel || 'Panduan Teknis')}</div>
                        <h3 style="font-size:1rem;margin-bottom:6px;">${esc(item.title)}</h3>
                        <p style="font-size:0.84rem;color:var(--color-text-secondary);margin:0;">${esc(item.summary)}</p>
                      </div>
                      <div>
                        <button type="button" class="equip-zoom-link" data-blog-detail="${esc(item.id)}">Baca panduan lengkap</button>
                      </div>
                    </div>
                  </article>`
                  )
                  .join('')}
              </div>
            </section>`
          : ''
      }
    </article>
  `;
}
