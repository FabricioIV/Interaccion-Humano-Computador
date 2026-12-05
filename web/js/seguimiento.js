'use strict';
(function () {
  const user = GR.requireAuth('pasajero');
  if (!user) return;

  const $ = (id) => document.getElementById(id);
  const params = new URLSearchParams(location.search);
  const tripId = params.get('id') || localStorage.getItem('gr-active-trip');
  if (!tripId) { location.replace('inicio.html'); return; }

  const PAYMENT_LABEL = { efectivo: 'Efectivo', tarjeta: 'Tarjeta ···· 4242', yape: 'Yape / Plin' };
  const SERVICE_LABEL = { estandar: 'Estándar', adaptado: 'GoRide Adaptado', xl: 'GoRide XL' };
  const money = (n) => 'S/ ' + Number(n || 0).toFixed(2);

  let trip = null;
  let etaSeconds = 4 * 60;
  let stars = 5;

  function fmtEta(s) {
    const m = Math.max(0, Math.floor(s / 60)), r = Math.max(0, s % 60);
    return String(m).padStart(2, '0') + ':' + String(r).padStart(2, '0');
  }
  const etaClock = $('eta-clock');
  const tick = setInterval(() => {
    etaSeconds = Math.max(0, etaSeconds - 1);
    etaClock.textContent = fmtEta(etaSeconds);
    if (etaSeconds === 0) clearInterval(tick);
  }, 1000);

  function renderStatic() {
    $('trip-id').textContent = '#' + trip.id.slice(-6).toUpperCase();
    $('t-dest').textContent = trip.destino.nombre;
    $('t-origin').textContent = trip.origen.nombre;
    $('t-distance').textContent = (trip.distanceKm || 0).toFixed(1) + ' km';
    $('t-fare').textContent = money(trip.fare);
    $('t-payment').textContent = PAYMENT_LABEL[trip.paymentMethod] || trip.paymentMethod;
    $('t-service').textContent = SERVICE_LABEL[trip.serviceType] || 'Estándar';
    if (trip.serviceType === 'adaptado') {
      $('adaptado-row').hidden = false;
      const a = trip.adaptado || {};
      $('t-adaptado').textContent = `${a.dispositivo || 'Silla de ruedas'} · ${a.largoCm || '—'}×${a.anchoCm || '—'} cm${a.rampa ? ' · rampa' : ''}${a.asistencia ? ' · abordaje' : ''}`;
    }
    etaSeconds = Math.max(15, (trip.driver && trip.driver.etaMin ? trip.driver.etaMin : 4) * 60 - (trip.ageSec || 0));
    etaClock.textContent = fmtEta(etaSeconds);
    GRMap.render($('track-map'), {
      originId: trip.origen.id, destinationId: trip.destino.id,
      animateCar: true, carDuration: 18, zoomable: true,
      ariaLabel: `Ruta en curso de ${trip.origen.nombre} a ${trip.destino.nombre}`,
    });
  }

  async function refreshStatus() {
    try {
      const { trip: t } = await GRApi.getTrip(tripId);
      trip = t;
      if (t.status === 'completado') {
        $('trip-status-badge').textContent = 'Viaje completado';
        etaClock.textContent = '00:00';
        clearInterval(tick);
      } else if (t.status === 'aceptada' || t.status === 'conductor_en_camino') {
        $('trip-status-badge').textContent = 'Conductor en camino';
      }
    } catch { /* sin cambios */ }
  }

  function progressLoop() {
    const bar = document.querySelector('#trip-progress span');
    const total = (trip && trip.durationMin ? trip.durationMin : 25) * 60;
    const age = trip ? (trip.ageSec || 0) : 0;
    const pct = Math.min(96, 8 + (age / total) * 100);
    bar.style.width = pct + '%';
    $('trip-progress').setAttribute('aria-valuenow', String(Math.round(pct)));
  }
  const progressTimer = setInterval(() => { if (trip) progressLoop(); }, 1000);

  /* --- Compartir --- */
  $('share-trip').addEventListener('click', async () => {
    const url = location.origin + '/seguimiento.html?id=' + encodeURIComponent(tripId);
    const text = `Sigue mi viaje en GoRide en tiempo real: ${url}`;
    try {
      if (navigator.share) { await navigator.share({ title: 'Mi viaje GoRide', text, url }); return; }
      await navigator.clipboard.writeText(text);
      GR.showToast('Enlace copiado al portapapeles.');
    } catch {
      GR.showToast('No se pudo compartir. Enlace: ' + url, 'warn');
    }
  });

  /* --- Contactar --- */
  $('contact-driver').addEventListener('click', () => GR.openModal('contact-modal'));
  document.querySelectorAll('.quick-msg').forEach(btn => {
    btn.addEventListener('click', () => {
      GR.closeModal();
      GR.showToast(`Mensaje enviado a José: «${btn.dataset.msg}»`);
    });
  });
  $('call-driver').addEventListener('click', () => { GR.closeModal(); GR.showToast('Llamando a José López… (+51 999 888 777)'); });

  /* --- Emergencia --- */
  $('emergency-btn').addEventListener('click', () => GR.openModal('emergency-modal'));
  $('share-emergency').addEventListener('click', async () => {
    const link = 'https://www.google.com/maps?q=-11.9639,-77.0703';
    try { await navigator.clipboard.writeText(link); GR.showToast('Ubicación copiada. Compártela con tu contacto.'); }
    catch { GR.showToast('Tu ubicación: ' + link, 'warn'); }
    GR.closeModal();
  });

  /* --- Calificar (estrellas) --- */
  const starsBox = $('stars-input');
  for (let i = 1; i <= 5; i++) {
    const b = document.createElement('button');
    b.type = 'button'; b.textContent = '★';
    b.setAttribute('role', 'radio');
    b.setAttribute('aria-label', i + ' de 5 estrellas');
    b.dataset.value = String(i);
    b.classList.add(i <= stars ? 'f' : '');
    b.addEventListener('click', () => {
      stars = i;
      starsBox.querySelectorAll('button').forEach(x => x.classList.toggle('f', Number(x.dataset.value) <= stars));
    });
    starsBox.appendChild(b);
  }

  const finishBtn = $('finish-trip');
  finishBtn.addEventListener('click', async () => {
    finishBtn.disabled = true; finishBtn.textContent = 'Finalizando…';
    try {
      const { trip: done } = await GRApi.completeTrip(tripId);
      trip = done;
      clearInterval(progressTimer);
      GR.openModal('rate-modal');
      finishBtn.textContent = 'Viaje completado';
    } catch (err) {
      GR.showToast(err.message, 'warn');
      finishBtn.disabled = false; finishBtn.textContent = 'Finalizar viaje';
    }
  });

  const goHistorial = () => { localStorage.removeItem('gr-active-trip'); location.href = 'historial.html'; };
  $('skip-rate').addEventListener('click', goHistorial);
  $('submit-rate').addEventListener('click', async () => {
    try {
      await GRApi.rateTrip(tripId, stars, $('rate-comment').value.trim(), $('rate-incident').checked);
      GR.showToast('¡Gracias por tu calificación! · Recibo en tu correo.');
    } catch (err) {
      GR.showToast(err.message, 'warn');
    }
    goHistorial();
  });

  (async function init() {
    try {
      const { trip: t } = await GRApi.getTrip(tripId);
      trip = t;
      if (t.status === 'cancelado') { GR.showToast('Este viaje fue cancelado.', 'warn'); location.replace('inicio.html'); return; }
      renderStatic();
      refreshStatus();
      setInterval(refreshStatus, 2000);
    } catch (err) {
      GR.showToast(err.message, 'warn');
      setTimeout(() => location.replace('inicio.html'), 1200);
    }
  })();
})();
