import assert from 'node:assert/strict';

const BASE_URL = (process.env.DHANIS_VERCEL_URL || 'https://dhanisproduction.vercel.app').replace(/\/+$/, '');

function dateOffset(days) {
  const dt = new Date();
  dt.setUTCHours(0, 0, 0, 0);
  dt.setUTCDate(dt.getUTCDate() + days);
  return dt.toISOString().slice(0, 10);
}

async function main() {
  console.log(`=== Dhanis Pro Vercel Production E2E Suite (${BASE_URL}) ===`);

  // 1. Public Homepage headers, CSP, canonical, asset version
  const homeRes = await fetch(`${BASE_URL}/`);
  assert.equal(homeRes.status, 200, `GET / harus 200, dapat ${homeRes.status}`);
  const csp = homeRes.headers.get('content-security-policy') || '';
  assert.ok(csp.includes("script-src 'self'"), `CSP harus memuat script-src 'self', dapat: ${csp}`);
  const scriptSrcMatch = csp.match(/script-src\s+([^;]+)/i);
  assert.ok(scriptSrcMatch && !scriptSrcMatch[1].includes("'unsafe-inline'"), 'script-src tidak boleh unsafe-inline');
  const homeHtml = await homeRes.text();
  assert.ok(homeHtml.includes('rel="canonical" href="https://dhanisproduction.vercel.app/"'), 'Canonical URL tidak sesuai');
  assert.ok(homeHtml.includes('?v='), 'Query cache-busting ?v= tidak ditemukan');
  assert.ok(!homeHtml.includes('dhanis-pro.vercel.app'), 'Masih ditemukan referensi domain lama dhanis-pro.vercel.app');
  console.log('[PASS] GET / (200, CSP ketat, canonical baru, cache-busting ?v=)');

  // 2. Internal portal /admin/
  const adminRes = await fetch(`${BASE_URL}/admin/`);
  assert.equal(adminRes.status, 200, `GET /admin/ harus 200, dapat ${adminRes.status}`);
  const adminHtml = await adminRes.text();
  assert.ok(/noindex,\s*nofollow/i.test(adminHtml), '/admin/ wajib memuat meta robots noindex, nofollow');
  console.log('[PASS] GET /admin/ (200, noindex nofollow)');

  // 3. llms.txt & policy pages
  const llmsRes = await fetch(`${BASE_URL}/llms.txt`);
  assert.equal(llmsRes.status, 200, `GET /llms.txt harus 200, dapat ${llmsRes.status}`);
  const llmsText = await llmsRes.text();
  assert.ok(llmsText.includes('Dhanis Production') && llmsText.includes('https://dhanisproduction.vercel.app/'), 'llms.txt belum memakai identitas/domain resmi');

  for (const policyPath of ['/privacy.html', '/terms.html']) {
    const pr = await fetch(`${BASE_URL}${policyPath}`);
    assert.equal(pr.status, 200, `GET ${policyPath} harus 200, dapat ${pr.status}`);
  }
  console.log('[PASS] GET /llms.txt, /privacy.html, /terms.html (200)');

  // 4. Legacy PHP endpoint must not execute on Vercel (blocked 403 or 404)
  const phpRes = await fetch(`${BASE_URL}/api/index.php`);
  assert.ok(phpRes.status === 403 || phpRes.status === 404, `GET /api/index.php di Vercel harus 403/404, dapat ${phpRes.status}`);
  console.log(`[PASS] GET /api/index.php diblokir (${phpRes.status})`);

  // 5. Health check
  const healthRes = await fetch(`${BASE_URL}/api/v1/health`);
  assert.equal(healthRes.status, 200, `GET /api/v1/health harus 200, dapat ${healthRes.status}`);
  const health = await healthRes.json();
  assert.equal(health?.data?.runtime, 'vercel-node-postgres', `runtime tidak sesuai: ${health?.data?.runtime}`);
  assert.ok(Number(health?.data?.published_products || 0) >= 8, 'published_products harus >= 8');
  assert.equal(health?.data?.ai_model, undefined, 'ai_model tidak boleh diekspos di /health');
  console.log('[PASS] GET /api/v1/health (vercel-node-postgres, published_products >= 8, tanpa ai_model)');

  // 6. Public APIs
  const catRes = await fetch(`${BASE_URL}/api/v1/categories`);
  assert.equal(catRes.status, 200, `GET /api/v1/categories harus 200, dapat ${catRes.status}`);
  const prodRes = await fetch(`${BASE_URL}/api/v1/products`);
  assert.equal(prodRes.status, 200, `GET /api/v1/products harus 200, dapat ${prodRes.status}`);
  const prodJson = await prodRes.json();
  assert.ok(Array.isArray(prodJson?.data) && prodJson.data.length >= 8, 'Produk publik harus >= 8');
  assert.ok(
    prodJson.data.every((p) => p.published === true || p.publishStatus === 'Published'),
    'Semua produk publik harus berstatus Published'
  );
  assert.ok(
    !prodJson.data.some((p) => /contohh/i.test(`${p.sku} ${p.slug} ${p.name}`)),
    'Produk dummy contohh/CONTOHH tidak boleh tampil di katalog publik'
  );
  const soundCount = prodJson.data.filter((p) => p.category === 'sound-system').length;
  assert.equal(soundCount, 2, `Kategori sound-system harus berjumlah 2 paket, dapat ${soundCount}`);
  assert.ok(
    !prodJson.data.some((p) => /hupper/i.test(`${p.brand} ${p.name}`)),
    'Ejaan merek Hupper tidak boleh muncul lagi di katalog publik'
  );
  const pfRes = await fetch(`${BASE_URL}/api/v1/portfolio`);
  assert.equal(pfRes.status, 200, `GET /api/v1/portfolio harus 200, dapat ${pfRes.status}`);
  console.log(`[PASS] Public catalog APIs (categories, ${prodJson.data.length} products, portfolio)`);

  // 7. Inventory availability
  const availDate = dateOffset(14);
  const availRes = await fetch(`${BASE_URL}/api/v1/inventory/availability?equipment_id=SS-PS-10K&start_date=${encodeURIComponent(availDate)}&end_date=${encodeURIComponent(availDate)}`);
  assert.equal(availRes.status, 200, `GET /api/v1/inventory/availability harus 200, dapat ${availRes.status}`);
  const availJson = await availRes.json();
  assert.equal(typeof availJson?.data?.available_units, 'number', 'available_units harus berupa angka');
  console.log(`[PASS] GET /api/v1/inventory/availability (${availDate}: ${availJson.data.available_units} unit)`);

  // 8. Unauthenticated internal workspace guard
  const wsRes = await fetch(`${BASE_URL}/api/v1/internal/workspace`);
  assert.equal(wsRes.status, 401, `GET /api/v1/internal/workspace tanpa sesi harus 401, dapat ${wsRes.status}`);
  console.log('[PASS] GET /api/v1/internal/workspace tanpa auth -> 401');

  // 9. Dhanis AI chat official contact + zero Gemini leak
  const chatRes = await fetch(`${BASE_URL}/api/v1/ai/chat`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({ scope: 'customer', message: 'Berapa nomor WhatsApp resmi Dhanis Production?' })
  });
  assert.equal(chatRes.status, 200, `POST /api/v1/ai/chat harus 200, dapat ${chatRes.status}`);
  const chatJson = await chatRes.json();
  const chatData = chatJson?.data || {};
  assert.equal(chatData.statusLabel, 'Tersambung Ke Katalog Resmi', `statusLabel tidak sesuai: ${chatData.statusLabel}`);
  assert.ok(!/gemini/i.test(JSON.stringify(chatData)), 'Respons AI chat tidak boleh menyebut Gemini');
  assert.ok(/856-4276-0440|6285642760440/.test(String(chatData.reply || '')), `WA resmi tidak ditemukan di balasan AI: ${chatData.reply}`);
  console.log('[PASS] POST /api/v1/ai/chat (katalog resmi, WA akurat, tanpa label Gemini)');

  // 10. Dhanis AI stream SSE + zero Gemini leak
  const streamRes = await fetch(`${BASE_URL}/api/v1/ai/stream`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'text/event-stream' },
    body: JSON.stringify({ scope: 'customer', message: 'Rekomendasi paket wedding outdoor 300 tamu' })
  });
  assert.equal(streamRes.status, 200, `POST /api/v1/ai/stream harus 200, dapat ${streamRes.status}`);
  const streamCt = (streamRes.headers.get('content-type') || '').toLowerCase();
  assert.ok(streamCt.includes('text/event-stream'), `content-type stream harus text/event-stream, dapat ${streamCt}`);
  const streamBody = await streamRes.text();
  assert.ok(streamBody.includes('event: done'), 'SSE stream wajib mengirim event: done');
  assert.ok(!/gemini/i.test(streamBody), 'SSE stream tidak boleh menyebut Gemini');
  console.log('[PASS] POST /api/v1/ai/stream (SSE event: done, tanpa label Gemini)');

  // 11. Dhanis AI reset
  const resetRes = await fetch(`${BASE_URL}/api/v1/ai/reset`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({ scope: 'customer' })
  });
  assert.equal(resetRes.status, 200, `POST /api/v1/ai/reset harus 200, dapat ${resetRes.status}`);
  const resetJson = await resetRes.json();
  assert.equal(resetJson?.data?.reset, true, 'POST /api/v1/ai/reset harus mengembalikan data.reset === true');
  console.log('[PASS] POST /api/v1/ai/reset (200, reset: true)');

  // 12. Auth providers, OAuth redirect & profile auth guard
  const provRes = await fetch(`${BASE_URL}/api/v1/auth/providers`);
  assert.equal(provRes.status, 200, `GET /api/v1/auth/providers harus 200, dapat ${provRes.status}`);
  const provJson = await provRes.json();
  assert.equal(provJson?.data?.email, true, 'email provider harus true');
  assert.equal(typeof provJson?.data?.google, 'boolean', 'google provider harus boolean');
  assert.equal(typeof provJson?.data?.apple, 'boolean', 'apple provider harus boolean');

  const oauthStartRes = await fetch(`${BASE_URL}/api/v1/auth/oauth/google?mode=login`, { redirect: 'manual' });
  assert.equal(oauthStartRes.status, 302, `GET /api/v1/auth/oauth/google harus 302, dapat ${oauthStartRes.status}`);
  assert.ok(oauthStartRes.headers.get('location'), 'OAuth start harus mengembalikan header Location');

  const profGuardRes = await fetch(`${BASE_URL}/api/v1/auth/profile`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({ full_name: 'Unauth', whatsapp: '081234567890' })
  });
  assert.equal(profGuardRes.status, 401, `PATCH /api/v1/auth/profile tanpa sesi harus 401, dapat ${profGuardRes.status}`);
  console.log(`[PASS] Auth providers (google=${provJson.data.google}, apple=${provJson.data.apple}), OAuth 302 & profile 401 guard`);

  console.log('=== SEMUA PENGUJIAN VERCEL PRODUCTION E2E LULUS ===');
}

main().catch((err) => {
  console.error('[FAIL]', err.message);
  process.exit(1);
});
