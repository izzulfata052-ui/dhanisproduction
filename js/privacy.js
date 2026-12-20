const form = document.getElementById('data-request-form');

form?.addEventListener('submit', async (event) => {
  event.preventDefault();
  const name = document.getElementById('dr-name')?.value.trim() || '';
  const email = document.getElementById('dr-email')?.value.trim() || '';
  const type = document.getElementById('dr-type')?.value || 'access';
  const details = document.getElementById('dr-details')?.value.trim() || '';
  const error = document.getElementById('dr-error');
  if (!name || !email) {
    if (error) {
      error.hidden = false;
      error.textContent = 'Nama dan email wajib diisi.';
    }
    return;
  }

  const res = await fetch('./api/v1/privacy/data-request', {
    method: 'POST',
    credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({ full_name: name, email, request_type: type, details })
  });
  const data = await res.json().catch(() => null);
  if (!res.ok) {
    if (error) {
      error.hidden = false;
      error.textContent = data?.error?.message || 'Permintaan gagal dikirim.';
    }
    return;
  }
  form.reset();
  if (error) {
    error.hidden = false;
    error.textContent = 'Permintaan diterima. Tim kami akan meninjau identitas dan kebutuhan permintaan Anda.';
  }
});
