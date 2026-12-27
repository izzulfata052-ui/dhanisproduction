import {
  COMPANY_INFO,
  HQ_GALLERY,
  PORTFOLIO_ITEMS,
  TECHNICAL_GUIDES,
  EVENT_SEGMENTS
} from './data.js';
import { runCustomerAgent } from './ai-agent.js';
import {
  esc,
  formatSafeMarkdown,
  rp,
  todayISO,
  daysBetweenInclusive,
  hasLocalPhpApi,
  getBasePrefix,
  navIconSvg,
  copyTextToClipboard,
  prefersReducedMotion
} from './core/utils.js';
import {
  state,
  persistPreferences,
  persistCustomerSession,
  addItemToDraft,
  applyAuthenticatedUser
} from './core/state.js';
import {
  apiJson,
  apiStreamAi,
  syncCatalogFromLocalApi,
  syncPortfolioFromLocalApi,
  syncCustomerPortalData,
  hydrateServerSession,
  performServerLogout,
  apiApproveQuotation,
  apiUploadPaymentProof,
  apiChangeOwnPassword
} from './core/api.js';
import {
  showToast,
  setFieldError,
  clearFieldErrors,
  closeModal,
  closeDrawer,
  toggleDrawer,
  openLightbox,
  stepLightbox,
  isLightboxOpen,
  openGuideModal,
  openDocumentPreview,
  openUploadProofModal,
  dismissInitialPreloader,
  showAppLoader,
  withAppLoader
} from './core/ui.js';
import {
  renderCustomerHome,
  computeEstimatorPackage,
  updateEstimatorResultUI,
  mountInteractiveMap,
  initHomeMotion,
  mountHomeShowcases,
  destroyHomeShowcases,
  syncHomeShowcasesTheme,
  updateHomeSectionUI,
  syncEstimatorControlsUI
} from './views/home.js?v=20261226n';
import {
  renderCatalog,
  renderPortfolio,
  renderProductDetail,
  updateCatalogResultsUI,
  checkEquipmentAvailabilityLive,
  mountCatalogShowcase,
  destroyCatalogShowcase,
  syncCatalogShowcaseTheme
} from './views/catalog.js?v=20261226n';
import { renderBlog, renderBlogDetail, updateBlogResultsUI } from './views/blog.js';
import { renderAbout, renderTerms, renderPrivacy } from './views/about.js';
import {
  renderLogin,
  renderRegister,
  renderUnauthorized,
  renderCustomerAI,
  renderRentalRequest,
  renderMyOrders,
  renderProfile,
  trackBookingLive
} from './views/customer.js?v=20261227c';

const ROUTE_ALIASES = {
  'ai-agent': 'ai-customer',
  'request-form': 'rental-request',
  panduan: 'blog',
  'tentang-kami': 'about',
  'syarat-ketentuan': 'terms',
  'kebijakan-privasi': 'privacy'
};

const ROUTE_TITLES = {
  home: 'dhanisproduction: Sewa Sound System, Lighting & Event Jogja',
  catalog: 'Katalog Peralatan Event | dhanisproduction',
  blog: 'Blog & Panduan Teknis Event | dhanisproduction',
  'blog-detail': 'Detail Artikel Panduan | dhanisproduction',
  portfolio: 'Portofolio & Dokumentasi Event | dhanisproduction',
  about: 'Tentang Kami | dhanisproduction',
  terms: 'Syarat & Ketentuan Sewa | dhanisproduction',
  privacy: 'Kebijakan Privasi & Keamanan Data | dhanisproduction',
  'ai-customer': 'Dhanis AI Agent: Konsultasi Kebutuhan Event | dhanisproduction',
  'rental-request': 'Form Permintaan Penyewaan | dhanisproduction',
  'my-orders': 'Lacak & Pesanan Saya | dhanisproduction',
  profile: 'Profil Akun | dhanisproduction',
  login: 'Masuk Akun Pelanggan | dhanisproduction',
  register: 'Daftar Akun Pelanggan | dhanisproduction',
  unauthorized: 'Akses Dibatasi | dhanisproduction'
};

const PUBLIC_ROUTES = new Set([
  'home',
  'catalog',
  'product-detail',
  'blog',
  'blog-detail',
  'portfolio',
  'about',
  'terms',
  'privacy',
  'ai-customer',
  'rental-request',
  'my-orders',
  'profile',
  'login',
  'register',
  'unauthorized'
]);

let appBootReady = false;

function isModifiedClick(e) {
  return Boolean(e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0);
}

function getPublicNavConfig() {
  return {
    items: [
      { route: 'home', label: 'Beranda' },
      { route: 'catalog', label: 'Katalog' },
      { route: 'blog', label: 'Blog' },
      { route: 'portfolio', label: 'Portofolio' },
      { route: 'about', label: 'Tentang Kami' },
      { route: 'ai-customer', label: 'Dhanis AI' },
      { route: 'rental-request', label: `Permintaan (${state.reqDraft.items.length})` },
      { route: 'my-orders', label: 'Pesanan Saya' },
      { route: 'profile', label: 'Profil' }
    ],
    bottom: [
      { route: 'home', label: 'Beranda' },
      { route: 'catalog', label: 'Katalog' },
      { route: 'ai-customer', label: 'Dhanis AI' },
      { route: 'my-orders', label: 'Pesanan' },
      { route: 'profile', label: 'Profil' }
    ]
  };
}

function parsePublicHash(rawHash) {
  const withoutHash = String(rawHash || '').replace(/^#/, '').trim();
  const qIdx = withoutHash.indexOf('?');
  const cleaned = (qIdx >= 0 ? withoutHash.slice(0, qIdx) : withoutHash).trim();
  if (!cleaned) return { route: 'home', param: null };
  const slashIdx = cleaned.indexOf('/');
  if (slashIdx === -1) return { route: cleaned, param: null };
  const route = cleaned.slice(0, slashIdx).trim();
  const rawParam = cleaned.slice(slashIdx + 1).trim();
  let param = null;
  if (rawParam) {
    try {
      param = decodeURIComponent(rawParam);
    } catch {
      param = rawParam;
    }
  }
  return { route, param };
}

const OAUTH_ERROR_MESSAGES = {
  google_not_configured: 'Login Google belum diaktifkan di server ini. Sementara gunakan tombol Email di bawah ini untuk masuk atau mendaftar.',
  apple_not_configured: 'Login Apple belum diaktifkan di server ini. Sementara gunakan tombol Email di bawah ini untuk masuk atau mendaftar.',
  cancelled: 'Proses masuk dibatalkan. Silakan pilih metode lain atau coba kembali.',
  invalid_state: 'Sesi otorisasi tidak valid atau kedaluwarsa. Silakan coba masuk kembali.',
  internal_role_blocked: 'Akun tim internal tidak dapat masuk melalui portal pelanggan. Gunakan Portal Operasional (/admin/).',
  account_disabled: 'Akun Anda sedang dinonaktifkan. Hubungi Administrator Dhanis Production.',
  email_required: 'Penyedia tidak membagikan alamat email Anda. Silakan gunakan metode Email.',
  email_unverified: 'Email pada akun tersebut belum terverifikasi. Verifikasi email terlebih dahulu atau gunakan metode Email.',
  rate_limited: 'Terlalu banyak percobaan login dalam waktu singkat. Coba lagi beberapa menit lagi.',
  oauth_failed: 'Gagal memverifikasi login dari penyedia. Silakan coba lagi atau gunakan metode Email.'
};

async function ensureAuthProvidersLoaded() {
  if (state.authProviders?.loaded) return state.authProviders;
  if (!hasLocalPhpApi()) {
    state.authProviders = { email: true, google: false, apple: false, loaded: true };
    if (!state.authEmailToggled) {
      state.loginEmailOpen = true;
      state.registerEmailOpen = true;
    }
    return state.authProviders;
  }
  try {
    const res = await apiJson('/auth/providers');
    if (res.ok && res.data) {
      state.authProviders = {
        email: res.data.email !== false,
        google: Boolean(res.data.google),
        apple: Boolean(res.data.apple),
        loaded: true
      };
      if (!state.authProviders.google && !state.authEmailToggled) {
        state.loginEmailOpen = true;
        state.registerEmailOpen = true;
      }
      if (state.route === 'login' || state.route === 'register') {
        renderApp();
      }
      return state.authProviders;
    }
  } catch {
    // Keep conservative default when provider probe fails.
  }
  state.authProviders = { email: true, google: false, apple: false, loaded: true };
  if (!state.authEmailToggled) {
    state.loginEmailOpen = true;
    state.registerEmailOpen = true;
  }
  return state.authProviders;
}

function consumeOAuthSearchParams() {
  try {
    const params = new URLSearchParams(window.location.search || '');
    const oauthOk = params.get('oauth');
    const oauthErr = params.get('oauth_error');
    if (!oauthOk && !oauthErr) return;

    if (oauthOk === 'google' || oauthOk === 'apple') {
      const label = oauthOk === 'apple' ? 'Apple' : 'Google';
      state.authNotice = null;
      showToast(`Berhasil masuk menggunakan ${label}.`);
    } else if (oauthErr) {
      const msg = OAUTH_ERROR_MESSAGES[oauthErr] || OAUTH_ERROR_MESSAGES.oauth_failed;
      const isInfo = oauthErr === 'google_not_configured' || oauthErr === 'apple_not_configured' || oauthErr === 'cancelled';
      state.authNotice = { type: isInfo ? 'info' : 'error', message: msg };
      if (oauthErr === 'google_not_configured' || oauthErr === 'apple_not_configured') {
        state.loginEmailOpen = true;
        state.registerEmailOpen = true;
      }
    }

    params.delete('oauth');
    params.delete('oauth_error');
    const qs = params.toString();
    const cleanUrl = `${window.location.pathname}${qs ? `?${qs}` : ''}${window.location.hash || ''}`;
    window.history.replaceState(null, '', cleanUrl);
  } catch {
    // Ignore history API errors in restricted environments.
  }
}

function updateDocumentTitle() {
  if (state.route === 'product-detail') {
    const item = state.equipment.find((e) => e.id === state.routeParam);
    document.title = item ? `${item.name} | dhanisproduction` : 'Detail Peralatan | dhanisproduction';
    return;
  }
  if (state.route === 'blog-detail') {
    const guide = TECHNICAL_GUIDES.find((g) => g.id === state.routeParam);
    document.title = guide ? `${guide.title} | dhanisproduction` : 'Detail Artikel Panduan | dhanisproduction';
    return;
  }
  document.title = ROUTE_TITLES[state.route] || 'dhanisproduction: Manajemen Penyewaan Perlengkapan Event';
}

function getActiveNavRoute(route) {
  if (route === 'product-detail') return 'catalog';
  if (route === 'blog-detail') return 'blog';
  return route;
}

function getActiveNavLabel(cfg, route) {
  const targetRoute = getActiveNavRoute(route);
  const found = (cfg.items || []).find((it) => it.route === targetRoute);
  if (found) return found.label;
  if (route === 'terms') return 'Syarat & Ketentuan';
  if (route === 'privacy') return 'Kebijakan Privasi';
  if (route === 'login') return 'Masuk';
  if (route === 'register') return 'Daftar';
  if (route === 'unauthorized') return 'Akses Terbatas';
  return 'Menu';
}

function renderNavigation() {
  const cfg = getPublicNavConfig();
  const topNav = document.getElementById('desktop-top-nav');
  const sidebar = document.getElementById('app-sidebar');
  const shell = document.getElementById('app-shell');
  const bottomNav = document.getElementById('mobile-bottom-nav');
  const drawerContent = document.getElementById('mobile-drawer-content');
  const navActiveLabel = document.getElementById('nav-active-label');
  const activeRoute = getActiveNavRoute(state.route);

  if (navActiveLabel) {
    const activeLabel = getActiveNavLabel(cfg, state.route);
    navActiveLabel.textContent = activeLabel;
    const mobileMenuBtn = document.getElementById('mobile-menu-btn');
    if (mobileMenuBtn) mobileMenuBtn.setAttribute('aria-label', `${activeLabel}, buka menu navigasi`);
  }

  const authBtn = document.getElementById('auth-btn');
  const authLabel = document.getElementById('auth-btn-label');
  if (state.authenticated && state.authUser && state.role === 'customer') {
    authLabel.textContent = state.authUser.full_name.split(' ')[0] || 'Akun Saya';
    authBtn.setAttribute('href', '#profile');
    authBtn.setAttribute('aria-label', 'Buka profil dan akun pelanggan');
  } else {
    authLabel.textContent = 'Masuk';
    authBtn.setAttribute('href', '#login');
    authBtn.setAttribute('aria-label', 'Halaman masuk akun pelanggan');
  }

  shell.classList.remove('has-sidebar', 'sidebar-collapsed');
  if (sidebar) sidebar.innerHTML = '';
  if (topNav) {
    topNav.innerHTML = cfg.items
      .map(
        (it) => `<a href="#${it.route}" class="nav-btn" data-nav="${it.route}" ${activeRoute === it.route ? 'aria-current="page"' : ''}>${esc(it.label)}</a>`
      )
      .join('');
  }
  drawerContent.innerHTML = `<ul class="nav-drawer-list">${cfg.items
    .map(
      (it) => `<li><a href="#${it.route}" class="nav-drawer-item" data-nav="${it.route}" ${activeRoute === it.route ? 'aria-current="page"' : ''}>${esc(it.label)}</a></li>`
    )
    .join('')}</ul>`;

  bottomNav.innerHTML = cfg.bottom
    .map(
      (it) => `<a href="#${it.route}" class="bottom-nav-item" data-nav="${it.route}" ${activeRoute === it.route ? 'aria-current="page"' : ''}>${navIconSvg(it.route)}<span>${esc(it.label)}</span></a>`
    )
    .join('');

  const rightAiLink = document.getElementById('right-nav-ai-link');
  if (rightAiLink) {
    rightAiLink.dataset.nav = 'ai-customer';
    rightAiLink.setAttribute('href', '#ai-customer');
    if (state.route === 'ai-customer') {
      rightAiLink.hidden = true;
      rightAiLink.setAttribute('aria-hidden', 'true');
      rightAiLink.setAttribute('tabindex', '-1');
      rightAiLink.removeAttribute('aria-current');
    } else {
      rightAiLink.hidden = false;
      rightAiLink.setAttribute('aria-hidden', 'false');
      rightAiLink.removeAttribute('tabindex');
      rightAiLink.removeAttribute('aria-current');
    }
    const labelSpan = rightAiLink.querySelector('.right-nav-label');
    if (labelSpan) labelSpan.textContent = 'Dhanis AI';
    rightAiLink.setAttribute('aria-label', 'Konsultasi Paket Event dengan Dhanis AI Agent');
  }
}

function navigate(route, param = null, syncHash = true) {
  closeDrawer(true);
  closeModal(true);
  let rawRoute = route;
  let resolvedParam = param;
  if (resolvedParam === null && typeof rawRoute === 'string' && rawRoute.includes('/')) {
    const parsed = parsePublicHash(rawRoute);
    rawRoute = parsed.route;
    resolvedParam = parsed.param;
  }
  const normalized = ROUTE_ALIASES[rawRoute] || rawRoute;
  if (!PUBLIC_ROUTES.has(normalized)) {
    state.route = 'unauthorized';
    state.routeParam = normalized;
  } else {
    state.route = normalized;
    state.routeParam = resolvedParam;
  }
  if (syncHash) {
    const hasParamRoute = (state.route === 'blog-detail' || state.route === 'product-detail') && state.routeParam;
    const nextHash = hasParamRoute
      ? `#${state.route}/${encodeURIComponent(state.routeParam)}`
      : `#${state.route}`;
    if (window.location.hash !== nextHash) {
      window.history.replaceState(null, '', nextHash);
    }
  }
  renderApp();
  const main = document.getElementById('main-content');
  if (appBootReady && main) main.focus({ preventScroll: true });
  window.scrollTo({ top: 0, behavior: 'auto' });
}

function syncDraftCountBadges() {
  const count = state.reqDraft.items.length;
  document.querySelectorAll('#desktop-top-nav [data-nav="rental-request"], #mobile-drawer-content [data-nav="rental-request"]').forEach((el) => {
    el.textContent = `Permintaan (${count})`;
  });
  const catalogDraftLink = document.getElementById('catalog-draft-link');
  if (catalogDraftLink) {
    catalogDraftLink.textContent = `Daftar Kebutuhan (${count})`;
  }
}

function renderApp() {
  destroyCatalogShowcase();
  destroyHomeShowcases();
  updateDocumentTitle();
  renderNavigation();
  const main = document.getElementById('main-content');
  const routeMap = {
    home: renderCustomerHome,
    catalog: renderCatalog,
    blog: renderBlog,
    'blog-detail': renderBlogDetail,
    portfolio: renderPortfolio,
    about: renderAbout,
    terms: renderTerms,
    privacy: renderPrivacy,
    'product-detail': renderProductDetail,
    'ai-customer': renderCustomerAI,
    'rental-request': renderRentalRequest,
    'my-orders': renderMyOrders,
    profile: renderProfile,
    login: renderLogin,
    register: renderRegister,
    unauthorized: renderUnauthorized
  };
  const fn = routeMap[state.route] || renderCustomerHome;
  main.innerHTML = `<div class="route-fade-in">${fn()}</div>`;
  bindViewEvents();
  if (state.route === 'home') {
    mountHomeShowcases({
      onSegmentEstimate: (item) => {
        const seg = EVENT_SEGMENTS.find((s) => s.id === item?.id);
        if (!seg?.estimatorPreset) return;
        state.estimator.eventType = seg.estimatorPreset.eventType;
        state.estimator.audience = seg.estimatorPreset.audience;
        state.estimator.venueType = seg.estimatorPreset.venueType;
        state.estimator.addons = [...seg.estimatorPreset.addons];
        syncEstimatorControlsUI();
        document.getElementById('estimator-section')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
        showToast(`Set estimasi segmen "${seg.title}" dimuat ke kalkulator.`);
      },
      onSegmentPortfolio: (item) => {
        state.portfolioCategory = item?.portfolioCat || 'all';
        navigate('portfolio');
      },
      onViewSpec: (item) => {
        if (!item) return;
        state.detailPhotoIdx = 0;
        state.detailAvailResult = null;
        navigate('product-detail', item.slug || item.id);
      },
      onAddToList: (item) => {
        if (!item) return;
        const eq = addItemToDraft(item.id);
        syncDraftCountBadges();
        showToast(`${eq ? eq.name : item.title || item.id} ditambahkan ke daftar kebutuhan.`);
      },
      onOpenPortfolioLightbox: (item) => {
        const pfSource = Array.isArray(state.portfolioItems) && state.portfolioItems.length > 0 ? state.portfolioItems : PORTFOLIO_ITEMS;
        const pfIdx = pfSource.findIndex((p) => p.id === item?.id);
        if (pfIdx >= 0) {
          openLightbox(
            pfSource.map((p) => ({ src: p.src, title: p.title, subtitle: `${p.categoryLabel} | ${p.subtitle}` })),
            pfIdx,
            'Galeri Dokumentasi Event'
          );
        }
      },
      onOpenAllPortfolio: () => navigate('portfolio'),
      onReadGuide: (item) => {
        if (item?.id) navigate('blog-detail', item.id);
      },
      onGuideAskAi: (item) => {
        navigate('ai-customer');
        if (item?.aiPrompt) executeCustomerChat(item.aiPrompt);
      }
    });
  }
  if (state.route === 'catalog') {
    mountCatalogShowcase({
      onViewSpec: (item) => {
        if (!item) return;
        state.detailPhotoIdx = 0;
        state.detailAvailResult = null;
        navigate('product-detail', item.slug || item.id);
      },
      onAddToList: (item) => {
        if (!item) return;
        const eq = addItemToDraft(item.id);
        syncDraftCountBadges();
        showToast(`${eq ? eq.name : item.title || item.id} ditambahkan ke daftar kebutuhan.`);
      }
    });
  }
  initHomeMotion();
}

function syncReqStep1() {
  const get = (id) => document.getElementById(id)?.value;
  if (!document.getElementById('req-name')) return;
  state.reqDraft.customerName = get('req-name').trim();
  state.reqDraft.organization = (get('req-org') || '').trim();
  state.reqDraft.whatsapp = get('req-wa').trim();
  state.reqDraft.eventType = get('req-event-type') || state.reqDraft.eventType;
  state.reqDraft.eventName = (get('req-event-name') || '').trim();
  state.reqDraft.startDate = get('req-date') || state.reqDraft.startDate;
  const endVal = get('req-end-date') || state.reqDraft.startDate;
  state.reqDraft.endDate = endVal >= state.reqDraft.startDate ? endVal : state.reqDraft.startDate;
  state.reqDraft.eventTime = (get('req-time') || state.reqDraft.eventTime || '').trim();
  state.reqDraft.venue = (get('req-venue') || '').trim();
  state.reqDraft.venueType = get('req-venue-type') || 'Outdoor';
  state.reqDraft.guests = get('req-guests') || 100;
  state.reqDraft.powerWatt = get('req-power') || 0;
  state.reqDraft.notes = (get('req-notes') || '').trim();

  const spanDays = daysBetweenInclusive(state.reqDraft.startDate, state.reqDraft.endDate);
  state.reqDraft.items = state.reqDraft.items.map((it) => ({
    ...it,
    duration: spanDays
  }));
  persistCustomerSession();
}

function mapServerAiRecommendations(recs) {
  if (!Array.isArray(recs)) return [];
  return recs.map((r) => {
    const localEq = state.equipment.find((e) => e.id === r.id || e.sku === r.sku);
    return {
      equipment: localEq || {
        id: r.id,
        sku: r.sku,
        name: r.name,
        unitPrice: Number(r.unitPrice || 0)
      },
      qty: Number(r.qty || 1),
      reason: r.reason || 'Dipilih dari katalog resmi Dhanis Production sesuai skala dan jenis acara Anda.'
    };
  });
}

async function executeCustomerChat(text) {
  if (state.aiCustomerLoading) return;
  state.aiCustomerLastPrompt = text;
  state.aiCustomerError = '';
  state.aiCustomerMessages.push({ sender: 'user', text });
  const aiMsg = {
    sender: 'ai',
    text: '',
    recommendations: [],
    sources: [],
    escalate: false,
    draftContext: null,
    streaming: true
  };
  state.aiCustomerMessages.push(aiMsg);
  const aiIdx = state.aiCustomerMessages.length - 1;
  state.aiCustomerLoading = true;
  state.aiCustomerState = 'Menyiapkan saran paket...';
  renderApp();

  const scrollChat = () => {
    const box = document.getElementById('customer-chat-messages');
    if (box) box.scrollTop = box.scrollHeight;
  };
  scrollChat();

  if (hasLocalPhpApi()) {
    try {
      await apiStreamAi({
        scope: 'customer',
        message: text,
        onStatus: (st) => {
          state.aiCustomerState = st.message || 'Menyusun jawaban...';
          const statusEl = document.getElementById('customer-ai-status');
          const loaderTxt = statusEl?.querySelector('.brand-loader-text');
          if (loaderTxt) {
            loaderTxt.textContent = state.aiCustomerState;
          } else {
            const plainSpan = statusEl?.querySelector(':scope > span');
            if (plainSpan) plainSpan.textContent = `Status: ${state.aiCustomerState}`;
          }
        },
        onDelta: (d) => {
          if (!d?.text) return;
          aiMsg.text += d.text;
          const bubble = document.querySelector(`#customer-chat-messages [data-msg-idx="${aiIdx}"] .chat-msg-content`);
          if (bubble) {
            bubble.innerHTML = `${formatSafeMarkdown(aiMsg.text)}<span class="chat-stream-cursor" aria-hidden="true"></span>`;
            scrollChat();
          }
        },
        onDone: (d) => {
          aiMsg.streaming = false;
          if (d?.reply) aiMsg.text = d.reply;
          aiMsg.recommendations = mapServerAiRecommendations(d?.recommendations);
          aiMsg.sources = Array.isArray(d?.sources) ? d.sources : [];
          aiMsg.escalate = Boolean(d?.escalate);
          aiMsg.draftContext = d?.draftContext || null;
          state.aiCustomerState = d?.statusLabel || 'Tersambung Ke Katalog Resmi';
        }
      });
      aiMsg.streaming = false;
      state.aiCustomerLoading = false;
      renderApp();
      scrollChat();
      return;
    } catch {
      state.aiCustomerError = 'Koneksi konsultasi langsung sedang terganggu. Menampilkan saran dari katalog dasar; Anda bisa mencoba ulang.';
    }
  }

  const res = runCustomerAgent(text, state);
  aiMsg.streaming = false;
  aiMsg.text = res.reply;
  aiMsg.recommendations = res.recommendations;
  aiMsg.sources = res.sources;
  aiMsg.escalate = res.escalate;
  aiMsg.draftContext = res.draftContext;
  state.aiCustomerLoading = false;
  state.aiCustomerState = res.statusLabel;
  renderApp();
  scrollChat();
}

function bindViewEvents() {
  document.getElementById('hero-quick-ai-form')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const val = document.getElementById('hero-ai-prompt').value.trim();
    const selectedNeeds = state.heroSelectedNeeds.join(', ');
    if (!val && !selectedNeeds) {
      showToast('Pilih kategori perlengkapan atau tuliskan kebutuhan acara Anda terlebih dahulu.');
      return;
    }
    const prompt = selectedNeeds && val
      ? `Kebutuhan perlengkapan: ${selectedNeeds}. Detail acara: ${val}`
      : val || `Saya membutuhkan rekomendasi paket untuk: ${selectedNeeds}.`;
    state.heroSelectedNeeds = [];
    navigate('ai-customer');
    executeCustomerChat(prompt);
  });

  document.getElementById('cat-search')?.addEventListener('input', (e) => {
    state.catalogQuery = e.target.value;
    updateCatalogResultsUI();
  });
  document.getElementById('blog-search')?.addEventListener('input', (e) => {
    state.blogQuery = e.target.value;
    updateBlogResultsUI();
  });
  document.getElementById('cat-sort')?.addEventListener('change', (e) => {
    state.catalogSort = e.target.value;
    updateCatalogResultsUI();
  });

  document.getElementById('customer-ai-form')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const inp = document.getElementById('customer-ai-input');
    const txt = inp.value.trim();
    if (!txt) return;
    inp.value = '';
    executeCustomerChat(txt);
  });

  document.getElementById('est-event-type')?.addEventListener('change', (e) => {
    state.estimator.eventType = e.target.value;
    updateEstimatorResultUI();
  });
  document.getElementById('est-audience')?.addEventListener('change', (e) => {
    state.estimator.audience = e.target.value;
    updateEstimatorResultUI();
  });
  document.getElementById('est-venue-type')?.addEventListener('change', (e) => {
    state.estimator.venueType = e.target.value;
    updateEstimatorResultUI();
  });
  document.getElementById('est-days')?.addEventListener('input', (e) => {
    state.estimator.days = Math.min(7, Math.max(1, Number(e.target.value || 1)));
    updateEstimatorResultUI();
  });

  document.getElementById('detail-avail-date')?.addEventListener('change', (e) => {
    state.detailAvailDate = e.target.value;
  });
  document.getElementById('detail-avail-check-btn')?.addEventListener('click', (e) => {
    const btn = e.currentTarget;
    const dateVal = document.getElementById('detail-avail-date')?.value || state.detailAvailDate;
    checkEquipmentAvailabilityLive(btn.dataset.checkEq, btn.dataset.checkSku, dateVal, renderApp);
  });

  document.getElementById('track-booking-form')?.addEventListener('submit', (e) => {
    e.preventDefault();
    trackBookingLive(document.getElementById('track-code')?.value || '', document.getElementById('track-wa')?.value || '', renderApp);
  });

  const updateDurationPill = () => {
    const sEl = document.getElementById('req-date');
    const eEl = document.getElementById('req-end-date');
    const pill = document.getElementById('req-duration-pill');
    if (!sEl || !eEl) return;
    eEl.min = sEl.value || todayISO();
    if (eEl.value < sEl.value) eEl.value = sEl.value;
    if (pill) pill.textContent = `${daysBetweenInclusive(sEl.value, eEl.value)} hari`;
  };
  document.getElementById('req-date')?.addEventListener('change', updateDurationPill);
  document.getElementById('req-end-date')?.addEventListener('change', updateDurationPill);

  document.getElementById('req-next-1')?.addEventListener('click', () => {
    const form = document.getElementById('rental-request-form');
    const errEl = document.getElementById('req-step1-error');
    clearFieldErrors(form, errEl);
    syncReqStep1();
    const invalidFields = [];
    const waDigits = state.reqDraft.whatsapp.replace(/\D+/g, '');
    if (!state.reqDraft.customerName) invalidFields.push(document.getElementById('req-name'));
    if (waDigits.length < 9 || waDigits.length > 15) invalidFields.push(document.getElementById('req-wa'));
    if (!state.reqDraft.startDate || state.reqDraft.startDate < todayISO()) invalidFields.push(document.getElementById('req-date'));
    if (!state.reqDraft.endDate || state.reqDraft.endDate < state.reqDraft.startDate) invalidFields.push(document.getElementById('req-end-date'));
    if (!state.reqDraft.venue) invalidFields.push(document.getElementById('req-venue'));
    if (invalidFields.length > 0) {
      setFieldError(errEl, 'Mohon lengkapi Nama, WhatsApp valid (9-15 digit), Tanggal Mulai/Selesai valid, dan Lokasi Venue.', invalidFields);
      return;
    }
    state.reqStep = 2;
    renderApp();
  });

  document.getElementById('req-add-item-btn')?.addEventListener('click', () => {
    const eqId = document.getElementById('req-add-select').value;
    const eq = addItemToDraft(eqId);
    showToast(`${eq ? eq.name : eqId} ditambahkan ke daftar kebutuhan.`);
    renderApp();
  });

  document.getElementById('rental-request-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (state.reqSubmitting) return;
    const err = document.getElementById('req-submit-error');
    clearFieldErrors(e.target, err);
    if (!state.reqDraft.customerName || !state.reqDraft.venue) {
      setFieldError(err, 'Lengkapi Nama dan Lokasi Venue pada Langkah 1 sebelum mengirim.');
      return;
    }
    const privacyConsent = document.getElementById('req-privacy-consent');
    if (!privacyConsent?.checked) {
      setFieldError(err, 'Setujui Kebijakan Privasi dan Syarat & Ketentuan sebelum mengirim permintaan.');
      return;
    }
    const endDate = state.reqDraft.endDate && state.reqDraft.endDate >= state.reqDraft.startDate
      ? state.reqDraft.endDate
      : state.reqDraft.startDate;
    const spanDays = daysBetweenInclusive(state.reqDraft.startDate, endDate);
    const itemsToSend =
      state.reqDraft.items.length > 0
        ? structuredClone(state.reqDraft.items)
        : [{ equipmentId: 'point-source-sound', qty: 1, duration: spanDays }];

    state.reqSubmitting = true;
    const submitBtn = document.getElementById('req-submit-btn');
    if (submitBtn) {
      submitBtn.disabled = true;
      submitBtn.textContent = 'Mengirim Permintaan...';
    }

    let createdCode = `BK-${todayISO().slice(0, 7).replace('-', '')}-${String(state.customerBookings.length + 1).padStart(3, '0')}`;
    let syncedToDb = false;

    const releaseReqLoader = showAppLoader('MENGIRIM PERMINTAAN SEWA', { mode: 'action', delayMs: 0, minShowMs: 360 });
    try {
      if (hasLocalPhpApi()) {
        try {
          const res = await apiJson('/bookings', {
            method: 'POST',
            body: {
              customer_name: state.reqDraft.customerName,
              organization: state.reqDraft.organization || 'Individu',
              whatsapp: state.reqDraft.whatsapp,
              event_type: state.reqDraft.eventType,
              event_name: state.reqDraft.eventName || state.reqDraft.eventType,
              start_date: state.reqDraft.startDate,
              end_date: endDate,
              event_time: state.reqDraft.eventTime,
              venue_address: state.reqDraft.venue,
              venue_type: state.reqDraft.venueType,
              guests: Number(state.reqDraft.guests || 100),
              power_watt: Number(state.reqDraft.powerWatt || 0),
              notes: state.reqDraft.notes,
              source: 'WebForm',
              privacy_accepted: true,
              terms_accepted: true,
              items: itemsToSend.map((it) => {
                const eq = state.equipment.find((x) => x.id === it.equipmentId);
                return {
                  equipment_id: eq ? eq.sku : it.equipmentId,
                  name: eq ? eq.name : it.equipmentId,
                  qty: Number(it.qty || 1),
                  duration: Number(it.duration || spanDays)
                };
              })
            }
          });
          if (!res.ok) {
            state.reqSubmitting = false;
            if (submitBtn) {
              submitBtn.disabled = false;
              submitBtn.textContent = 'Kirim Permintaan Sewa';
            }
            setFieldError(err, res.error?.message || 'Gagal menyimpan permintaan sewa.');
            return;
          }
          if (res.data?.booking_code) {
            createdCode = res.data.booking_code;
            syncedToDb = true;
          }
        } catch {
          // Offline fallback handled cleanly below.
        }
      }

      const newBooking = {
        id: createdCode,
        customerName: state.reqDraft.customerName,
        organization: state.reqDraft.organization || 'Individu',
        whatsapp: state.reqDraft.whatsapp,
        eventType: state.reqDraft.eventType,
        eventName: state.reqDraft.eventName || state.reqDraft.eventType,
        startDate: state.reqDraft.startDate,
        endDate,
        eventTime: state.reqDraft.eventTime,
        venue: state.reqDraft.venue,
        venueType: state.reqDraft.venueType,
        guests: Number(state.reqDraft.guests || 100),
        powerWatt: Number(state.reqDraft.powerWatt || 0),
        notes: state.reqDraft.notes,
        status: 'Submitted',
        source: 'WebForm',
        syncedToDb,
        items: itemsToSend
      };

      state.customerBookings.unshift(newBooking);
      state.lastSubmittedBookingCode = createdCode;
      state.reqStep = 1;
      state.reqSubmitting = false;
      state.reqDraft.items = [];
      persistCustomerSession();
      showToast(syncedToDb ? `Permintaan ${createdCode} terkirim dan menunggu verifikasi Admin.` : `Permintaan ${createdCode} dicatat.`);
      if (state.authenticated && state.role === 'customer') {
        await syncCustomerPortalData(null);
      }
      navigate('my-orders');
    } finally {
      releaseReqLoader();
    }
  });

  document.getElementById('login-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (state.authSubmitting) return;
    const emailEl = document.getElementById('login-email');
    const passEl = document.getElementById('login-password');
    const email = emailEl.value.trim();
    const pass = passEl.value;
    const err = document.getElementById('login-error');
    clearFieldErrors(e.target, err);
    const invalidFields = [];
    if (!email.includes('@')) invalidFields.push(emailEl);
    if (pass.length < 6) invalidFields.push(passEl);
    if (invalidFields.length > 0) {
      setFieldError(err, 'Masukkan alamat email valid dan kata sandi akun Anda.', invalidFields);
      return;
    }
    if (!hasLocalPhpApi()) {
      setFieldError(err, 'Autentikasi sesi server memerlukan backend Apache + PHP + MariaDB yang aktif.');
      return;
    }

    state.authSubmitting = true;
    const submitBtn = document.getElementById('login-submit-btn');
    const submitLabel = submitBtn ? submitBtn.querySelector('span') : null;
    if (submitBtn) {
      submitBtn.disabled = true;
      if (submitLabel) submitLabel.textContent = 'Memverifikasi...';
    }
    const releaseLoginLoader = showAppLoader('MEMVERIFIKASI AKUN', { mode: 'action', delayMs: 0, minShowMs: 360 });
    try {
      const res = await apiJson('/auth/login', { method: 'POST', body: { email, password: pass, portal: 'customer' } });
      state.authSubmitting = false;
      if (!res.ok || !res.data?.user || res.data.user.role !== 'customer') {
        if (submitBtn) {
          submitBtn.disabled = false;
          if (submitLabel) submitLabel.textContent = 'Masuk dengan Email';
        }
        setFieldError(err, res.error?.message || 'Email atau kata sandi tidak sesuai.', [emailEl, passEl]);
        return;
      }
      applyAuthenticatedUser(res.data.user, res.data.csrf_token || '');
      await syncCustomerPortalData(null);
      showToast(`Selamat datang, ${res.data.user.full_name}.`);
      navigate('my-orders');
    } catch {
      state.authSubmitting = false;
      if (submitBtn) {
        submitBtn.disabled = false;
        if (submitLabel) submitLabel.textContent = 'Masuk dengan Email';
      }
      setFieldError(err, 'Tidak dapat menghubungi server autentikasi.');
    } finally {
      releaseLoginLoader();
    }
  });

  document.getElementById('register-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const nameEl = document.getElementById('reg-name');
    const waEl = document.getElementById('reg-wa');
    const emailEl = document.getElementById('reg-email');
    const passEl = document.getElementById('reg-pass');
    const privacyConsent = document.getElementById('reg-privacy-consent');
    const err = document.getElementById('reg-error');
    clearFieldErrors(e.target, err);
    const invalidFields = [];
    if (!nameEl.value.trim()) invalidFields.push(nameEl);
    if (waEl.value.replace(/\D+/g, '').length < 9) invalidFields.push(waEl);
    if (!emailEl.value.includes('@')) invalidFields.push(emailEl);
    if (passEl.value.length < 8) invalidFields.push(passEl);
    if (invalidFields.length > 0) {
      setFieldError(err, 'Semua field wajib diisi, WhatsApp minimal 9 digit, dan kata sandi minimal 8 karakter.', invalidFields);
      return;
    }
    if (!hasLocalPhpApi()) {
      setFieldError(err, 'Registrasi akun memerlukan backend Apache + PHP aktif.');
      return;
    }
    if (!privacyConsent?.checked) {
      setFieldError(err, 'Setujui Kebijakan Privasi sebelum membuat akun.');
      return;
    }
    const releaseRegLoader = showAppLoader('MEMBUAT AKUN PELANGGAN', { mode: 'action', delayMs: 0, minShowMs: 360 });
    try {
      const res = await apiJson('/auth/register', {
        method: 'POST',
        body: { full_name: nameEl.value.trim(), whatsapp: waEl.value.trim(), email: emailEl.value.trim(), password: passEl.value, privacy_accepted: true }
      });
      if (!res.ok || !res.data?.user) {
        setFieldError(err, res.error?.message || 'Gagal membuat akun pelanggan.');
        return;
      }
      applyAuthenticatedUser(res.data.user, res.data.csrf_token || '');
      state.reqDraft.customerName = nameEl.value.trim();
      state.reqDraft.whatsapp = waEl.value.trim();
      persistCustomerSession();
      showToast('Akun Customer berhasil dibuat dan sesi aktif.');
      navigate('home');
    } catch {
      setFieldError(err, 'Tidak dapat menghubungi server registrasi.');
    } finally {
      releaseRegLoader();
    }
  });

  document.getElementById('profile-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const err = document.getElementById('prof-error');
    const nameEl = document.getElementById('prof-name');
    const waEl = document.getElementById('prof-wa');
    clearFieldErrors(e.target, err);
    const fullName = nameEl.value.trim();
    const wa = waEl.value.trim();
    const waDigits = wa.replace(/\D+/g, '');
    if (!fullName || (wa !== '' && (waDigits.length < 9 || waDigits.length > 15))) {
      setFieldError(err, 'Isi nama lengkap dan nomor WhatsApp valid (9 sampai 15 digit).', [nameEl, waEl]);
      return;
    }
    if (hasLocalPhpApi() && state.authenticated) {
      const res = await withAppLoader(
        'MENYIMPAN PROFIL',
        () => apiJson('/auth/profile', { method: 'PATCH', csrf: true, body: { full_name: fullName, whatsapp: wa } }),
        { mode: 'action', minShowMs: 220 }
      );
      if (!res.ok || !res.data?.user) {
        setFieldError(err, res.error?.message || 'Gagal menyimpan perubahan profil ke server.');
        return;
      }
      state.authUser = { ...state.authUser, ...res.data.user };
      state.reqDraft.customerName = res.data.user.full_name;
      state.reqDraft.whatsapp = res.data.user.phone || '';
      persistCustomerSession();
      showToast('Perubahan kontak akun berhasil disimpan.');
      renderApp();
      return;
    }
    state.reqDraft.customerName = fullName;
    state.reqDraft.whatsapp = wa;
    persistCustomerSession();
    showToast('Perubahan kontak draf berhasil disimpan.');
  });

  document.getElementById('customer-change-pw-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const err = document.getElementById('cust-cp-error');
    clearFieldErrors(e.target, err);
    const curEl = document.getElementById('cust-cp-current');
    const nxtEl = document.getElementById('cust-cp-new');
    const cur = curEl.value;
    const nxt = nxtEl.value;
    if (!cur || nxt.length < 8) {
      setFieldError(err, 'Masukkan kata sandi saat ini dan kata sandi baru minimal 8 karakter.', [curEl, nxtEl]);
      return;
    }
    const res = await withAppLoader('MEMPERBARUI KATA SANDI', () => apiChangeOwnPassword(cur, nxt), { mode: 'action', minShowMs: 260 });
    if (!res.ok) {
      setFieldError(err, res.error?.message || 'Gagal mengganti kata sandi.');
      return;
    }
    curEl.value = '';
    nxtEl.value = '';
    showToast('Kata sandi akun berhasil diperbarui.');
  });
}

document.addEventListener('click', async (e) => {
  const btn = e.target.closest('button, a');
  if (!btn) return;

  if (btn.id === 'mobile-menu-btn') return toggleDrawer();
  if (btn.id === 'drawer-close-btn') return closeDrawer();
  if (btn.id === 'modal-close-btn') return closeModal();
  if (btn.id === 'print-doc-btn') return window.print();
  if (btn.id === 'catalog-reset-btn') {
    state.catalogQuery = '';
    state.catalogCategory = 'all';
    state.catalogSort = 'default';
    const searchEl = document.getElementById('cat-search');
    if (searchEl) searchEl.value = '';
    const sortEl = document.getElementById('cat-sort');
    if (sortEl) sortEl.value = 'default';
    if (state.route === 'catalog') updateCatalogResultsUI();
    else renderApp();
    return;
  }
  if (btn.id === 'catalog-clear-cat') {
    state.catalogCategory = 'all';
    if (state.route === 'catalog') updateCatalogResultsUI();
    else renderApp();
    return;
  }
  if (btn.id === 'catalog-clear-query') {
    state.catalogQuery = '';
    const input = document.getElementById('cat-search');
    if (input) input.value = '';
    updateCatalogResultsUI();
    return;
  }
  if (btn.id === 'catalog-clear-sort') {
    state.catalogSort = 'default';
    const sel = document.getElementById('cat-sort');
    if (sel) sel.value = 'default';
    updateCatalogResultsUI();
    return;
  }
  if (btn.id === 'blog-reset-btn') {
    state.blogQuery = '';
    state.blogCategory = 'all';
    renderApp();
    return;
  }
  if (btn.id === 'blog-clear-cat') {
    state.blogCategory = 'all';
    renderApp();
    return;
  }
  if (btn.id === 'blog-clear-query') {
    state.blogQuery = '';
    const input = document.getElementById('blog-search');
    if (input) input.value = '';
    updateBlogResultsUI();
    return;
  }
  if (btn.id === 'retry-customer-ai-btn') {
    if (state.aiCustomerLastPrompt) {
      executeCustomerChat(state.aiCustomerLastPrompt);
    }
    return;
  }
  if (btn.id === 'reset-customer-ai-btn') {
    state.aiCustomerMessages = [state.aiCustomerMessages[0]];
    state.aiCustomerState = 'Idle';
    state.aiCustomerError = '';
    state.aiCustomerLastPrompt = '';
    if (hasLocalPhpApi()) {
      apiJson('/ai/reset', {
        method: 'POST',
        body: { scope: 'customer' }
      }).catch(() => {});
    }
    showToast('Sesi percakapan Dhanis AI dimulai ulang.');
    renderApp();
    return;
  }
  if (btn.dataset.action === 'server-logout') {
    return performServerLogout({ showToast, navigate, postLogoutRoute: 'home' });
  }
  if (btn.id === 'auth-btn') {
    if (btn.tagName === 'A' && isModifiedClick(e)) return;
    if (btn.tagName === 'A') e.preventDefault();
    state.authNotice = null;
    return navigate(state.authenticated && state.authUser && state.role === 'customer' ? 'profile' : 'login');
  }
  if (btn.dataset.toggleEmailAuth) {
    const mode = btn.dataset.toggleEmailAuth === 'register' ? 'register' : 'login';
    state.authEmailToggled = true;
    state.authNotice = null;
    if (mode === 'register') {
      state.registerEmailOpen = !state.registerEmailOpen;
    } else {
      state.loginEmailOpen = !state.loginEmailOpen;
    }
    renderApp();
    if (mode === 'register' && state.registerEmailOpen) {
      document.getElementById('reg-name')?.focus();
    } else if (mode === 'login' && state.loginEmailOpen) {
      document.getElementById('login-email')?.focus();
    }
    return;
  }
  if (btn.dataset.oauthProvider) {
    const provider = btn.dataset.oauthProvider === 'apple' ? 'apple' : 'google';
    const mode = btn.dataset.oauthMode === 'register' ? 'register' : 'login';
    const label = provider === 'apple' ? 'Apple' : 'Google';
    const providers = await ensureAuthProvidersLoaded();
    if (!providers[provider]) {
      state.authNotice = {
        type: 'info',
        message: `${mode === 'register' ? 'Pendaftaran' : 'Login'} ${label} belum diaktifkan di server ini. Sementara gunakan formulir Email di bawah ini.`
      };
      if (mode === 'register') state.registerEmailOpen = true;
      else state.loginEmailOpen = true;
      renderApp();
      return;
    }
    showAppLoader(`MENGHUBUNGKAN KE ${label.toUpperCase()}`, { mode: 'action', delayMs: 0, minShowMs: 250 });
    window.location.assign(`${getBasePrefix()}/api/v1/auth/oauth/${provider}?mode=${mode}`);
    return;
  }
  if (btn.id === 'brand-home-link') {
    if (btn.tagName === 'A' && isModifiedClick(e)) return;
    e.preventDefault();
    return navigate('home');
  }
  if (btn.id === 'theme-toggle-btn') {
    document.documentElement.classList.add('theme-switching');
    state.theme = state.theme === 'light' ? 'dark' : 'light';
    document.documentElement.setAttribute('data-theme', state.theme);
    syncThemeToggleUI();
    syncCatalogShowcaseTheme();
    syncHomeShowcasesTheme();
    persistPreferences();
    void document.documentElement.offsetWidth;
    document.documentElement.classList.remove('theme-switching');
    triggerThemeToggleAnimation(btn, state.theme);
    return;
  }
  if (btn.dataset.estAddon) {
    const key = btn.dataset.estAddon;
    state.estimator.addons = state.estimator.addons.includes(key)
      ? state.estimator.addons.filter((k) => k !== key)
      : [...state.estimator.addons, key];
    btn.setAttribute('aria-pressed', state.estimator.addons.includes(key) ? 'true' : 'false');
    updateEstimatorResultUI();
    return;
  }
  if (btn.id === 'est-apply-draft-btn') {
    const calc = computeEstimatorPackage();
    state.reqDraft.eventType = state.estimator.eventType;
    state.reqDraft.venueType = state.estimator.venueType;
    state.reqDraft.guests = calc.audMeta.guests;
    state.reqDraft.items = calc.items.map((row) => ({ equipmentId: row.equipmentId, qty: row.qty, duration: row.duration }));
    state.reqDraft.notes = `Paket dari Kalkulator Estimasi: ${state.estimator.eventType} (${calc.audMeta.label}, ${state.estimator.venueType}, ${calc.days} hari).`;
    state.reqStep = 1;
    persistCustomerSession();
    showToast(`Paket estimasi (${calc.items.length} item) dimasukkan ke Form Permintaan Sewa.`);
    return navigate('rental-request');
  }
  if (btn.dataset.nav) {
    if (btn.tagName === 'A' && isModifiedClick(e)) return;
    if (btn.tagName === 'A') e.preventDefault();
    return navigate(btn.dataset.nav);
  }
  if (btn.dataset.filterCat) {
    if (btn.tagName === 'A' && isModifiedClick(e)) return;
    if (btn.tagName === 'A') e.preventDefault();
    state.catalogCategory = btn.dataset.filterCat;
    return navigate('catalog');
  }
  if (btn.dataset.catTab) {
    state.catalogCategory = btn.dataset.catTab;
    if (state.route === 'catalog') updateCatalogResultsUI();
    else renderApp();
    return;
  }
  if (btn.dataset.detailId) {
    if (btn.tagName === 'A' && isModifiedClick(e)) return;
    if (btn.tagName === 'A') e.preventDefault();
    state.detailPhotoIdx = 0;
    state.detailAvailResult = null;
    return navigate('product-detail', btn.dataset.detailId);
  }
  if (btn.dataset.detailPhotoIdx !== undefined) {
    state.detailPhotoIdx = Number(btn.dataset.detailPhotoIdx);
    return renderApp();
  }
  if (btn.dataset.heroNeed) {
    const need = btn.dataset.heroNeed;
    const idx = state.heroSelectedNeeds.indexOf(need);
    if (idx >= 0) state.heroSelectedNeeds.splice(idx, 1);
    else state.heroSelectedNeeds.push(need);
    btn.setAttribute('aria-pressed', idx < 0 ? 'true' : 'false');
    return;
  }
  if (btn.dataset.brandCat) {
    if (btn.tagName === 'A' && isModifiedClick(e)) return;
    if (btn.tagName === 'A') e.preventDefault();
    state.catalogCategory = btn.dataset.brandCat;
    state.catalogQuery = btn.dataset.brandQ || '';
    return navigate('catalog');
  }
  if (btn.dataset.pfCat) {
    state.portfolioCategory = btn.dataset.pfCat;
    if (state.route === 'home') updateHomeSectionUI('portfolio');
    else renderApp();
    return;
  }
  if (btn.dataset.blogCat) {
    state.blogCategory = btn.dataset.blogCat;
    return renderApp();
  }
  if (btn.dataset.segmentPreset) {
    const seg = EVENT_SEGMENTS.find((s) => s.id === btn.dataset.segmentPreset);
    if (seg?.estimatorPreset) {
      state.estimator.eventType = seg.estimatorPreset.eventType;
      state.estimator.audience = seg.estimatorPreset.audience;
      state.estimator.venueType = seg.estimatorPreset.venueType;
      state.estimator.addons = [...seg.estimatorPreset.addons];
      if (state.route === 'home') syncEstimatorControlsUI();
      else renderApp();
      document.getElementById('estimator-section')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      showToast(`Set estimasi segmen "${seg.title}" dimuat ke kalkulator.`);
    }
    return;
  }
  if (btn.dataset.segmentPf) {
    if (btn.tagName === 'A' && isModifiedClick(e)) return;
    if (btn.tagName === 'A') e.preventDefault();
    state.portfolioCategory = btn.dataset.segmentPf;
    return navigate('portfolio');
  }
  if (btn.dataset.lightboxEq) {
    const eq = state.equipment.find((x) => x.id === btn.dataset.lightboxEq);
    if (eq) {
      const items = eq.gallery?.length
        ? eq.gallery.map((g) => ({ src: g.src, title: eq.name, subtitle: `${eq.sku} | ${g.caption}` }))
        : [{ src: eq.image || './assets/images/hero/hero-banner.webp', title: eq.name, subtitle: eq.sku }];
      openLightbox(items, Number(btn.dataset.lightboxStart || 0), `Pratinjau Unit: ${eq.sku}`);
    }
    return;
  }
  if (btn.dataset.lightboxPf) {
    const pfSource = Array.isArray(state.portfolioItems) && state.portfolioItems.length > 0 ? state.portfolioItems : PORTFOLIO_ITEMS;
    const pfIdx = pfSource.findIndex((p) => p.id === btn.dataset.lightboxPf);
    if (pfIdx >= 0) {
      openLightbox(
        pfSource.map((p) => ({ src: p.src, title: p.title, subtitle: `${p.categoryLabel} | ${p.subtitle}` })),
        pfIdx,
        'Galeri Dokumentasi Event'
      );
    }
    return;
  }
  if (btn.dataset.lightboxHq !== undefined) {
    return openLightbox(
      HQ_GALLERY.map((h) => ({ src: h.src, title: h.caption, subtitle: COMPANY_INFO.address })),
      Number(btn.dataset.lightboxHq),
      'Headquarter & Armada Bantul'
    );
  }
  if (btn.dataset.lightboxStep) return stepLightbox(Number(btn.dataset.lightboxStep));
  if (btn.id === 'dismiss-submitted-banner') {
    state.lastSubmittedBookingCode = '';
    renderApp();
    return;
  }
  if (btn.dataset.copyBooking) {
    const code = btn.dataset.copyBooking;
    const copied = await copyTextToClipboard(code);
    showToast(copied ? `Kode booking ${code} disalin ke clipboard.` : `Gagal menyalin otomatis. Kode: ${code}`);
    return;
  }
  if (btn.dataset.blogDetail) {
    if (btn.tagName === 'A' && isModifiedClick(e)) return;
    if (btn.tagName === 'A') e.preventDefault();
    return navigate('blog-detail', btn.dataset.blogDetail);
  }
  if (btn.dataset.copyGuideUrl) {
    const guideId = btn.dataset.copyGuideUrl;
    const url = `${window.location.origin}${window.location.pathname}#blog-detail/${encodeURIComponent(guideId)}`;
    const copied = await copyTextToClipboard(url);
    showToast(copied ? 'Tautan artikel berhasil disalin.' : `Gagal menyalin otomatis: ${url}`);
    return;
  }
  if (btn.dataset.openGuide) return openGuideModal(btn.dataset.openGuide);
  if (btn.dataset.openLegal) {
    if (btn.tagName === 'A' && isModifiedClick(e)) return;
    if (btn.tagName === 'A') e.preventDefault();
    return navigate(btn.dataset.openLegal);
  }
  if (btn.dataset.guideAskAi) {
    const g = TECHNICAL_GUIDES.find((x) => x.id === btn.dataset.guideAskAi);
    closeModal();
    navigate('ai-customer');
    if (g) executeCustomerChat(g.aiPrompt);
    return;
  }
  if (btn.id === 'map-zoom-in' || btn.id === 'map-zoom-out') {
    state.mapZoom = Math.min(19, Math.max(13, state.mapZoom + (btn.id === 'map-zoom-in' ? 1 : -1)));
    mountInteractiveMap();
    showToast(`Tingkat zoom peta diatur ke ${state.mapZoom}x.`);
    return;
  }
  if (btn.dataset.addDraft) {
    const eq = addItemToDraft(btn.dataset.addDraft);
    showToast(`${eq ? eq.name : btn.dataset.addDraft} ditambahkan ke daftar kebutuhan.`);
    return renderApp();
  }
  if (btn.dataset.quickDraft) {
    const eq = addItemToDraft(btn.dataset.quickDraft);
    showToast(`${eq ? eq.name : btn.dataset.quickDraft} ditambahkan ke daftar kebutuhan.`);
    return renderApp();
  }
  if (btn.dataset.askAiItem) {
    const eq = state.equipment.find((x) => x.id === btn.dataset.askAiItem);
    navigate('ai-customer');
    if (eq) executeCustomerChat(`Jelaskan kecocokan paket ${eq.name} (${eq.sku}) untuk acara saya.`);
    return;
  }
  if (btn.dataset.aiSuggest) return executeCustomerChat(btn.dataset.aiSuggest);
  if (btn.dataset.applyAiDraft !== undefined) {
    const msg = state.aiCustomerMessages[Number(btn.dataset.applyAiDraft)];
    if (msg?.draftContext) {
      state.reqDraft.eventType = msg.draftContext.eventType || state.reqDraft.eventType;
      state.reqDraft.venueType = msg.draftContext.venueType || state.reqDraft.venueType;
      if (msg.draftContext.guests) state.reqDraft.guests = msg.draftContext.guests;
      if (msg.draftContext.notes) state.reqDraft.notes = msg.draftContext.notes;
      state.reqDraft.items = structuredClone(msg.draftContext.items || []);
      state.reqStep = 1;
      persistCustomerSession();
      showToast('Rekomendasi AI disalin ke Form Permintaan Sewa.');
      navigate('rental-request');
    }
    return;
  }
  if (btn.dataset.reqStep) {
    const targetStep = Number(btn.dataset.reqStep);
    if (state.reqStep === 1 && targetStep > 1) {
      syncReqStep1();
      const form = document.getElementById('rental-request-form');
      const errEl = document.getElementById('req-step1-error');
      const waDigits = state.reqDraft.whatsapp.replace(/\D+/g, '');
      const invalidFields = [];
      if (!state.reqDraft.customerName) invalidFields.push(document.getElementById('req-name'));
      if (waDigits.length < 9 || waDigits.length > 15) invalidFields.push(document.getElementById('req-wa'));
      if (!state.reqDraft.startDate || state.reqDraft.startDate < todayISO()) invalidFields.push(document.getElementById('req-date'));
      if (!state.reqDraft.endDate || state.reqDraft.endDate < state.reqDraft.startDate) invalidFields.push(document.getElementById('req-end-date'));
      if (!state.reqDraft.venue) invalidFields.push(document.getElementById('req-venue'));
      if (targetStep === 3 && invalidFields.length > 0 && form && errEl) {
        setFieldError(errEl, 'Mohon lengkapi data wajib Langkah 1 (Nama, WhatsApp, Tanggal, dan Lokasi Venue) sebelum meninjau.', invalidFields);
        return;
      }
    } else {
      syncReqStep1();
    }
    state.reqStep = targetStep;
    return renderApp();
  }
  if (btn.dataset.reqRemoveIdx !== undefined) {
    state.reqDraft.items.splice(Number(btn.dataset.reqRemoveIdx), 1);
    persistCustomerSession();
    return renderApp();
  }
  if (btn.dataset.custTab) {
    state.customerOrderTab = btn.dataset.custTab;
    return renderApp();
  }
  if (btn.dataset.previewDoc) {
    const [kind, id] = btn.dataset.previewDoc.split(':');
    return openDocumentPreview(kind, id);
  }
  if (btn.dataset.uploadProof) {
    return openUploadProofModal(btn.dataset.uploadProof);
  }
  if (btn.dataset.approveQt) {
    const qtNo = btn.dataset.approveQt;
    const res = await withAppLoader(
      'MEMPROSES PERSETUJUAN QUOTATION',
      () => apiApproveQuotation(qtNo),
      { mode: 'action', delayMs: 80, minShowMs: 300 }
    );
    if (!res.ok) {
      showToast(res.error?.message || 'Gagal menyetujui Quotation.');
      return;
    }
    await syncCustomerPortalData(null);
    showToast(`Quotation ${qtNo} disetujui dan tersimpan di sistem.`);
    renderApp();
  }
});

document.addEventListener('change', (e) => {
  if (e.target.dataset.reqQtyIdx !== undefined) {
    const idx = Number(e.target.dataset.reqQtyIdx);
    const val = Math.max(1, Math.min(50, Number(e.target.value || 1)));
    if (state.reqDraft.items[idx]) state.reqDraft.items[idx].qty = val;
    persistCustomerSession();
    renderApp();
    return;
  }
  if (e.target.dataset.reqDurIdx !== undefined) {
    const idx = Number(e.target.dataset.reqDurIdx);
    const val = Math.max(1, Math.min(30, Number(e.target.value || 1)));
    if (state.reqDraft.items[idx]) state.reqDraft.items[idx].duration = val;
    persistCustomerSession();
    renderApp();
  }
});

document.addEventListener('submit', async (e) => {
  if (e.target.id === 'upload-proof-form') {
    e.preventDefault();
    const err = document.getElementById('up-proof-error');
    clearFieldErrors(e.target, err);
    const fileInput = document.getElementById('up-file');
    const file = fileInput?.files?.[0];
    if (!file) {
      setFieldError(err, 'Pilih berkas bukti transfer (JPG/PNG/WebP/PDF) terlebih dahulu.', [fileInput]);
      return;
    }
    const fd = new FormData();
    fd.append('invoice_number', e.target.dataset.invNo);
    fd.append('stage', document.getElementById('up-stage').value);
    fd.append('amount', document.getElementById('up-amount').value);
    fd.append('method', document.getElementById('up-method').value);
    fd.append('reference_no', document.getElementById('up-ref').value.trim());
    fd.append('proof_file', file);

    const res = await withAppLoader(
      'MENGUNGGAH BUKTI PEMBAYARAN',
      () => apiUploadPaymentProof(fd),
      { mode: 'action', minShowMs: 320 }
    );
    if (!res.ok) {
      setFieldError(err, res.error?.message || 'Gagal mengunggah bukti pembayaran.');
      return;
    }
    closeModal();
    await syncCustomerPortalData(null);
    showToast(`Bukti pembayaran ${res.data?.code} diterima dan menunggu verifikasi Admin.`);
    renderApp();
  }
});

window.addEventListener('hashchange', () => {
  const raw = window.location.hash.replace(/^#/, '').trim();
  if (!raw) return;
  const parsed = parsePublicHash(raw);
  if (parsed.route !== state.route || parsed.param !== state.routeParam) {
    navigate(parsed.route, parsed.param, false);
  }
});

document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    closeModal();
    closeDrawer();
    return;
  }
  if (isLightboxOpen()) {
    if (e.key === 'ArrowLeft') {
      e.preventDefault();
      stepLightbox(-1);
    } else if (e.key === 'ArrowRight') {
      e.preventDefault();
      stepLightbox(1);
    }
  }
});
document.getElementById('modal-backdrop')?.addEventListener('click', (e) => {
  if (e.target.id === 'modal-backdrop') closeModal();
});
document.getElementById('drawer-backdrop')?.addEventListener('click', (e) => {
  if (!e.target.closest('#mobile-drawer')) closeDrawer();
});

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  });
}

function triggerThemeToggleAnimation(btn, nextTheme) {
  if (!btn || prefersReducedMotion()) return;
  if (btn._themeAnimTimer) {
    window.clearTimeout(btn._themeAnimTimer);
    btn._themeAnimTimer = null;
  }
  btn.classList.remove('is-to-dark', 'is-to-light');
  void btn.offsetWidth;
  btn.classList.add(nextTheme === 'dark' ? 'is-to-dark' : 'is-to-light');
  btn._themeAnimTimer = window.setTimeout(() => {
    btn.classList.remove('is-to-dark', 'is-to-light');
    btn._themeAnimTimer = null;
  }, 560);
}

function syncThemeToggleUI() {
  const btn = document.getElementById('theme-toggle-btn');
  if (!btn) return;
  const isDark = state.theme === 'dark';
  btn.setAttribute('aria-pressed', isDark ? 'true' : 'false');
  const label = isDark ? 'Aktifkan Mode Terang' : 'Aktifkan Mode Gelap';
  btn.setAttribute('aria-label', label);
  btn.setAttribute('title', label);
}

document.documentElement.setAttribute('data-theme', state.theme);
syncThemeToggleUI();
consumeOAuthSearchParams();
ensureAuthProvidersLoaded().catch(() => {});

const initialHash = window.location.hash.replace(/^#/, '').trim();
const parsedInitial = initialHash ? parsePublicHash(initialHash) : null;
if (parsedInitial) navigate(parsedInitial.route, parsedInitial.param, false);
else renderApp();

const fontsReadyPromise =
  document.fonts && document.fonts.ready
    ? Promise.race([document.fonts.ready, new Promise((resolve) => window.setTimeout(resolve, 450))])
    : Promise.resolve();

const initSessionPromise = Promise.resolve(
  hydrateServerSession(initialHash, {
    navigate: (route, param = null, syncHash = false) => {
      if (param === null && typeof route === 'string' && route.includes('/')) {
        const parsed = parsePublicHash(route);
        return navigate(parsed.route, parsed.param, syncHash);
      }
      return navigate(route, param, syncHash);
    },
    renderApp,
    defaultRouteForRole: () => 'home',
    portal: 'customer'
  })
).catch(() => {});

initSessionPromise.finally(() => {
  appBootReady = true;
});

fontsReadyPromise.finally(() => dismissInitialPreloader());

syncCatalogFromLocalApi(() => {
  if (state.route === 'catalog') {
    updateCatalogResultsUI();
  } else if (state.route === 'home') {
    updateHomeSectionUI('featured');
  } else if (state.route === 'product-detail') {
    renderApp();
  }
});

function initRightNavScrollMotion() {
  const nav = document.getElementById('right-side-nav');
  if (!nav) return;

  nav.dataset.scrollDir = 'up';
  nav.dataset.scrolling = 'false';
  nav.style.setProperty('--scroll-drift', '0px');

  let lastY = Math.max(0, window.scrollY || 0);
  let rafId = 0;
  let idleTimer = null;

  const update = () => {
    rafId = 0;
    const y = Math.max(0, window.scrollY || 0);
    const delta = y - lastY;
    lastY = y;

    if (y === 0 && Math.abs(delta) > 300) {
      nav.dataset.scrollDir = 'up';
      nav.dataset.scrolling = 'false';
      nav.style.setProperty('--scroll-drift', '0px');
      if (idleTimer) {
        window.clearTimeout(idleTimer);
        idleTimer = null;
      }
      return;
    }

    if (y < 48) {
      nav.dataset.scrollDir = 'up';
    } else if (Math.abs(delta) >= 8) {
      nav.dataset.scrollDir = delta > 0 ? 'down' : 'up';
    }

    if (prefersReducedMotion()) {
      nav.dataset.scrolling = 'false';
      nav.style.setProperty('--scroll-drift', '0px');
      return;
    }

    const maxDrift = window.innerWidth >= 960 ? 18 : 8;
    const drift = Math.max(-maxDrift, Math.min(maxDrift, Math.round(-delta * 0.24)));
    nav.dataset.scrolling = 'true';
    nav.style.setProperty('--scroll-drift', `${drift}px`);

    if (idleTimer) window.clearTimeout(idleTimer);
    idleTimer = window.setTimeout(() => {
      nav.dataset.scrolling = 'false';
      nav.style.setProperty('--scroll-drift', '0px');
      idleTimer = null;
    }, 220);
  };

  window.addEventListener(
    'scroll',
    () => {
      if (!rafId) rafId = window.requestAnimationFrame(update);
    },
    { passive: true }
  );
}

initRightNavScrollMotion();

syncPortfolioFromLocalApi(() => {
  if (state.route === 'home') {
    updateHomeSectionUI('portfolio');
  } else if (state.route === 'portfolio') {
    renderApp();
  }
});
