import { esc, statusBadge, todayISO, addDaysISO } from '../../js/core/utils.js';
import { state } from '../../js/core/state.js';
import { renderWorkspaceNotice } from '../../js/core/ui.js';

function matchesStaffScheduleFilter(startDate, endDate, filter) {
  if (!filter || filter === 'all') return true;
  const start = String(startDate || '').slice(0, 10);
  const end = String(endDate || startDate || '').slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(start)) return true;
  const safeEnd = /^\d{4}-\d{2}-\d{2}$/.test(end) && end >= start ? end : start;
  const today = todayISO();
  if (filter === 'today') {
    return start <= today && safeEnd >= today;
  }
  if (filter === 'week') {
    const weekEnd = addDaysISO(today, 7);
    return start <= weekEnd && safeEnd >= today;
  }
  return true;
}

function renderStaffFilterBar(items) {
  const active = state.staffScheduleFilter || 'all';
  const countAll = items.length;
  const countToday = items.filter((it) => matchesStaffScheduleFilter(it.startDate, it.endDate, 'today')).length;
  const countWeek = items.filter((it) => matchesStaffScheduleFilter(it.startDate, it.endDate, 'week')).length;
  const options = [
    { key: 'all', label: `Semua (${countAll})` },
    { key: 'today', label: `Hari Ini (${countToday})` },
    { key: 'week', label: `7 Hari Ke Depan (${countWeek})` }
  ];
  return `
    <div class="tabs-bar" role="group" aria-label="Filter rentang jadwal tugas">
      ${options
        .map(
          (opt) => `<button type="button" class="tab-btn" aria-pressed="${active === opt.key}" data-staff-sched-filter="${opt.key}">${esc(opt.label)}</button>`
        )
        .join('')}
    </div>`;
}

function renderOrderScheduleMeta(orderNumber) {
  const scheds = (state.eventSchedules || []).filter((s) => s.orderNumber === orderNumber);
  if (scheds.length === 0) return '<p style="font-size:0.82rem;color:var(--color-text-secondary);margin:8px 0 0;">PIC &amp; armada belum ditentukan Admin.</p>';
  const lead = scheds.find((s) => s.leadStaffName)?.leadStaffName || '-';
  const fleet = scheds.find((s) => s.fleetVehicle)?.fleetVehicle || '-';
  const chips = scheds.map((s) => `<span class="badge badge-neutral mono">${esc(s.scheduleType)}: ${esc(String(s.scheduledAt || '').slice(0, 16))}</span>`).join(' ');
  return `<div style="font-size:0.84rem;margin:8px 0 0;"><strong>PIC Kru:</strong> ${esc(lead)} · <strong>Armada:</strong> ${esc(fleet)}<div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:6px;">${chips}</div></div>`;
}

// Staff views omit all pricing and financial fields to enforce strict operational RBAC.
export function renderStaffDashboard() {
  const activeFilter = state.staffScheduleFilter || 'all';
  const allOpsOrders = state.rentalOrders.filter((ro) => ['Confirmed', 'In Progress'].includes(ro.status));
  const opsOrders = allOpsOrders.filter((ro) => matchesStaffScheduleFilter(ro.startDate, ro.endDate, activeFilter));
  const countConfirmed = state.rentalOrders.filter((ro) => ro.status === 'Confirmed').length;
  const countInProgress = state.rentalOrders.filter((ro) => ro.status === 'In Progress').length;
  const countCompleted = state.rentalOrders.filter((ro) => ro.status === 'Completed').length;

  return `
    ${renderWorkspaceNotice()}
    <div class="page-header">
      <div>
        <h1>Dashboard Operasional Staf</h1>
        <p class="page-desc">Daftar tugas lapangan dan gudang untuk jadwal persiapan, pengiriman, serta pengembalian unit.</p>
      </div>
    </div>

    <div class="staff-kpi-strip" role="region" aria-label="Ringkasan tugas lapangan">
      <div class="card"><div class="spec-key">Siap Dimuat</div><div class="mono" style="font-size:1.6rem;font-weight:800;margin-top:4px;">${countConfirmed}</div></div>
      <div class="card"><div class="spec-key">Sedang Berjalan</div><div class="mono" style="font-size:1.6rem;font-weight:800;margin-top:4px;color:var(--color-warning);">${countInProgress}</div></div>
      <div class="card"><div class="spec-key">Selesai Kembali</div><div class="mono" style="font-size:1.6rem;font-weight:800;margin-top:4px;color:var(--color-success);">${countCompleted}</div></div>
    </div>

    ${renderStaffFilterBar(allOpsOrders)}

    <div style="display:grid;gap:14px;">
      ${
        opsOrders.length === 0
          ? `<div class="state-box">
              <p>${activeFilter === 'all' ? 'Tidak ada tugas operasional aktif saat ini.' : 'Tidak ada tugas operasional pada rentang jadwal yang dipilih.'}</p>
              ${activeFilter !== 'all' ? '<button type="button" class="btn btn-secondary" data-staff-sched-filter="all">Tampilkan Semua</button>' : ''}
            </div>`
          : opsOrders
              .map((ro) => {
                const isRunning = ro.status === 'In Progress';
                return `
            <article class="card">
              <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:8px;margin-bottom:8px;">
                <div>
                  <span class="mono" style="font-weight:700;">${esc(ro.orderNumber)}</span>
                  <h2 style="margin:4px 0;">${esc(ro.eventName || ro.eventType)}</h2>
                  <p style="font-size:0.9rem;color:var(--color-text-secondary);margin:0;">${esc(ro.startDate)}${ro.endDate && ro.endDate !== ro.startDate ? ` s/d ${esc(ro.endDate)}` : ''} | ${esc(ro.eventTime || '-')}<br>${esc(ro.venue)}</p>
                  ${renderOrderScheduleMeta(ro.orderNumber)}
                </div>
                ${statusBadge(ro.status)}
              </div>
              <div style="display:grid;gap:8px;margin-top:14px;">
                ${
                  isRunning
                    ? `<button type="button" class="btn btn-primary btn-lg" style="width:100%;" data-nav="staff-return">Catat Pengembalian &amp; Cek Kondisi</button>
                       <button type="button" class="btn btn-secondary btn-lg" style="width:100%;" data-nav="staff-prep">Lihat Checklist Persiapan</button>`
                    : `<button type="button" class="btn btn-primary btn-lg" style="width:100%;" data-nav="staff-prep">Buka Checklist Persiapan &amp; Pengiriman</button>
                       <button type="button" class="btn btn-secondary btn-lg" style="width:100%;" data-nav="staff-return">Catat Pengembalian &amp; Cek Kondisi</button>`
                }
                <button type="button" class="btn btn-secondary btn-lg" style="width:100%;" data-packing-list="${esc(ro.orderNumber)}">Cetak Surat Jalan / Packing List</button>
              </div>
            </article>`;
              })
              .join('')
      }
    </div>
  `;
}

export function renderStaffSchedule() {
  const activeFilter = state.staffScheduleFilter || 'all';
  const allSched = [...state.bookings]
    .filter((b) => ['Confirmed', 'In Progress', 'Completed'].includes(b.status))
    .sort((a, b) => String(a.startDate).localeCompare(String(b.startDate)));
  const sched = allSched.filter((b) => matchesStaffScheduleFilter(b.startDate, b.endDate, activeFilter));
  return `
    <div class="page-header">
      <div>
        <h1>Jadwal Event Operasional</h1>
        <p class="page-desc">Urutan jadwal instalasi dan penggunaan perlengkapan di lokasi acara.</p>
      </div>
    </div>
    ${renderStaffFilterBar(allSched)}
    <div style="display:grid;gap:12px;">
      ${
        sched.length === 0
          ? `<div class="state-box">
              <p>${activeFilter === 'all' ? 'Belum ada jadwal event terkonfirmasi.' : 'Tidak ada jadwal event pada rentang waktu yang dipilih.'}</p>
              ${activeFilter !== 'all' ? '<button type="button" class="btn btn-secondary" data-staff-sched-filter="all">Tampilkan Semua</button>' : ''}
            </div>`
          : sched
              .map((b) => {
                const ro = state.rentalOrders.find((r) => r.bookingId === b.id);
                return `
            <article class="card">
              <div style="display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap;">
                <strong class="mono">${esc(b.startDate)}${b.endDate && b.endDate !== b.startDate ? ` s/d ${esc(b.endDate)}` : ''} | ${esc(b.eventTime || '-')}</strong>
                ${statusBadge(b.status)}
              </div>
              <h2 style="margin:6px 0 4px;font-size:1.1rem;">${esc(b.eventName || b.eventType)}</h2>
              <p style="margin:0;color:var(--color-text-secondary);">${esc(b.venue)} (${esc(b.venueType)}, ${esc(b.guests)} peserta)</p>
              ${ro ? renderOrderScheduleMeta(ro.orderNumber) : ''}
              ${ro ? `<div style="margin-top:10px;"><button type="button" class="btn btn-secondary" data-packing-list="${esc(ro.orderNumber)}">Cetak Surat Jalan / Packing List</button></div>` : ''}
            </article>`;
              })
              .join('')
      }
    </div>
  `;
}

export function renderStaffPrep() {
  const orders = state.rentalOrders.filter((ro) => ['Confirmed', 'In Progress'].includes(ro.status));
  return `
    <div class="page-header">
      <div>
        <h1>Persiapan Alat &amp; Konfirmasi Barang Keluar</h1>
        <p class="page-desc">Centang setiap item setelah pemeriksaan fungsi di workshop Bantul sebelum armada diberangkatkan.</p>
      </div>
    </div>
    <div style="display:grid;gap:16px;">
      ${
        orders.length === 0
          ? `<div class="state-box"><p>Belum ada pesanan berstatus Confirmed yang menunggu persiapan.</p></div>`
          : orders
              .map((ro) => {
                const items = ro.items || [];
                const checkedCount = items.filter((it) => ro.prepChecked?.[it.equipmentId]).length;
                const pct = items.length > 0 ? Math.round((checkedCount / items.length) * 100) : 0;
                const allChecked = items.length > 0 && checkedCount === items.length;
                return `
                <article class="card">
                  <div style="display:flex;justify-content:space-between;flex-wrap:wrap;gap:8px;margin-bottom:12px;">
                    <div>
                      <span class="mono" style="font-weight:700;">${esc(ro.orderNumber)}</span> | ${esc(ro.startDate)}
                      <h2 style="margin:4px 0;">${esc(ro.eventName || ro.eventType)}</h2>
                    </div>
                    ${statusBadge(ro.status)}
                  </div>
                  <div class="prep-progress-wrap">
                    <div class="prep-progress-head">
                      <strong>Progres Pengecekan</strong>
                      <span class="mono">${checkedCount} / ${items.length} item siap (${pct}%)</span>
                    </div>
                    <div class="prep-progress-bar" aria-hidden="true">
                      <div class="prep-progress-fill" style="width:${pct}%;"></div>
                    </div>
                  </div>
                  <div style="display:grid;gap:8px;margin-bottom:16px;">
                    ${items
                      .map((it) => {
                        const checked = Boolean(ro.prepChecked?.[it.equipmentId]);
                        return `
                        <label class="prep-item-row${checked ? ' is-checked' : ''}">
                          <span class="prep-item-label-main">
                            <input type="checkbox" data-prep-ro="${esc(ro.orderNumber)}" data-prep-eq="${esc(it.equipmentId)}" ${checked ? 'checked' : ''} ${ro.dispatchedAt ? 'disabled' : ''} style="width:22px;height:22px;flex-shrink:0;">
                            <span><strong class="mono">${esc(it.sku)}</strong> | ${esc(it.name)} <strong>(x${it.qty})</strong></span>
                          </span>
                          <span class="badge ${checked ? 'badge-success' : 'badge-neutral'}">${checked ? 'Siap' : 'Belum'}</span>
                        </label>`;
                      })
                      .join('')}
                  </div>
                  ${
                    ro.dispatchedAt
                      ? `<div class="alert alert-success" style="margin-bottom:0;">Barang telah keluar gudang pada <strong class="mono">${esc(ro.dispatchedAt)}</strong>.</div>`
                      : `<button type="button" class="btn btn-primary btn-lg" style="width:100%;" data-dispatch-ro="${esc(ro.orderNumber)}" ${!allChecked ? 'disabled' : ''}>${allChecked ? 'Konfirmasi Barang Keluar (Dispatch)' : 'Centang Semua Item Terlebih Dahulu'}</button>`
                  }
                  <button type="button" class="btn btn-secondary" style="width:100%;margin-top:8px;" data-packing-list="${esc(ro.orderNumber)}">Cetak Surat Jalan / Packing List</button>
                </article>`;
              })
              .join('')
      }
    </div>
  `;
}

export function renderStaffReturn() {
  const orders = state.rentalOrders.filter((ro) => Boolean(ro.dispatchedAt) || ro.status === 'In Progress' || ro.status === 'Completed');
  return `
    <div class="page-header">
      <div>
        <h1>Pengembalian &amp; Pemeriksaan Kondisi Alat</h1>
        <p class="page-desc">Periksa kondisi tiap item saat kembali ke gudang. Unit berstatus Perlu Servis atau Rusak otomatis masuk catatan perawatan.</p>
      </div>
    </div>
    ${
      orders.length === 0
        ? `<div class="state-box"><p>Belum ada pesanan berstatus Barang Keluar yang siap dicek pengembaliannya.</p></div>`
        : `<div style="display:grid;gap:16px;">
            ${orders
              .map(
                (ro) => `
              <form class="card staff-return-form" data-return-ro="${esc(ro.orderNumber)}">
                <div style="display:flex;justify-content:space-between;flex-wrap:wrap;gap:8px;margin-bottom:12px;">
                  <div>
                    <span class="mono" style="font-weight:700;">${esc(ro.orderNumber)}</span>
                    <h2 style="margin:4px 0;">${esc(ro.eventName || ro.eventType)}</h2>
                  </div>
                  ${statusBadge(ro.status)}
                </div>
                ${(ro.items || [])
                  .map((it) => {
                    const cond = it.returnCondition || ro.conditionChecks?.[it.equipmentId] || 'Layak Pakai';
                    const flagged = cond !== 'Layak Pakai';
                    return `
                    <div class="form-group return-item-card${flagged ? ' is-flagged' : ''}" data-return-card>
                      <label for="cond-${esc(ro.orderNumber)}-${esc(it.equipmentId)}" class="form-label"><span class="mono">${esc(it.sku)}</span> | ${esc(it.name)} (x${it.qty})</label>
                      <select id="cond-${esc(ro.orderNumber)}-${esc(it.equipmentId)}" name="cond_${esc(it.equipmentId)}" class="form-control staff-cond-select" ${ro.returnedAt ? 'disabled' : ''}>
                        <option value="Layak Pakai" ${cond === 'Layak Pakai' ? 'selected' : ''}>Layak Pakai (Normal)</option>
                        <option value="Perlu Servis" ${cond === 'Perlu Servis' ? 'selected' : ''}>Perlu Servis (Catat Maintenance)</option>
                        <option value="Rusak" ${cond === 'Rusak' ? 'selected' : ''}>Rusak (Kunci dari Ketersediaan)</option>
                      </select>
                      <span class="form-hint staff-cond-note" ${flagged ? '' : 'hidden'}>Perhatian: Unit ini otomatis masuk catatan perawatan dan dikunci dari stok siap sewa (BR-021).</span>
                      <label for="note-${esc(ro.orderNumber)}-${esc(it.equipmentId)}" class="form-label" style="margin-top:8px;">Catatan Kondisi Unit (Opsional)</label>
                      <input id="note-${esc(ro.orderNumber)}-${esc(it.equipmentId)}" name="note_${esc(it.equipmentId)}" type="text" maxlength="400" class="form-control" value="${esc(it.returnNote || '')}" placeholder="Contoh: Kabel XLR kurang 1 atau casing tergores ringan" ${ro.returnedAt ? 'disabled' : ''}>
                    </div>`;
                  })
                  .join('')}
                ${
                  ro.returnedAt
                    ? `<div class="alert alert-success" style="margin-bottom:0;">Pengembalian &amp; cek kondisi tercatat pada <strong class="mono">${esc(ro.returnedAt)}</strong>.</div>`
                    : `<button type="submit" class="btn btn-primary btn-lg" style="width:100%;">Simpan Pemeriksaan &amp; Catat Barang Kembali</button>`
                }
              </form>`
              )
              .join('')}
          </div>`
    }
  `;
}
