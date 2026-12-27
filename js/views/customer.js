import { COMPANY_INFO } from '../data.js';
import {
  esc,
  formatSafeMarkdown,
  rp,
  todayISO,
  daysBetweenInclusive,
  statusBadge,
  hasLocalPhpApi,
  isPublishedEquipment
} from '../core/utils.js';
import {
  state,
  calcItemsSubtotal,
  getInvoiceMetrics,
  defaultRouteForRole
} from '../core/state.js';
import { renderBrandLoader } from '../core/ui.js';

function googleLogoSvg() {
  return `<svg class="auth-provider-icon" width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
    <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
    <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
    <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"/>
    <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/>
  </svg>`;
}

function appleLogoSvg() {
  return `<svg class="auth-provider-icon" width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
    <path d="M17.05 20.28c-.98.95-2.05.8-3.08.35-1.09-.46-2.09-.48-3.24 0-1.44.62-2.2.44-3.06-.35C2.79 15.25 3.51 7.59 9.05 7.31c1.35.07 2.29.74 3.08.8 1.18-.24 2.31-.93 3.57-.84 1.51.12 2.65.72 3.4 1.8-3.12 1.87-2.38 5.98.48 7.13-.57 1.5-1.31 2.99-2.54 4.09zM12.03 7.25c-.15-2.23 1.66-4.07 3.74-4.25.29 2.58-2.34 4.5-3.74 4.25z"/>
  </svg>`;
}

function emailLogoSvg() {
  return `<svg class="auth-provider-icon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
    <rect x="2" y="4" width="20" height="16" rx="2"/>
    <path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7"/>
  </svg>`;
}

function chevronDownSvg() {
  return `<svg class="auth-provider-chevron" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
    <path d="m6 9 6 6 6-6"/>
  </svg>`;
}

function renderAuthNoticeBox() {
  if (!state.authNotice || !state.authNotice.message) return '';
  const type = state.authNotice.type === 'error' ? 'alert-error' : state.authNotice.type === 'success' ? 'alert-success' : 'alert-info';
  return `<div class="alert ${type}" role="alert" style="margin-bottom:16px;">${esc(state.authNotice.message)}</div>`;
}

function renderAuthProviderButtons(mode) {
  const isReg = mode === 'register';
  const emailOpen = isReg ? Boolean(state.registerEmailOpen) : Boolean(state.loginEmailOpen);
  const panelId = isReg ? 'register-email-panel' : 'login-email-panel';
  const verb = isReg ? 'Daftar' : 'Masuk';
  const showApple = Boolean(state.authProviders?.apple);
  const googlePending = Boolean(state.authProviders?.loaded && !state.authProviders?.google);
  return `
    <div class="auth-provider-stack" role="group" aria-label="Pilihan metode ${isReg ? 'pendaftaran' : 'masuk'}">
      <button type="button" class="auth-provider-btn auth-provider-google" data-oauth-provider="google" data-oauth-mode="${mode}">
        ${googleLogoSvg()}
        <span>${verb} dengan Google</span>
        ${googlePending ? '<span class="auth-provider-tag">Segera Aktif</span>' : ''}
      </button>
      ${
        showApple
          ? `<button type="button" class="auth-provider-btn auth-provider-apple" data-oauth-provider="apple" data-oauth-mode="${mode}">
        ${appleLogoSvg()}
        <span>${verb} dengan Apple</span>
      </button>`
          : ''
      }
      <button type="button" class="auth-provider-btn auth-provider-email" data-toggle-email-auth="${mode}" aria-expanded="${emailOpen ? 'true' : 'false'}" aria-controls="${panelId}">
        ${emailLogoSvg()}
        <span>${verb} dengan Email</span>
        ${chevronDownSvg()}
      </button>
    </div>`;
}

export function renderLogin() {
  const emailOpen = Boolean(state.loginEmailOpen);
  return `
    <div class="auth-card-wrap">
      <div class="card auth-card">
        <h1>Masuk Akun Pelanggan</h1>
        <p class="page-desc auth-card-desc">Pilih metode masuk untuk memantau riwayat pengajuan, menyetujui penawaran resmi, dan mengunggah bukti transfer.</p>
        ${renderAuthNoticeBox()}
        ${renderAuthProviderButtons('login')}
        <div id="login-email-panel" class="auth-email-panel"${emailOpen ? '' : ' hidden'}>
          <div class="auth-divider" role="separator"><span>atau isi akun email</span></div>
          <form id="login-form" novalidate>
            <div class="form-group">
              <label for="login-email" class="form-label">Email Akun</label>
              <input id="login-email" name="email" type="email" autocomplete="username" class="form-control" placeholder="nama@email.com" required>
            </div>
            <div class="form-group">
              <label for="login-password" class="form-label">Kata Sandi</label>
              <input id="login-password" name="password" type="password" autocomplete="current-password" class="form-control" placeholder="Masukkan kata sandi" required>
            </div>
            <div id="login-error" class="form-error" hidden></div>
            <button type="submit" id="login-submit-btn" class="btn btn-primary auth-submit-btn" ${state.authSubmitting ? 'disabled' : ''}>
              ${emailLogoSvg()}
              <span>${state.authSubmitting ? 'Memverifikasi...' : 'Masuk dengan Email'}</span>
            </button>
          </form>
        </div>
        <div class="auth-footer-switch">
          <span>Belum punya akun pelanggan?</span>
          <a href="#register" data-nav="register">Daftar sekarang</a>
        </div>
      </div>
    </div>`;
}

export function renderRegister() {
  const emailOpen = Boolean(state.registerEmailOpen);
  return `
    <div class="auth-card-wrap">
      <div class="card auth-card">
        <h1>Buat Akun Pelanggan</h1>
        <p class="page-desc auth-card-desc">Daftar dengan ${state.authProviders?.apple ? 'Google, Apple, atau Email' : 'Google atau Email'} untuk menyimpan riwayat permintaan sewa dan melihat penawaran resmi dari tim kami.</p>
        ${renderAuthNoticeBox()}
        ${renderAuthProviderButtons('register')}
        <div id="register-email-panel" class="auth-email-panel"${emailOpen ? '' : ' hidden'}>
          <div class="auth-divider" role="separator"><span>atau lengkapi data email</span></div>
          <form id="register-form" novalidate>
            <div class="form-group">
              <label for="reg-name" class="form-label">Nama Lengkap</label>
              <input id="reg-name" name="name" type="text" autocomplete="name" class="form-control" placeholder="Nama Anda" required>
            </div>
            <div class="form-group">
              <label for="reg-wa" class="form-label">Nomor WhatsApp</label>
              <input id="reg-wa" name="whatsapp" type="tel" autocomplete="tel" class="form-control" placeholder="08xxxxxxxxxx" required>
            </div>
            <div class="form-group">
              <label for="reg-email" class="form-label">Email</label>
              <input id="reg-email" name="email" type="email" autocomplete="email" class="form-control" placeholder="email@contoh.com" required>
            </div>
            <div class="form-group">
              <label for="reg-pass" class="form-label">Kata Sandi (Minimal 8 karakter)</label>
              <input id="reg-pass" name="password" type="password" autocomplete="new-password" class="form-control" minlength="8" required>
            </div>
            <label class="auth-consent-row">
              <input id="reg-privacy-consent" type="checkbox" required>
              <span>Saya telah membaca dan menyetujui <a href="./privacy.html" target="_blank" rel="noopener noreferrer">Kebijakan Privasi</a>.</span>
            </label>
            <div id="reg-error" class="form-error" hidden></div>
            <button type="submit" class="btn btn-primary auth-submit-btn">
              ${emailLogoSvg()}
              <span>Buat Akun dengan Email</span>
            </button>
          </form>
        </div>
        <div class="auth-footer-switch">
          <span>Sudah punya akun pelanggan?</span>
          <a href="#login" data-nav="login">Masuk sekarang</a>
        </div>
      </div>
    </div>`;
}

export function renderUnauthorized() {
  return `
    <div class="state-box" style="max-width:560px;margin:24px auto;">
      <span class="badge badge-error">HTTP 403 | Akses Dibatasi</span>
      <h1>Halaman Tidak Tersedia di Portal Publik</h1>
      <p class="page-desc">Halaman yang Anda buka bukan merupakan halaman publik website pelanggan Dhanis Production.</p>
      <a href="#home" class="btn btn-primary" data-nav="home">Kembali ke Beranda</a>
    </div>`;
}

const LIFECYCLE_STEPS = [
  { key: 'Submitted', label: 'Diajukan' },
  { key: 'Quotation Sent', label: 'Penawaran' },
  { key: 'Approved', label: 'Disetujui' },
  { key: 'Confirmed', label: 'Terkonfirmasi' },
  { key: 'In Progress', label: 'Berjalan' },
  { key: 'Completed', label: 'Selesai' }
];

function renderBookingLifecycle(status) {
  const normalized = status === 'Reviewing' || status === 'Under Review' ? 'Submitted' : status;
  if (normalized === 'Rejected' || normalized === 'Cancelled') {
    return `<p class="lifecycle-next-note">Status akhir: <strong>${esc(normalized)}</strong>. Pengajuan ini tidak dilanjutkan dan stok unit tidak terkunci. Anda dapat membuat permintaan baru atau menghubungi WhatsApp Admin bila ada pertanyaan.</p>`;
  }
  const activeIdx = Math.max(0, LIFECYCLE_STEPS.findIndex((s) => s.key === normalized));
  const nextHints = {
    Submitted: 'Langkah berikutnya: Admin sedang memeriksa stok sesuai tanggal acara Anda lalu mengirim penawaran resmi.',
    'Quotation Sent': 'Langkah berikutnya: Tinjau rincian penawaran harga dan setujui jika sudah sesuai agar jadwal dapat dikunci.',
    Approved: 'Langkah berikutnya: Admin mengonfirmasi pesanan dan mengunci stok unit. Lakukan DP 30% sampai 50% setelah invoice terbit.',
    Confirmed: 'Langkah berikutnya: Jadwal dan unit sudah terkunci. Pastikan sisa tagihan dilunasi pada H-0 setelah check sound.',
    'In Progress': 'Langkah berikutnya: Unit sedang digunakan/dikirim untuk acara. Kru akan mencatat kondisi alat saat pengembalian.',
    Completed: 'Pesanan telah selesai dan pengembalian unit tercatat. Terima kasih telah menggunakan layanan Dhanis Production.'
  };
  return `
    <ol class="lifecycle-strip" aria-label="Tahapan status pesanan">
      ${LIFECYCLE_STEPS.map((st, idx) => {
        const cls = idx < activeIdx ? 'is-done' : idx === activeIdx ? 'is-current' : '';
        return `<li class="lifecycle-step ${cls}"${idx === activeIdx ? ' aria-current="step"' : ''}><span class="lifecycle-step-dot" aria-hidden="true"></span><span>${esc(st.label)}</span></li>`;
      }).join('')}
    </ol>
    <p class="lifecycle-next-note">${esc(nextHints[normalized] || nextHints.Submitted)}</p>`;
}

export function renderCustomerAI() {
  const draftItems = state.reqDraft.items;
  return `
    <div class="page-header">
      <div>
        <h1>Konsultasi Kebutuhan Event</h1>
        <p class="page-desc">Saran paket disesuaikan dengan daftar alat dan panduan layanan Dhanis Production. Kepastian stok pada tanggal acara tetap dikonfirmasi Admin.</p>
      </div>
      <div class="page-actions">
        <a class="btn btn-secondary" href="https://wa.me/${COMPANY_INFO.whatsapp}?text=${encodeURIComponent('Halo Admin Dhanis Production, saya ingin melanjutkan konsultasi dari Dhanis Pro.')}" target="_blank" rel="noopener noreferrer">Hubungi Staf via WhatsApp</a>
      </div>
    </div>

    <div class="ai-layout">
      <div class="chat-window">
        <div class="chat-messages" id="customer-chat-messages" aria-live="polite">
          ${state.aiCustomerMessages
            .map(
              (m, idx) => `
            <div class="chat-msg ${m.sender === 'user' ? 'chat-msg-user' : 'chat-msg-ai'}" data-msg-idx="${idx}">
              <div class="chat-msg-meta">${m.sender === 'user' ? 'Anda' : 'Asisten Dhanis Production'}</div>
              <div class="chat-msg-content">${m.sender === 'user' ? `<div style="white-space:pre-line;">${esc(m.text)}</div>` : formatSafeMarkdown(m.text)}${m.streaming ? '<span class="chat-stream-cursor" aria-hidden="true"></span>' : ''}</div>
              ${
                m.recommendations && m.recommendations.length > 0
                  ? `<div class="chat-rec-list">
                      ${m.recommendations
                        .map(
                          (rec) => `
                        <div class="card chat-rec-card">
                          <div style="display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap;">
                            <strong class="mono" style="font-size:0.8rem;">${esc(rec.equipment.sku)}</strong>
                            <span class="mono" style="font-size:0.8rem;font-weight:700;">${rp(rec.equipment.unitPrice)} x${rec.qty}</span>
                          </div>
                          <div style="font-weight:700;margin:4px 0;">${esc(rec.equipment.name)}</div>
                          <div style="font-size:0.82rem;color:var(--color-text-secondary);margin-bottom:8px;">Alasan: ${esc(rec.reason)}</div>
                          <button type="button" class="btn btn-secondary" data-add-draft="${esc(rec.equipment.id)}">Tambah ke Draf Kebutuhan</button>
                        </div>`
                        )
                        .join('')}
                    </div>`
                  : ''
              }
              ${
                m.draftContext
                  ? `<div style="margin-top:10px;"><button type="button" class="btn btn-primary" data-apply-ai-draft="${idx}">Masukkan Semua Rekomendasi ke Form Permintaan</button></div>`
                  : ''
              }
              ${
                m.sources && m.sources.length > 0
                  ? `<div class="source-chip-list">${m.sources.map((s) => `<span class="badge badge-neutral">Sumber: ${esc(s.title)}</span>`).join('')}</div>`
                  : ''
              }
            </div>`
            )
            .join('')}
        </div>
        ${
          state.aiCustomerError
            ? `<div class="chat-retry-row" role="alert">
                <span>${esc(state.aiCustomerError)}</span>
                <div style="display:flex;gap:8px;flex-wrap:wrap;">
                  ${state.aiCustomerLastPrompt ? `<button type="button" id="retry-customer-ai-btn" class="btn btn-secondary">Coba Ulang</button>` : ''}
                  <a class="btn btn-secondary" href="${esc(COMPANY_INFO.whatsappUrl)}" target="_blank" rel="noopener noreferrer">Chat WhatsApp</a>
                </div>
              </div>`
            : ''
        }
        <div class="chat-status-bar" id="customer-ai-status" role="status" style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">
          ${
            state.aiCustomerLoading
              ? renderBrandLoader(state.aiCustomerState || 'Dhanis AI sedang menyusun rekomendasi...', 'inline')
              : `<span>Status: ${esc(state.aiCustomerState === 'Idle' ? (hasLocalPhpApi() ? 'Tersambung Ke Katalog Resmi' : 'Mode Pratinjau Lokal') : state.aiCustomerState)}</span>`
          }
          <button type="button" id="reset-customer-ai-btn" class="btn btn-secondary" style="min-height:44px;padding:6px 12px;font-size:0.78rem;" ${state.aiCustomerLoading ? 'disabled' : ''}>Mulai Topik Baru</button>
        </div>
        <form id="customer-ai-form" class="chat-composer">
          <label for="customer-ai-input" class="sr-only">Tulis pertanyaan kebutuhan acara Anda</label>
          <input id="customer-ai-input" type="text" class="form-control" placeholder="Ceritakan jenis acara, perkiraan tamu, lokasi, dan daya listrik..." autocomplete="off" ${state.aiCustomerLoading ? 'disabled' : ''}>
          <button type="submit" class="btn btn-primary" ${state.aiCustomerLoading ? 'disabled' : ''}>${state.aiCustomerLoading ? 'Mengirim...' : 'Kirim'}</button>
        </form>
      </div>

      <div style="display:grid;gap:16px;">
        <div class="card">
          <h2 style="font-size:1.05rem;">Contoh Pertanyaan</h2>
          <p style="font-size:0.82rem;color:var(--color-text-secondary);">Pilih salah satu topik untuk langsung bertanya:</p>
          <div style="display:grid;gap:8px;">
            <button type="button" class="btn btn-secondary" style="justify-content:flex-start;text-align:left;" data-ai-suggest="Saya membutuhkan sound system untuk acara pengajian dengan sekitar 800 peserta di lapangan terbuka Bantul.">Pengajian 800 peserta di lapangan terbuka</button>
            <button type="button" class="btn btn-secondary" style="justify-content:flex-start;text-align:left;" data-ai-suggest="Wedding outdoor 300 tamu di Sleman listrik rumah 2200 watt, paket apa yang cocok dan DP berapa?">Wedding outdoor 300 tamu + daya 2200W + DP</button>
            <button type="button" class="btn btn-secondary" style="justify-content:flex-start;text-align:left;" data-ai-suggest="Paket konser atau pensi kampus outdoor 2500 penonton lengkap dengan rigging dan lighting.">Konser / Pensi Kampus 2.500 penonton</button>
            <button type="button" class="btn btn-secondary" style="justify-content:flex-start;text-align:left;" data-ai-suggest="Area layanan mencakup mana saja dan bagaimana aturan DP serta pelunasannya?">Area layanan DIY/Jateng &amp; aturan DP</button>
          </div>
        </div>

        <div class="card">
          <h2 style="font-size:1.05rem;">Daftar Kebutuhan (${draftItems.length} item)</h2>
          ${
            draftItems.length === 0
              ? `<p style="font-size:0.85rem;color:var(--color-text-secondary);">Belum ada item dipilih. Tambahkan dari kartu rekomendasi AI atau halaman Katalog.</p>`
              : `<ul class="spec-list">
                  ${draftItems
                    .map((it) => {
                      const eq = state.equipment.find((e) => e.id === it.equipmentId);
                      return eq
                        ? `<li class="spec-row"><span>${esc(eq.name)} (x${it.qty}${it.duration > 1 ? `, ${it.duration} hr` : ''})</span><span class="mono">${rp(eq.unitPrice * it.qty * (it.duration || 1))}</span></li>`
                        : '';
                    })
                    .join('')}
                </ul>
                <p class="mono" style="font-weight:700;">Estimasi Awal: ${rp(calcItemsSubtotal(draftItems))}</p>`
          }
          <a href="#rental-request" class="btn btn-primary" style="width:100%;" data-nav="rental-request">Lanjut ke Form Permintaan Sewa</a>
        </div>
      </div>
    </div>
  `;
}

export function renderRentalRequest() {
  const d = state.reqDraft;
  const effectiveEndDate = d.endDate && d.endDate >= d.startDate ? d.endDate : d.startDate;
  const spanDays = daysBetweenInclusive(d.startDate, effectiveEndDate);
  const estSub = calcItemsSubtotal(d.items);

  return `
    <div class="page-header">
      <div>
        <h1>Form Permintaan Penyewaan</h1>
        <p class="page-desc">Lengkapi detail acara dan kebutuhan perlengkapan agar Admin dapat memeriksa ketersediaan tanggal dan menyiapkan Quotation resmi.</p>
      </div>
    </div>

    <div class="stepper-progress" aria-label="Progres pengisian formulir">
      <div class="stepper-progress-meta">
        <strong>Langkah ${state.reqStep} dari 3</strong>
        <span>${state.reqStep === 1 ? 'Detail Acara & Kontak' : state.reqStep === 2 ? 'Pemilihan Perlengkapan' : 'Tinjauan Akhir'}</span>
      </div>
      <div class="stepper-progress-track" aria-hidden="true">
        <div class="stepper-progress-fill" style="width:${Math.round((state.reqStep / 3) * 100)}%;"></div>
      </div>
    </div>

    <nav class="tabs-bar" aria-label="Tahapan form permintaan">
      <button type="button" class="tab-btn" aria-current="${state.reqStep === 1 ? 'step' : 'false'}" data-req-step="1">1. Detail Acara &amp; Kontak</button>
      <button type="button" class="tab-btn" aria-current="${state.reqStep === 2 ? 'step' : 'false'}" data-req-step="2">2. Daftar Perlengkapan (${d.items.length})</button>
      <button type="button" class="tab-btn" aria-current="${state.reqStep === 3 ? 'step' : 'false'}" data-req-step="3">3. Tinjau &amp; Kirim</button>
    </nav>

    <form id="rental-request-form" class="card" novalidate>
      ${
        state.reqStep === 1
          ? `
        <h2>1. Informasi Kontak &amp; Acara</h2>
        <div class="grid-2">
          <div class="form-group">
            <label for="req-name" class="form-label">Nama Lengkap *</label>
            <input id="req-name" class="form-control" value="${esc(d.customerName)}" required>
          </div>
          <div class="form-group">
            <label for="req-org" class="form-label">Instansi / Panitia (Opsional)</label>
            <input id="req-org" class="form-control" value="${esc(d.organization)}" placeholder="Contoh: Panitia Pengajian / EO">
          </div>
          <div class="form-group">
            <label for="req-wa" class="form-label">Nomor WhatsApp *</label>
            <input id="req-wa" type="tel" class="form-control" value="${esc(d.whatsapp)}" placeholder="08xxxxxxxxxx" aria-describedby="req-wa-hint" required>
            <span id="req-wa-hint" class="form-hint">Format: 08xx atau 628xx (9 sampai 15 digit), dipakai untuk konfirmasi dan pelacakan booking.</span>
          </div>
          <div class="form-group">
            <label for="req-event-type" class="form-label">Jenis Acara *</label>
            <select id="req-event-type" class="form-control">
              ${['Wedding', 'Konser / Pentas Seni', 'Pengajian / Acara Komunitas', 'Acara Korporasi / Seminar', 'Lainnya']
                .map((opt) => `<option value="${opt}" ${d.eventType === opt ? 'selected' : ''}>${opt}</option>`)
                .join('')}
            </select>
          </div>
          <div class="form-group">
            <label for="req-event-name" class="form-label">Nama / Deskripsi Singkat Acara *</label>
            <input id="req-event-name" class="form-control" value="${esc(d.eventName)}" placeholder="Contoh: Pengajian Akbar Lapangan Bantul" required>
          </div>
          <div class="form-group">
            <label for="req-venue" class="form-label">Lokasi / Alamat Venue *</label>
            <input id="req-venue" class="form-control" value="${esc(d.venue)}" placeholder="Contoh: Lapangan Trirenggo, Bantul, DIY" required>
          </div>
          <div class="form-group">
            <label for="req-date" class="form-label">Tanggal Mulai Acara *</label>
            <input id="req-date" type="date" class="form-control" min="${todayISO()}" value="${esc(d.startDate)}" required>
          </div>
          <div class="form-group">
            <label for="req-end-date" class="form-label">Tanggal Selesai Acara * (<span id="req-duration-pill" style="color:var(--color-accent-ink);font-weight:700;">${spanDays} hari</span>)</label>
            <input id="req-end-date" type="date" class="form-control" min="${esc(d.startDate || todayISO())}" value="${esc(effectiveEndDate)}" required>
          </div>
          <div class="form-group">
            <label for="req-venue-type" class="form-label">Tipe Lokasi</label>
            <select id="req-venue-type" class="form-control">
              <option value="Outdoor" ${d.venueType === 'Outdoor' ? 'selected' : ''}>Outdoor (Lapangan / Terbuka)</option>
              <option value="Indoor" ${d.venueType === 'Indoor' ? 'selected' : ''}>Indoor (Gedung / Ballroom)</option>
            </select>
          </div>
          <div class="form-group">
            <label for="req-guests" class="form-label">Perkiraan Jumlah Peserta</label>
            <input id="req-guests" type="number" min="10" class="form-control" value="${esc(d.guests)}">
          </div>
          <div class="form-group">
            <label for="req-power" class="form-label">Daya Listrik Venue (Watt, bila diketahui)</label>
            <input id="req-power" type="number" min="0" class="form-control" value="${esc(d.powerWatt)}">
          </div>
          <div class="form-group">
            <label for="req-time" class="form-label">Jam Acara (Opsional)</label>
            <input id="req-time" class="form-control" value="${esc(d.eventTime)}" placeholder="08:00 - 15:00 WIB">
          </div>
        </div>
        <div class="form-group">
          <label for="req-notes" class="form-label">Catatan Tambahan</label>
          <textarea id="req-notes" class="form-control" placeholder="Kebutuhan survei venue, jam loading, atau catatan teknis lain...">${esc(d.notes)}</textarea>
        </div>
        <div id="req-step1-error" class="form-error" hidden></div>
        <div style="display:flex;justify-content:flex-end;margin-top:16px;">
          <button type="button" id="req-next-1" class="btn btn-primary">Lanjut ke Daftar Perlengkapan</button>
        </div>`
          : state.reqStep === 2
          ? `
        <h2>2. Pilih atau Sesuaikan Daftar Perlengkapan (${spanDays} Hari)</h2>
        <div class="form-group">
          <label for="req-add-select" class="form-label">Tambah Perlengkapan dari Katalog</label>
          <div style="display:flex;gap:8px;flex-wrap:wrap;">
            <select id="req-add-select" class="form-control" style="flex:1;min-width:220px;">
              ${state.equipment
                .filter((e) => isPublishedEquipment(e))
                .map((e) => `<option value="${esc(e.id)}">[${esc(e.sku)}] ${esc(e.name)} (${rp(e.unitPrice)})</option>`)
                .join('')}
            </select>
            <button type="button" id="req-add-item-btn" class="btn btn-secondary">Tambahkan Item</button>
          </div>
        </div>
        ${
          d.items.length === 0
            ? `<div class="state-box" style="margin:16px 0;">
                <h3 style="font-size:1.02rem;margin:0;">Belum ada perlengkapan dipilih</h3>
                <p class="page-desc">Tambahkan dari pilihan di atas, pilih paket cepat di bawah, atau minta rekomendasi dari Dhanis AI.</p>
                <div style="display:flex;gap:8px;flex-wrap:wrap;justify-content:center;">
                  <button type="button" class="btn btn-secondary" data-quick-draft="point-source-sound">+ Point Source Sound</button>
                  <button type="button" class="btn btn-secondary" data-quick-draft="line-array-system">+ Line Array System</button>
                  <button type="button" class="btn btn-secondary" data-quick-draft="stage-lighting-rig">+ Stage Lighting</button>
                  <a href="#ai-customer" class="btn btn-primary" data-nav="ai-customer">Tanya Dhanis AI</a>
                </div>
              </div>`
            : `<div class="table-wrap" style="margin:16px 0;">
                <table class="data-table responsive-cards">
                  <thead><tr><th>SKU</th><th>Perlengkapan</th><th>Qty</th><th>Durasi (Hari)</th><th>Harga Indikatif</th><th>Subtotal</th><th>Aksi</th></tr></thead>
                  <tbody>
                    ${d.items
                      .map((it, idx) => {
                        const eq = state.equipment.find((e) => e.id === it.equipmentId);
                        if (!eq) return '';
                        const dur = Math.max(1, Number(it.duration || spanDays));
                        return `<tr>
                          <td data-label="SKU" class="mono">${esc(eq.sku)}</td>
                          <td data-label="Perlengkapan">${esc(eq.name)}</td>
                          <td data-label="Qty">
                            <input id="req-qty-${idx}" type="number" min="1" max="50" class="form-control" style="width:76px;" value="${it.qty}" data-req-qty-idx="${idx}" aria-label="Jumlah unit ${esc(eq.name)}">
                          </td>
                          <td data-label="Durasi">
                            <input id="req-dur-${idx}" type="number" min="1" max="30" class="form-control" style="width:76px;" value="${dur}" data-req-dur-idx="${idx}" aria-label="Durasi hari ${esc(eq.name)}">
                          </td>
                          <td data-label="Harga" class="mono">${rp(eq.unitPrice)}</td>
                          <td data-label="Subtotal" class="mono">${rp(eq.unitPrice * it.qty * dur)}</td>
                          <td data-label="Aksi"><button type="button" class="btn btn-danger" data-req-remove-idx="${idx}">Hapus</button></td>
                        </tr>`;
                      })
                      .join('')}
                  </tbody>
                </table>
              </div>`
        }
        <p class="mono" style="font-weight:700;font-size:1.05rem;">Estimasi Awal Item: ${rp(estSub)}</p>
        <div style="display:flex;justify-content:space-between;gap:8px;margin-top:16px;flex-wrap:wrap;">
          <button type="button" class="btn btn-secondary" data-req-step="1">Kembali</button>
          <button type="button" class="btn btn-primary" data-req-step="3">Lanjut ke Tinjauan</button>
        </div>`
          : `
        <h2>3. Tinjau &amp; Kirim Permintaan Penyewaan</h2>
        <div class="alert alert-info">Permintaan yang dikirim akan langsung masuk ke meja Admin untuk dicek ketersediaan unitnya. Jadwal belum terkunci sampai penawaran disetujui dan DP diverifikasi.</div>
        <ul class="spec-list">
          <li class="spec-row"><span class="spec-key">Pemohon</span><span>${esc(d.customerName)} (${esc(d.whatsapp)})</span></li>
          <li class="spec-row"><span class="spec-key">Acara</span><span>${esc(d.eventName || d.eventType)} (${esc(d.venueType)}, ${esc(d.guests)} peserta)</span></li>
          <li class="spec-row"><span class="spec-key">Jadwal &amp; Durasi</span><span class="mono">${esc(d.startDate)}${effectiveEndDate !== d.startDate ? ` s/d ${esc(effectiveEndDate)}` : ''} (${spanDays} hari)</span></li>
          <li class="spec-row"><span class="spec-key">Lokasi Venue</span><span>${esc(d.venue || 'Belum diisi')}</span></li>
          <li class="spec-row"><span class="spec-key">Estimasi Awal</span><strong class="mono">${rp(estSub)}</strong></li>
        </ul>
        <h3 style="font-size:1rem;margin:16px 0 8px;">Rincian Perlengkapan Diajukan (${d.items.length > 0 ? d.items.length : 1} item)</h3>
        ${
          d.items.length === 0
            ? `<div class="alert alert-warning" style="margin-bottom:12px;">Anda belum memilih unit spesifik di Langkah 2. Jika langsung dikirim, sistem menyertakan paket dasar <strong>Point Source Sound System</strong> sebagai referensi awal untuk ditinjau Admin.</div>`
            : `<div class="table-wrap" style="margin-bottom:12px;">
                <table class="data-table responsive-cards">
                  <thead><tr><th>SKU</th><th>Perlengkapan</th><th>Qty</th><th>Durasi</th><th>Subtotal Indikatif</th></tr></thead>
                  <tbody>
                    ${d.items
                      .map((it) => {
                        const eq = state.equipment.find((e) => e.id === it.equipmentId);
                        if (!eq) return '';
                        const dur = Math.max(1, Number(it.duration || spanDays));
                        return `<tr>
                          <td data-label="SKU" class="mono">${esc(eq.sku)}</td>
                          <td data-label="Perlengkapan">${esc(eq.name)}</td>
                          <td data-label="Qty" class="mono">${it.qty}</td>
                          <td data-label="Durasi" class="mono">${dur} hari</td>
                          <td data-label="Subtotal" class="mono">${rp(eq.unitPrice * it.qty * dur)}</td>
                        </tr>`;
                      })
                      .join('')}
                  </tbody>
                </table>
              </div>`
        }
        <label class="checkbox-row" style="display:flex;gap:10px;align-items:flex-start;margin-top:14px;min-height:44px;">
          <input id="req-privacy-consent" type="checkbox" required style="width:20px;height:20px;flex-shrink:0;margin-top:2px;">
          <span>Saya menyetujui <a href="./privacy.html" target="_blank" rel="noopener noreferrer">Kebijakan Privasi</a> dan <a href="./terms.html" target="_blank" rel="noopener noreferrer">Syarat &amp; Ketentuan Sewa</a> untuk pemrosesan permintaan ini.</span>
        </label>
        <div id="req-submit-error" class="form-error" hidden></div>
        <div style="display:flex;justify-content:space-between;gap:8px;margin-top:20px;flex-wrap:wrap;">
          <button type="button" class="btn btn-secondary" data-req-step="2">Kembali Ubah Alat</button>
          <button type="submit" id="req-submit-btn" class="btn btn-primary btn-lg" ${state.reqSubmitting ? 'disabled' : ''}>${state.reqSubmitting ? 'Mengirim Permintaan...' : 'Kirim Permintaan Sewa'}</button>
        </div>`
      }
    </form>
  `;
}

export function buildBookingWaUrl(bk) {
  const itemText = (bk.items || [])
    .map((it) => {
      const eq = state.equipment.find((e) => e.id === it.equipmentId || e.sku === it.sku);
      const label = it.name || (eq ? eq.name : it.equipmentId);
      return `- ${label} (x${it.qty}${it.duration > 1 ? `, ${it.duration} hari` : ''})`;
    })
    .join('\n');
  const start = bk.startDate || bk.start_date;
  const end = bk.endDate || bk.end_date || start;
  const dateLabel = end && end !== start ? `${start} s/d ${end}` : start;
  const msg = `Halo Admin Dhanis Production, saya ingin mengonfirmasi permintaan sewa:\nKode Booking: ${bk.id || bk.booking_code}\nAcara: ${bk.eventName || bk.event_name || bk.eventType || bk.event_type}\nTanggal: ${dateLabel}\nLokasi: ${bk.venue || bk.venue_address}\nPerlengkapan:\n${itemText || '- Konsultasi paket'}`;
  return `https://wa.me/${COMPANY_INFO.whatsapp}?text=${encodeURIComponent(msg)}`;
}

export function renderMyOrders() {
  const bookings = state.customerBookings;
  const filtered =
    state.customerOrderTab === 'all'
      ? bookings
      : state.customerOrderTab === 'quotation'
      ? bookings.filter((b) => state.quotations.some((q) => q.bookingId === b.id))
      : bookings.filter((b) => ['Confirmed', 'In Progress', 'Completed'].includes(b.status));

  const tracked = state.trackedBooking;
  const submittedBk = state.lastSubmittedBookingCode
    ? bookings.find((b) => b.id === state.lastSubmittedBookingCode) || {
        id: state.lastSubmittedBookingCode,
        eventType: 'Permintaan Sewa',
        startDate: '',
        venue: ''
      }
    : null;

  return `
    <div class="page-header">
      <div>
        <h1>Pesanan &amp; Dokumen Saya</h1>
        <p class="page-desc">Pantau status kode booking, setujui penawaran resmi Admin, unggah bukti transfer DP atau pelunasan, lalu cetak Invoice atau Kuitansi.</p>
      </div>
      <div class="page-actions">
        <a href="#rental-request" class="btn btn-primary" data-nav="rental-request">Buat Permintaan Baru</a>
      </div>
    </div>

    ${
      submittedBk
        ? `<div class="alert alert-success booking-confirm-banner" role="status" aria-live="polite">
            <div>
              <strong>Permintaan sewa berhasil diajukan.</strong>
              Simpan kode booking <strong class="mono">${esc(submittedBk.id)}</strong> untuk melacak status verifikasi Admin dan konfirmasi WhatsApp.
            </div>
            <div class="booking-confirm-actions">
              <button type="button" class="btn btn-primary" data-copy-booking="${esc(submittedBk.id)}">Salin Kode Booking</button>
              <a class="btn btn-secondary" href="${esc(buildBookingWaUrl(submittedBk))}" target="_blank" rel="noopener noreferrer">Konfirmasi WhatsApp</a>
              <button type="button" class="btn btn-ghost" id="dismiss-submitted-banner">Tutup</button>
            </div>
          </div>`
        : ''
    }

    <section class="card track-order-card" style="margin-bottom:20px;" aria-labelledby="track-booking-heading">
      <h2 id="track-booking-heading" style="font-size:1.05rem;margin-bottom:6px;">Lacak Status Booking Resmi</h2>
      <p style="font-size:0.86rem;color:var(--color-text-secondary);margin-bottom:12px;">Masukkan kode booking dan minimal 4 digit terakhir nomor WhatsApp pemohon untuk melihat status pesanan.</p>
      <form id="track-booking-form" class="track-order-form" novalidate>
        <div>
          <label for="track-code" class="form-label">Kode Booking</label>
          <input id="track-code" class="form-control mono" value="${esc(state.trackQueryCode)}" placeholder="Contoh: BK-202612-001" required>
        </div>
        <div>
          <label for="track-wa" class="form-label">4 Digit Terakhir WhatsApp</label>
          <input id="track-wa" type="tel" class="form-control mono" value="${esc(state.trackQueryWa)}" placeholder="Contoh: 1111" required>
        </div>
        <div style="display:flex;align-items:flex-end;">
          <button type="submit" class="btn btn-primary" style="width:100%;" ${state.trackBookingLoading ? 'disabled' : ''}>${state.trackBookingLoading ? 'Mencari...' : 'Lacak Status'}</button>
        </div>
      </form>
      <div id="track-booking-feedback" aria-live="polite" style="margin-top:12px;">
        ${state.trackBookingLoading ? renderBrandLoader('Melacak kode booking resmi di server...', 'inline') : ''}
        ${!state.trackBookingLoading && state.trackBookingError ? `<div class="alert alert-warning" style="margin:0;">${esc(state.trackBookingError)}</div>` : ''}
        ${
          !state.trackBookingLoading && tracked
            ? `<div class="track-result-box">
                <div style="display:flex;flex-wrap:wrap;justify-content:space-between;gap:8px;align-items:center;margin-bottom:8px;">
                  <div>
                    <span class="mono" style="font-weight:700;">${esc(tracked.booking_code)}</span>
                    <span class="badge badge-neutral" style="margin-left:6px;">${esc(tracked.sourceLabel || 'Tercatat di Sistem')}</span>
                  </div>
                  ${statusBadge(tracked.status)}
                </div>
                <div style="font-weight:700;margin-bottom:4px;">${esc(tracked.event_name || tracked.event_type)}</div>
                <div style="font-size:0.84rem;color:var(--color-text-secondary);margin-bottom:10px;">
                  Pemohon: ${esc(tracked.customer_name_masked || '-')} | Tanggal: <span class="mono">${esc(tracked.start_date)}${tracked.end_date && tracked.end_date !== tracked.start_date ? ` s/d ${esc(tracked.end_date)}` : ''}</span> | Lokasi: ${esc(tracked.venue_address)}
                </div>
                ${renderBookingLifecycle(tracked.status)}
                <div style="font-size:0.84rem;margin-bottom:10px;">
                  Perlengkapan: ${(tracked.items || []).length > 0 ? tracked.items.map((it) => `${esc(it.name)} (x${it.qty})`).join(', ') : 'Akan dikonfirmasi oleh Admin'}
                </div>
                <div style="display:flex;gap:8px;flex-wrap:wrap;">
                  <button type="button" class="btn btn-primary" data-copy-booking="${esc(tracked.booking_code)}">Salin Kode Booking</button>
                  <a class="btn btn-secondary" href="${esc(buildBookingWaUrl(tracked))}" target="_blank" rel="noopener noreferrer">Konfirmasi via WhatsApp</a>
                </div>
              </div>`
            : ''
        }
      </div>
    </section>

    <div class="tabs-bar" role="group" aria-label="Filter pesanan pelanggan">
      <button type="button" class="tab-btn" aria-pressed="${state.customerOrderTab === 'all'}" data-cust-tab="all">Semua (${bookings.length})</button>
      <button type="button" class="tab-btn" aria-pressed="${state.customerOrderTab === 'quotation'}" data-cust-tab="quotation">Penawaran / Quotation</button>
      <button type="button" class="tab-btn" aria-pressed="${state.customerOrderTab === 'active'}" data-cust-tab="active">Pesanan Terkonfirmasi</button>
    </div>

    <div style="display:grid;gap:16px;">
      ${
        filtered.length === 0
          ? `<div class="state-box">
              <h2 style="font-size:1.1rem;margin-bottom:6px;">Belum Ada Pengajuan</h2>
              <p style="max-width:48ch;margin:0 auto 14px;color:var(--color-text-secondary);">Buat permintaan sewa baru dari katalog, masuk ke akun pelanggan untuk melihat riwayat pengajuan, atau lacak kode booking lewat kolom di atas.</p>
              <div style="display:flex;justify-content:center;gap:8px;flex-wrap:wrap;">
                <a href="#rental-request" class="btn btn-primary" data-nav="rental-request">Buat Permintaan Sewa</a>
                ${!state.authenticated ? `<a href="#login" class="btn btn-secondary" data-nav="login">Masuk Akun Pelanggan</a>` : ''}
              </div>
            </div>`
          : filtered
              .map((bk) => {
                const qt = state.quotations.find((q) => q.bookingId === bk.id);
                const inv = state.invoices.find((i) => i.bookingId === bk.id);
                const invM = inv ? getInvoiceMetrics(inv) : null;
                const invPayments = inv ? state.payments.filter((p) => p.invoiceNumber === inv.number) : [];
                const pendingPay = invPayments.find((p) => p.status === 'Pending');
                const verifiedPay = invPayments.find((p) => p.status === 'Verified');

                return `
                <article class="card">
                  <div style="display:flex;flex-wrap:wrap;justify-content:space-between;gap:10px;margin-bottom:10px;">
                    <div>
                      <span class="mono" style="font-weight:700;">${esc(bk.id)}</span>
                      <h2 style="margin:4px 0 2px;font-size:1.15rem;">${esc(bk.eventName || bk.eventType)}</h2>
                      <div style="font-size:0.85rem;color:var(--color-text-secondary);">${esc(bk.startDate)}${bk.endDate && bk.endDate !== bk.startDate ? ` s/d ${esc(bk.endDate)}` : ''} | ${esc(bk.venue)} | ${esc(bk.guests)} peserta</div>
                    </div>
                    <div style="display:flex;gap:6px;align-items:flex-start;flex-wrap:wrap;">
                      ${statusBadge(bk.status)}
                      ${invM ? statusBadge(invM.paymentStatus) : ''}
                    </div>
                  </div>
                  ${renderBookingLifecycle(bk.status)}
                  <p style="font-size:0.875rem;margin-bottom:12px;">Perlengkapan (${(bk.items || []).length}): ${(bk.items || [])
                    .map((it) => {
                      const eq = state.equipment.find((e) => e.id === it.equipmentId || e.sku === it.sku);
                      return `${esc(it.name || eq?.name || it.equipmentId)} (x${it.qty}${it.duration > 1 ? `, ${it.duration} hr` : ''})`;
                    })
                    .join(', ') || 'Menunggu rincian Admin'}</p>
                  ${
                    invM
                      ? `<div class="spec-row" style="margin-bottom:10px;"><span>Total Tagihan / Terverifikasi / Sisa</span><span class="mono">${rp(invM.total)} / ${rp(invM.verifiedPaid)} / <strong>${rp(invM.remaining)}</strong></span></div>`
                      : ''
                  }
                  ${
                    pendingPay
                      ? `<div class="alert alert-info" style="margin-bottom:12px;">Bukti pembayaran <span class="mono">${esc(pendingPay.code)}</span> (${rp(pendingPay.amount)}, Ref: ${esc(pendingPay.reference)}) sedang menunggu verifikasi Admin. ${pendingPay.proofUrl ? `<a href="${esc(pendingPay.proofUrl)}" target="_blank" rel="noopener noreferrer">Lihat Bukti</a>` : ''}</div>`
                      : ''
                  }
                  <div style="display:flex;flex-wrap:wrap;gap:8px;">
                    <button type="button" class="btn btn-secondary" data-copy-booking="${esc(bk.id)}">Salin Kode</button>
                    <a class="btn btn-secondary" href="${esc(buildBookingWaUrl(bk))}" target="_blank" rel="noopener noreferrer">Konfirmasi WhatsApp</a>
                    ${qt ? `<button type="button" class="btn btn-secondary" data-preview-doc="quotation:${esc(qt.number)}">Lihat Quotation (${esc(qt.number)})</button>` : ''}
                    ${
                      qt && qt.status === 'Sent' && bk.status === 'Quotation Sent' && state.authenticated
                        ? `<button type="button" class="btn btn-primary" data-approve-qt="${esc(qt.number)}">Setujui Penawaran</button>`
                        : ''
                    }
                    ${inv ? `<button type="button" class="btn btn-secondary" data-preview-doc="invoice:${esc(inv.number)}">Lihat Invoice (${esc(inv.number)})</button>` : ''}
                    ${
                      inv && invM && invM.remaining > 0 && state.authenticated
                        ? `<button type="button" class="btn btn-primary" data-upload-proof="${esc(inv.number)}">Unggah Bukti Bayar</button>`
                        : ''
                    }
                    ${
                      verifiedPay
                        ? `<button type="button" class="btn btn-secondary" data-preview-doc="receipt:${esc(verifiedPay.receiptNumber || inv.number)}">Lihat Kuitansi (${esc(verifiedPay.receiptNumber)})</button>`
                        : ''
                    }
                  </div>
                </article>`;
              })
              .join('')
      }
    </div>
  `;
}

export function renderProfile() {
  if (!state.authenticated || !state.authUser) {
    return `
      <div class="state-box" style="max-width:520px;margin:24px auto;">
        <h1>Profil Akun</h1>
        <p class="page-desc">Anda belum masuk ke akun Dhanis Pro. Masuk terlebih dahulu untuk mengelola profil dan memantau riwayat pesanan akun Anda.</p>
        <div style="display:flex;justify-content:center;gap:8px;flex-wrap:wrap;margin-top:14px;">
          <a href="#login" class="btn btn-primary" data-nav="login">Masuk ke Akun</a>
          <a href="#register" class="btn btn-secondary" data-nav="register">Daftar Pelanggan</a>
        </div>
      </div>`;
  }
  return `
    <div style="max-width:600px;">
      <div class="page-header">
        <div>
          <h1>Profil Akun</h1>
          <p class="page-desc">Detail kontak utama yang dipakai untuk permintaan sewa dan dokumen penawaran resmi.</p>
        </div>
        <div class="page-actions">
          <a href="#my-orders" class="btn btn-secondary" data-nav="my-orders">Lihat Pesanan Saya</a>
          <a href="#rental-request" class="btn btn-primary" data-nav="rental-request">Buat Permintaan Sewa</a>
        </div>
      </div>
      ${
        !state.authUser.phone
          ? '<div class="alert alert-info" style="margin-bottom:14px;">Lengkapi nomor WhatsApp Anda agar tim Admin dapat mengirimkan penawaran resmi lebih cepat.</div>'
          : ''
      }
      <form id="profile-form" class="card" style="margin-bottom:16px;" novalidate>
        <div class="form-group">
          <label for="prof-email" class="form-label">Email Terdaftar</label>
          <input id="prof-email" class="form-control mono" value="${esc(state.authUser.email)}" disabled>
        </div>
        <div class="form-group">
          <label for="prof-name" class="form-label">Nama Lengkap</label>
          <input id="prof-name" class="form-control" value="${esc(state.authUser.full_name || state.reqDraft.customerName)}" required>
        </div>
        <div class="form-group">
          <label for="prof-wa" class="form-label">Nomor WhatsApp</label>
          <input id="prof-wa" type="tel" class="form-control" placeholder="08xxxxxxxxxx" value="${esc(state.authUser.phone || state.reqDraft.whatsapp)}" required>
          <span class="form-hint">Perubahan kontak disimpan langsung ke akun Anda di server dan disinkronkan ke draf formulir permintaan sewa.</span>
        </div>
        <div class="form-group">
          <label for="prof-role" class="form-label">Hak Akses Akun</label>
          <input id="prof-role" class="form-control mono" value="${esc(state.role.toUpperCase())}" disabled>
        </div>
        <div id="prof-error" class="form-error" hidden></div>
        <div style="display:flex;gap:10px;flex-wrap:wrap;">
          <button type="submit" class="btn btn-primary">Simpan Perubahan Kontak</button>
          <button type="button" class="btn btn-danger" id="logout-btn" data-action="server-logout">Keluar (Logout)</button>
        </div>
      </form>
      <details class="card">
        <summary style="font-weight:700;">Ganti Kata Sandi Akun</summary>
        <form id="customer-change-pw-form" style="margin-top:14px;" novalidate>
          <div class="form-group">
            <label for="cust-cp-current" class="form-label">Kata Sandi Saat Ini *</label>
            <input id="cust-cp-current" type="password" class="form-control" autocomplete="current-password" required>
          </div>
          <div class="form-group">
            <label for="cust-cp-new" class="form-label">Kata Sandi Baru (Minimal 8 karakter) *</label>
            <input id="cust-cp-new" type="password" class="form-control" autocomplete="new-password" minlength="8" required>
          </div>
          <div id="cust-cp-error" class="form-error" hidden></div>
          <button type="submit" class="btn btn-primary" style="margin-top:8px;">Simpan Kata Sandi Baru</button>
        </form>
      </details>
    </div>`;
}

export async function trackBookingLive(codeRaw, waRaw, renderApp) {
  const code = String(codeRaw || '').trim().toUpperCase();
  const waDigits = String(waRaw || '').replace(/\D+/g, '');
  state.trackQueryCode = code;
  state.trackQueryWa = waDigits;
  state.trackBookingError = '';
  state.trackedBooking = null;

  if (!code || waDigits.length < 4) {
    state.trackBookingError = 'Masukkan kode booking dan minimal 4 digit terakhir nomor WhatsApp pemohon.';
    renderApp();
    return;
  }

  state.trackBookingLoading = true;
  renderApp();

  if (hasLocalPhpApi()) {
    try {
      const res = await fetch(`./api/v1/bookings/track?code=${encodeURIComponent(code)}&wa=${encodeURIComponent(waDigits)}`, {
        headers: { Accept: 'application/json' }
      });
      const payload = await res.json().catch(() => null);
      if (res.ok && payload?.data) {
        state.trackedBooking = { ...payload.data, sourceLabel: 'Data Resmi Dhanis Pro' };
        state.trackBookingLoading = false;
        renderApp();
        return;
      }
      if (res.status === 404 || res.status === 422 || res.status === 429) {
        state.trackBookingError = payload?.error?.message || 'Kode booking atau nomor WhatsApp tidak ditemukan.';
        state.trackBookingLoading = false;
        renderApp();
        return;
      }
    } catch {
      // Fallback cleanly to local session records.
    }
  }

  const found = state.customerBookings.find((b) => {
    const bCode = String(b.id || '').toUpperCase();
    const bDigits = String(b.whatsapp || '').replace(/\D+/g, '');
    const checkLen = Math.min(waDigits.length, bDigits.length);
    return bCode === code && checkLen >= 4 && bDigits.slice(-checkLen) === waDigits.slice(-checkLen);
  });

  if (found) {
    state.trackedBooking = {
      booking_code: found.id,
      customer_name_masked: found.customerName,
      event_type: found.eventType,
      event_name: found.eventName || found.eventType,
      start_date: found.startDate,
      end_date: found.endDate || found.startDate,
      venue_address: found.venue,
      status: found.status,
      sourceLabel: 'Data Sesi Browser Lokal',
      items: (found.items || []).map((it) => {
        const eq = state.equipment.find((e) => e.id === it.equipmentId);
        return { name: it.name || (eq ? eq.name : it.equipmentId), qty: it.qty, duration: it.duration || 1 };
      })
    };
  } else {
    state.trackBookingError = 'Kode booking atau nomor WhatsApp tidak cocok dengan data yang tersedia.';
  }
  state.trackBookingLoading = false;
  renderApp();
}
