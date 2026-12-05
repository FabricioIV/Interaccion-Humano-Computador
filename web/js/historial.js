'use strict';
(function () {
  const user = GR.requireAuth();
  if (!user) return;

  const $ = (id) => document.getElementById(id);
  const listEl = $('trips-list');
  const emptyEl = $('trips-empty');
  const PAYMENT_LABEL = { efectivo: 'Efectivo', tarjeta: 'Tarjeta', yape: 'Yape / Plin' };
  const SERVICE_LABEL = { estandar: 'Estándar', adaptado: 'GoRide Adaptado', xl: 'GoRide XL' };
  const money = (n) => 'S/ ' + Number(n || 0).toFixed(2);
  const fmtDate = (iso) => new Date(iso).toLocaleDateString('es-PE', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });

  let trips = [];
  let filter = 'all';
  let rateTarget = null;
  let stars = 5;

  const statusBadge = (t) => t.status === 'completado'
    ? '<span class="badge badge-ok">Completado</span>'
    : t.status === 'cancelado' ? '<span class="badge badge-danger">Cancelado</span>' : '<span class="badge badge-info">En curso</span>';

  function render() {
    const shown = trips.filter(t =>
      filter === 'all' ? true : filter === 'adaptado' ? t.serviceType === 'adaptado' : t.status === filter);
    emptyEl.hidden = shown.length !== 0;
    listEl.innerHTML = shown.map(t => `
      <article class="trip-item" aria-label="Viaje ${t.id}">
        <div class="row" style="gap:.5rem;flex-wrap:wrap">
          <span class="small muted">${fmtDate(t.createdAt)}</span>
          ${statusBadge(t)}
          <span class="badge badge-teal">${SERVICE_LABEL[t.serviceType] || 'Estándar'}</span>
          ${t.rating ? `<span class="rating small">★ ${t.rating}</span>` : ''}
        </div>
        <div class="trip-route">
          <span aria-hidden="true" style="color:var(--teal)">●</span> ${t.origen ? t.origen.nombre : '—'}
          <svg width="18" height="12" viewBox="0 0 18 12" fill="none" aria-hidden="true"><path d="M1 6h15M12 1.5L16.5 6 12 10.5" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>
          <span aria-hidden="true" style="color:#05302F">■</span> ${t.destino ? t.destino.nombre : '—'}
        </div>
        <div class="trip-meta">
          <span>${(t.distanceKm || 0).toFixed(1)} km</span>
          <span>${t.durationMin || '—'} min</span>
          <span>${t.driver ? t.driver.nombre + ' · ' + t.driver.placa : ''}</span>
          <span>${PAYMENT_LABEL[t.paymentMethod] || ''}</span>
        </div>
        <div class="row" style="flex-wrap:wrap;gap:.4rem">
          <b style="font-size:1.15rem">${t.status === 'cancelado' ? 'S/ 0.00' : money(t.fare)}</b>
          <span class="trip-actions">
            <button class="btn btn-ghost btn-sm" type="button" data-receipt="${t.id}">Ver recibo</button>
            <button class="btn btn-ghost btn-sm" type="button" data-repeat="${t.id}">Repetir viaje</button>
            ${t.status === 'completado' && !t.rating ? `<button class="btn btn-sm" type="button" data-rate="${t.id}">Calificar</button>` : ''}
          </span>
        </div>
      </article>`).join('');

    // Resumen
    const done = trips.filter(t => t.status === 'completado');
    $('sum-total').textContent = String(trips.length);
    $('sum-spent').textContent = money(done.reduce((a, t) => a + (t.fare || 0), 0));
    $('sum-km').textContent = done.reduce((a, t) => a + (t.distanceKm || 0), 0).toFixed(0) + ' km';

    const last6 = [...done].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt)).slice(0, 6).reverse();
    if (last6.length) {
      GRCharts.barChart($('spend-chart'), {
        labels: last6.map((_, i) => 'V' + (i + 1)),
        values: last6.map(t => t.fare || 0),
        unit: '', decimals: 2,
        ariaLabel: 'Gasto en soles de los últimos ' + last6.length + ' viajes completados',
      });
    } else {
      $('spend-chart').innerHTML = '<p class="muted small">Sin viajes completados todavía.</p>';
    }
  }

  async function load() {
    try {
      const { trips: data } = await GRApi.myTrips();
      trips = data;
      render();
    } catch (err) {
      listEl.innerHTML = `<p class="form-error-banner show" role="alert">${err.message}</p>`;
    }
  }

  document.querySelectorAll('[data-filter]').forEach(btn => {
    btn.addEventListener('click', () => {
      filter = btn.dataset.filter;
      document.querySelectorAll('[data-filter]').forEach(b => b.setAttribute('aria-pressed', String(b === btn)));
      render();
    });
  });

  // Delegación de acciones
  listEl.addEventListener('click', (e) => {
    const receiptBtn = e.target.closest('[data-receipt]');
    const repeatBtn = e.target.closest('[data-repeat]');
    const rateBtn = e.target.closest('[data-rate]');
    if (receiptBtn) openReceipt(trips.find(t => t.id === receiptBtn.dataset.receipt));
    if (repeatBtn) {
      const t = trips.find(x => x.id === repeatBtn.dataset.repeat);
      if (t) {
        localStorage.setItem('gr-pending-trip', JSON.stringify({ origenId: t.origenId, destinoId: t.destinoId, serviceType: t.serviceType, surge: 1 }));
        location.href = 'viaje-configurar.html';
      }
    }
    if (rateBtn) openRate(rateBtn.dataset.rate);
  });

  /* --- Recibo --- */
  let lastReceipt = null;
  function openReceipt(t) {
    if (!t) return;
    lastReceipt = t;
    $('rc-id').textContent = '#' + t.id.slice(-6).toUpperCase();
    $('rc-date').textContent = fmtDate(t.createdAt);
    $('rc-origin').textContent = t.origen ? t.origen.nombre : '—';
    $('rc-dest').textContent = t.destino ? t.destino.nombre : '—';
    $('rc-driver').textContent = t.driver ? `${t.driver.nombre} · ${t.driver.placa} · ★ ${t.driver.rating}` : '—';
    $('rc-distance').textContent = (t.distanceKm || 0).toFixed(1) + ' km · ' + (t.durationMin || '—') + ' min';
    $('rc-payment').textContent = PAYMENT_LABEL[t.paymentMethod] || '—';
    $('rc-total').textContent = t.status === 'cancelado' ? 'S/ 0.00' : money(t.fare);
    GR.openModal('receipt-modal');
  }
  $('download-receipt').addEventListener('click', () => {
    if (!lastReceipt) return;
    const t = lastReceipt;
    const txt = [
      'GORIDE · RECIBO DE VIAJE',
      '========================',
      `ID: ${t.id}`,
      `Fecha: ${fmtDate(t.createdAt)}`,
      `Ruta: ${t.origen ? t.origen.nombre : ''} → ${t.destino ? t.destino.nombre : ''}`,
      `Conductor: ${t.driver ? t.driver.nombre + ' · ' + t.driver.placa : '—'}`,
      `Distancia: ${(t.distanceKm || 0).toFixed(1)} km`,
      `Servicio: ${SERVICE_LABEL[t.serviceType] || 'Estándar'}`,
      `Método de pago: ${PAYMENT_LABEL[t.paymentMethod] || '—'}`,
      `Estado: ${t.status}`,
      `TOTAL: ${t.status === 'cancelado' ? 'S/ 0.00' : money(t.fare)}`,
      '',
      'Grupo 5 · Interacción Humano Computador · UPN 2026',
    ].join('\n');
    const blob = new Blob([txt], { type: 'text/plain;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'goride-recibo-' + t.id.slice(-6) + '.txt';
    a.click();
    URL.revokeObjectURL(a.href);
    GR.showToast('Recibo descargado.');
  });

  /* --- Calificar --- */
  const starsBox = $('stars-input-2');
  for (let i = 1; i <= 5; i++) {
    const b = document.createElement('button');
    b.type = 'button'; b.textContent = '★'; b.dataset.value = String(i);
    b.setAttribute('role', 'radio'); b.setAttribute('aria-label', i + ' de 5');
    b.classList.add(i <= 5 ? 'f' : '');
    b.addEventListener('click', () => {
      stars = i;
      starsBox.querySelectorAll('button').forEach(x => x.classList.toggle('f', Number(x.dataset.value) <= stars));
    });
    starsBox.appendChild(b);
  }
  function openRate(id) {
    rateTarget = id; stars = 5;
    starsBox.querySelectorAll('button').forEach(x => x.classList.add('f'));
    $('rate2-comment').value = '';
    GR.openModal('rate-modal-2');
  }
  $('submit-rate-2').addEventListener('click', async () => {
    if (!rateTarget) return;
    try {
      await GRApi.rateTrip(rateTarget, stars, $('rate2-comment').value.trim(), false);
      GR.showToast('¡Gracias por tu calificación!');
      GR.closeModal();
      load();
    } catch (err) {
      GR.showToast(err.message, 'warn');
    }
  });

  load();
})();
