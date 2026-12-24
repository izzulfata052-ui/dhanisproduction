import { esc, rp, statusBadge, todayISO, addDaysISO } from '../../js/core/utils.js';
import { state, getInvoiceMetrics } from '../../js/core/state.js';
import { renderWorkspaceNotice } from '../../js/core/ui.js';

const PERIOD_OPTIONS = [
  { key: 'all', label: 'Semua Periode' },
  { key: 'month', label: 'Bulan Ini' },
  { key: '30d', label: '30 Hari Terakhir' },
  { key: '90d', label: '90 Hari Terakhir' }
];

function getPeriodBounds(period) {
  const today = todayISO();
  if (period === 'month') {
    return { from: `${today.slice(0, 7)}-01`, to: `${today.slice(0, 7)}-31`, label: `Bulan ${today.slice(0, 7)}` };
  }
  if (period === '30d') {
    return { from: addDaysISO(today, -30), to: today, label: `30 Hari (${addDaysISO(today, -30)} s/d ${today})` };
  }
  if (period === '90d') {
    return { from: addDaysISO(today, -90), to: today, label: `90 Hari (${addDaysISO(today, -90)} s/d ${today})` };
  }
  return { from: '', to: '', label: 'Semua data tersedia' };
}

function inPeriod(isoDate, bounds) {
  if (!bounds.from && !bounds.to) return true;
  const d = String(isoDate || '').slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(d)) return true;
  if (bounds.from && d < bounds.from) return false;
  if (bounds.to && d > bounds.to) return false;
  return true;
}

function getFilteredOwnerBookings(period) {
  const bounds = getPeriodBounds(period);
  return {
    bounds,
    bookings: state.bookings.filter((b) => inPeriod(b.startDate || b.createdAt, bounds))
  };
}

export function getFilteredOwnerInvoices(period = state.ownerPeriod || 'all', statusFilter = state.ownerReportStatus || 'all') {
  const bounds = getPeriodBounds(period);
  const invoices = state.invoices.filter((inv) => {
    const bk = state.bookings.find((b) => b.id === inv.bookingId);
    const refDate = bk?.startDate || inv.dueDate || inv.issuedAt || '';
    if (!inPeriod(refDate, bounds)) return false;
    if (statusFilter !== 'all') {
      return getInvoiceMetrics(inv).paymentStatus === statusFilter;
    }
    return true;
  });
  return { bounds, invoices };
}

function renderPeriodBar(activePeriod) {
  const bounds = getPeriodBounds(activePeriod);
  return `
    <div class="owner-period-bar" role="region" aria-label="Filter periode laporan">
      <div class="owner-period-chips" role="group" aria-label="Pilih rentang waktu">
        ${PERIOD_OPTIONS.map(
          (opt) => `<button type="button" class="tab-btn" aria-pressed="${activePeriod === opt.key}" data-owner-period="${opt.key}">${esc(opt.label)}</button>`
        ).join('')}
      </div>
      <span class="form-hint" style="margin:0;">Periode aktif: <strong>${esc(bounds.label)}</strong></span>
    </div>`;
}

export function renderOwnerDashboard() {
  const period = state.ownerPeriod || 'all';
  const { bookings } = getFilteredOwnerBookings(period);
  const { invoices } = getFilteredOwnerInvoices(period, 'all');

  const totalOrders = bookings.length;
  const totalBilled = invoices.reduce((s, i) => s + getInvoiceMetrics(i).total, 0);
  const totalVerified = invoices.reduce((s, i) => s + getInvoiceMetrics(i).verifiedPaid, 0);
  const totalUnpaid = Math.max(0, totalBilled - totalVerified);
  const collectionPct = totalBilled > 0 ? Math.round((totalVerified / totalBilled) * 100) : 0;
  const totalUnits = state.equipment.reduce((s, e) => s + Number(e.totalUnits || 0), 0);
  const mntUnits = state.equipment.reduce((s, e) => s + Number(e.maintenanceUnits || 0) + Number(e.damagedUnits || 0), 0);

  const catCounts = {};
  for (const b of bookings) {
    for (const it of b.items || []) {
      const eq = state.equipment.find((e) => e.id === it.equipmentId || e.sku === it.sku);
      if (eq) catCounts[eq.categoryLabel] = (catCounts[eq.categoryLabel] || 0) + Number(it.qty || 1);
    }
  }
  const catEntries = Object.entries(catCounts).sort((a, b) => b[1] - a[1]);
  const totalUnitsRequested = catEntries.reduce((s, [, c]) => s + c, 0);
  const maxVal = Math.max(1, ...catEntries.map((c) => c[1]));
  const readyUnits = Math.max(0, totalUnits - mntUnits);
  const readyPct = totalUnits > 0 ? Math.round((readyUnits / totalUnits) * 100) : 0;
  const activeOrders = state.rentalOrders.filter((ro) => ['Confirmed', 'In Progress'].includes(ro.status));
  const allocatedUnits = activeOrders.reduce(
    (sum, ro) => sum + (ro.items || []).reduce((s, it) => s + Number(it.qty || 1), 0),
    0
  );

  const monthMap = new Map();
  const ensureMonth = (monthKey) => {
    if (!monthMap.has(monthKey)) {
      monthMap.set(monthKey, { month: monthKey, bookings: 0, billed: 0, verified: 0 });
    }
    return monthMap.get(monthKey);
  };
  for (const b of bookings) {
    const mk = String(b.startDate || b.createdAt || '').slice(0, 7);
    if (/^\d{4}-\d{2}$/.test(mk)) ensureMonth(mk).bookings += 1;
  }
  for (const inv of invoices) {
    const bk = state.bookings.find((b) => b.id === inv.bookingId);
    const mk = String(bk?.startDate || inv.dueDate || inv.issuedAt || '').slice(0, 7);
    if (/^\d{4}-\d{2}$/.test(mk)) {
      const entry = ensureMonth(mk);
      const m = getInvoiceMetrics(inv);
      entry.billed += m.total;
      entry.verified += m.verifiedPaid;
    }
  }
  const monthlyRows = [...monthMap.values()].sort((a, b) => b.month.localeCompare(a.month));
  const monthlySumBk = monthlyRows.reduce((s, r) => s + r.bookings, 0);
  const monthlySumBilled = monthlyRows.reduce((s, r) => s + r.billed, 0);
  const monthlySumVerified = monthlyRows.reduce((s, r) => s + r.verified, 0);
  const monthlySumPct = monthlySumBilled > 0 ? Math.round((monthlySumVerified / monthlySumBilled) * 100) : 0;

  return `
    ${renderWorkspaceNotice()}
    <div class="page-header">
      <div>
        <h1>Executive Dashboard (Owner)</h1>
        <p class="page-desc">Ringkasan kinerja usaha dalam satuan Rupiah, unit armada, dan persentase penagihan terverifikasi.</p>
      </div>
      <div class="page-actions">
        <button type="button" class="btn btn-primary" data-nav="owner-reports">Buka Laporan &amp; Ekspor CSV</button>
      </div>
    </div>

    ${renderPeriodBar(period)}

    <div class="grid-metrics">
      <div class="card">
        <div class="spec-key">Total Permintaan &amp; Pesanan</div>
        <div style="font-size:1.6rem;font-weight:800;font-variant-numeric:tabular-nums;margin:6px 0;">${totalOrders}</div>
        <div class="form-hint">Satuan: transaksi · Sumber: booking sistem</div>
      </div>
      <div class="card">
        <div class="spec-key">Pemasukan Terverifikasi</div>
        <div style="font-size:1.35rem;font-weight:800;font-variant-numeric:tabular-nums;margin:6px 0;color:var(--color-success);">${rp(totalVerified)}</div>
        <div class="form-hint">${collectionPct}% dari total tagihan periode ini</div>
      </div>
      <div class="card">
        <div class="spec-key">Tagihan Belum Lunas</div>
        <div style="font-size:1.35rem;font-weight:800;font-variant-numeric:tabular-nums;margin:6px 0;color:var(--color-warning);">${rp(totalUnpaid)}</div>
        <div class="form-hint">Satuan: Rupiah · Total ${invoices.length} invoice</div>
      </div>
      <div class="card">
        <div class="spec-key">Kesehatan Inventaris</div>
        <div style="font-size:1.6rem;font-weight:800;font-variant-numeric:tabular-nums;margin:6px 0;">${totalUnits - mntUnits} / ${totalUnits}</div>
        <div class="form-hint">Satuan: unit · ${mntUnits} maintenance/rusak</div>
      </div>
    </div>

    <div class="grid-2">
      <div class="card">
        <h2>Kategori Peralatan Paling Sering Diminta</h2>
        <p class="form-hint" style="margin-bottom:14px;">Satuan: unit diminta pada periode terpilih (total ${totalUnitsRequested} unit).</p>
        ${
          catEntries.length === 0
            ? '<p style="color:var(--color-text-secondary);font-size:0.88rem;">Belum ada data permintaan peralatan pada periode ini.</p>'
            : `${catEntries
                .map(
                  ([label, count]) => `
                <div class="bar-chart-row">
                  <span>${esc(label)}</span>
                  <div class="bar-track" aria-hidden="true"><div class="bar-fill" style="width:${Math.round((count / maxVal) * 100)}%;"></div></div>
                  <span class="mono" style="font-weight:700;text-align:right;">${count}</span>
                </div>`
                )
                .join('')}
              <div class="table-wrap chart-companion-table">
                <table class="data-table responsive-cards">
                  <thead><tr><th>Kategori</th><th>Unit Diminta</th><th>Porsi (%)</th></tr></thead>
                  <tbody>
                    ${catEntries
                      .map(([label, count]) => {
                        const share = totalUnitsRequested > 0 ? Math.round((count / totalUnitsRequested) * 100) : 0;
                        return `<tr>
                          <td data-label="Kategori">${esc(label)}</td>
                          <td data-label="Unit Diminta" class="mono">${count} unit</td>
                          <td data-label="Porsi" class="mono">${share}%</td>
                        </tr>`;
                      })
                      .join('')}
                  </tbody>
                </table>
              </div>`
        }
      </div>

      <div class="card">
        <h2>Jejak Audit Terbaru (Audit Logs)</h2>
        <ul class="spec-list">
          ${
            state.auditLogs.length === 0
              ? '<li class="spec-row"><span>Belum ada catatan audit.</span></li>'
              : state.auditLogs
                  .slice(0, 8)
                  .map(
                    (a) => `<li class="spec-row"><span><strong>${esc(a.action)}</strong> <span class="badge badge-neutral" style="margin-left:4px;">${esc(a.role || a.actor)}</span><br><span style="font-size:0.8rem;color:var(--color-text-secondary);">${esc(a.detail)}</span></span><span class="mono" style="font-size:0.75rem;">${esc(String(a.at || '').slice(0, 16))}</span></li>`
                  )
                  .join('')
          }
        </ul>
      </div>
    </div>

    <div class="card" style="margin-top:16px;">
      <h2>Rekap Bulanan &amp; Utilisasi Armada</h2>
      <p class="form-hint" style="margin-bottom:14px;">Dihitung langsung dari data booking, invoice, pesanan aktif, dan inventaris tercatat pada periode aktif.</p>
      <div class="grid-3" style="margin-bottom:16px;">
        <div class="card">
          <div class="spec-key">Unit Siap Sewa</div>
          <div class="mono" style="font-size:1.35rem;font-weight:800;margin:4px 0;">${readyUnits} / ${totalUnits} (${readyPct}%)</div>
          <div class="form-hint">${mntUnits} unit maintenance/rusak</div>
        </div>
        <div class="card">
          <div class="spec-key">Unit Teralokasi Aktif</div>
          <div class="mono" style="font-size:1.35rem;font-weight:800;margin:4px 0;">${allocatedUnits} unit</div>
          <div class="form-hint">Pada ${activeOrders.length} pesanan Confirmed / In Progress</div>
        </div>
        <div class="card">
          <div class="spec-key">Tingkat Tertagih Periode</div>
          <div class="mono" style="font-size:1.35rem;font-weight:800;margin:4px 0;color:var(--color-success);">${collectionPct}%</div>
          <div class="form-hint">${rp(totalVerified)} dari ${rp(totalBilled)}</div>
        </div>
      </div>
      <div class="table-wrap">
        <table class="data-table responsive-cards">
          <thead>
            <tr>
              <th>Bulan</th>
              <th>Transaksi</th>
              <th>Total Tagihan</th>
              <th>Terverifikasi</th>
              <th>% Tertagih</th>
            </tr>
          </thead>
          <tbody>
            ${
              monthlyRows.length === 0
                ? '<tr><td colspan="5" style="text-align:center;color:var(--color-text-secondary);">Belum ada transaksi bulanan pada periode ini.</td></tr>'
                : monthlyRows
                    .map((row) => {
                      const pct = row.billed > 0 ? Math.round((row.verified / row.billed) * 100) : 0;
                      return `<tr>
                        <td data-label="Bulan" class="mono">${esc(row.month)}</td>
                        <td data-label="Transaksi" class="mono">${row.bookings}</td>
                        <td data-label="Total Tagihan" class="mono">${rp(row.billed)}</td>
                        <td data-label="Terverifikasi" class="mono">${rp(row.verified)}</td>
                        <td data-label="% Tertagih" class="mono">${pct}%</td>
                      </tr>`;
                    })
                    .join('')
            }
          </tbody>
          ${
            monthlyRows.length > 0
              ? `<tfoot>
                  <tr class="table-foot-row">
                    <td data-label="Ringkasan">Total (${monthlyRows.length} bulan)</td>
                    <td data-label="Transaksi" class="mono">${monthlySumBk}</td>
                    <td data-label="Total Tagihan" class="mono">${rp(monthlySumBilled)}</td>
                    <td data-label="Terverifikasi" class="mono">${rp(monthlySumVerified)}</td>
                    <td data-label="% Tertagih" class="mono">${monthlySumPct}%</td>
                  </tr>
                </tfoot>`
              : ''
          }
        </table>
      </div>
    </div>
  `;
}

export function renderOwnerReports() {
  const period = state.ownerPeriod || 'all';
  const statusFilter = state.ownerReportStatus || 'all';
  const { invoices } = getFilteredOwnerInvoices(period, statusFilter);
  const sumTotal = invoices.reduce((s, inv) => s + getInvoiceMetrics(inv).total, 0);
  const sumVerified = invoices.reduce((s, inv) => s + getInvoiceMetrics(inv).verifiedPaid, 0);
  const sumRemaining = Math.max(0, sumTotal - sumVerified);

  return `
    <div class="page-header">
      <div>
        <h1>Laporan Transaksi &amp; Operasional</h1>
        <p class="page-desc">Rekap tagihan dan pembayaran terverifikasi dalam satuan Rupiah. Unduhan CSV mengikuti filter aktif di bawah.</p>
      </div>
      <div class="page-actions">
        <button type="button" class="btn btn-primary" id="export-csv-btn">Unduh Laporan CSV (${invoices.length})</button>
      </div>
    </div>

    ${renderPeriodBar(period)}

    <div class="tabs-bar" role="group" aria-label="Filter status pelunasan laporan">
      ${[
        { key: 'all', label: 'Semua Status' },
        { key: 'Unpaid', label: 'Unpaid' },
        { key: 'Partially Paid', label: 'Partially Paid' },
        { key: 'Paid', label: 'Paid' }
      ]
        .map(
          (st) => `<button type="button" class="tab-btn" aria-pressed="${statusFilter === st.key}" data-owner-report-status="${st.key}">${esc(st.label)}</button>`
        )
        .join('')}
    </div>

    <div class="table-wrap">
      <table class="data-table responsive-cards">
        <thead><tr><th>Invoice</th><th>Order</th><th>Acara</th><th>Total Tagihan</th><th>Terverifikasi</th><th>Sisa</th><th>Status</th></tr></thead>
        <tbody>
          ${
            invoices.length === 0
              ? '<tr><td colspan="7" style="text-align:center;color:var(--color-text-secondary);">Belum ada data invoice pada filter periode atau status ini.</td></tr>'
              : invoices
                  .map((inv) => {
                    const m = getInvoiceMetrics(inv);
                    return `<tr>
                      <td data-label="Invoice" class="mono">${esc(inv.number)}</td>
                      <td data-label="Order" class="mono">${esc(inv.orderNumber)}</td>
                      <td data-label="Acara">${esc(inv.eventName || inv.bookingId)}</td>
                      <td data-label="Total" class="mono">${rp(m.total)}</td>
                      <td data-label="Terverifikasi" class="mono">${rp(m.verifiedPaid)}</td>
                      <td data-label="Sisa" class="mono">${rp(m.remaining)}</td>
                      <td data-label="Status">${statusBadge(m.paymentStatus)}</td>
                    </tr>`;
                  })
                  .join('')
          }
        </tbody>
        ${
          invoices.length > 0
            ? `<tfoot>
                <tr class="table-foot-row">
                  <td colspan="3" data-label="Ringkasan">Total (${invoices.length} invoice)</td>
                  <td data-label="Total Tagihan" class="mono">${rp(sumTotal)}</td>
                  <td data-label="Terverifikasi" class="mono">${rp(sumVerified)}</td>
                  <td data-label="Sisa" class="mono">${rp(sumRemaining)}</td>
                  <td data-label="Status"></td>
                </tr>
              </tfoot>`
            : ''
        }
      </table>
    </div>
  `;
}

export function renderOwnerUsers() {
  const activeCount = state.users.filter((u) => u.active).length;
  const inactiveCount = state.users.length - activeCount;
  const adminCount = state.users.filter((u) => u.role === 'admin').length;
  const staffCount = state.users.filter((u) => u.role === 'staff').length;
  const ownerCount = state.users.filter((u) => u.role === 'owner').length;

  return `
    <div class="page-header">
      <div>
        <h1>Manajemen Pengguna &amp; Hak Akses (RBAC)</h1>
        <p class="page-desc">Daftar akun internal aktif. Hanya Owner yang dapat menambah akun tim, reset kata sandi, atau menonaktifkan akses staf dan admin.</p>
      </div>
      <div class="page-actions">
        <button type="button" class="btn btn-primary" id="open-owner-create-user-btn">+ Tambah Akun Tim</button>
      </div>
    </div>

    <div class="grid-metrics">
      <div class="card"><div class="spec-key">Total Akun Aktif</div><div class="mono" style="font-size:1.5rem;font-weight:800;margin-top:4px;color:var(--color-success);">${activeCount}</div><div class="form-hint">${inactiveCount} nonaktif</div></div>
      <div class="card"><div class="spec-key">Owner</div><div class="mono" style="font-size:1.5rem;font-weight:800;margin-top:4px;">${ownerCount}</div></div>
      <div class="card"><div class="spec-key">Admin</div><div class="mono" style="font-size:1.5rem;font-weight:800;margin-top:4px;">${adminCount}</div></div>
      <div class="card"><div class="spec-key">Staff Gudang / Kru</div><div class="mono" style="font-size:1.5rem;font-weight:800;margin-top:4px;">${staffCount}</div></div>
    </div>

    <div class="table-wrap">
      <table class="data-table responsive-cards">
        <thead><tr><th>Nama</th><th>Email</th><th>Role</th><th>Login Terakhir</th><th>Status</th><th>Aksi</th></tr></thead>
        <tbody>
          ${
            state.users.length === 0
              ? '<tr><td colspan="6" style="text-align:center;color:var(--color-text-secondary);">Belum ada data akun pengguna.</td></tr>'
              : state.users
                  .map(
                    (u) => `<tr>
                    <td data-label="Nama"><strong>${esc(u.name)}</strong><br><span style="font-size:0.78rem;color:var(--color-text-secondary);">${esc(u.unit || '')}</span></td>
                    <td data-label="Email" class="mono">${esc(u.email)}</td>
                    <td data-label="Role"><span class="badge badge-neutral mono">${esc(String(u.role || '').toUpperCase())}</span></td>
                    <td data-label="Login" class="mono" style="font-size:0.78rem;">${esc(u.lastLoginAt || '-')}</td>
                    <td data-label="Status">${u.active ? statusBadge('Aktif') : statusBadge('Nonaktif')}</td>
                    <td data-label="Aksi" style="display:flex;gap:6px;flex-wrap:wrap;">${
                      u.id === state.authUser?.id
                        ? '<span class="form-hint">Akun Owner Aktif</span>'
                        : `<button type="button" class="btn btn-secondary" data-owner-reset-pw="${esc(u.id)}" data-owner-reset-email="${esc(u.email)}">Reset Password</button>
                           <button type="button" class="btn btn-secondary" data-toggle-user="${esc(u.id)}" data-user-next-active="${u.active ? '0' : '1'}">${u.active ? 'Nonaktifkan' : 'Aktifkan'}</button>`
                    }</td>
                  </tr>`
                  )
                  .join('')
          }
        </tbody>
      </table>
    </div>
  `;
}
