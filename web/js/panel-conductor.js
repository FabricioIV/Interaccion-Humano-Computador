/**
 * GoRide · Panel del conductor — SOLICITUDES REALES EN TIEMPO REAL
 * El conductor ve cada viaje creado por un pasajero vía polling a la API.
 * Aceptar lo asigna a él; rechazar lo reasigna al siguiente conductor de la piscina (RN2).
 */
'use strict';
(function () {
  const user = GR.requireAuth('conductor');
  if (!user) return;

  const $ = (id) => document.getElementById(id);
  const money = (n) => 'S/ ' + Number(n || 0).toFixed(2);
  const SERVICE_LABEL = { estandar: 'Estándar', adaptado: 'GoRide Adaptado ♿', xl: 'GoRide XL' };
  const WAIT_WINDOW = 60; // segundos que el pasajero espera respuesta

  $('driver-name').textContent = user.nombres + ' ' + (user.apellidos || '');

  /* ============ Disponibilidad ============ */
  const toggle = $('availability-toggle');
  const avLabel = $('availability-label');
  const avNote = $('availability-note');
  let availabilityAvailable = true;
  function paintAvailability(on) {
    toggle.setAttribute('aria-checked', String(on));
    avLabel.textContent = on ? 'Disponible' : 'En pausa';
    avNote.textContent = on ? 'Recibirás solicitudes en tu zona.' : 'No recibirás solicitudes hasta reactivarte.';
    avLabel.style.color = on ? '#0B6B3A' : 'var(--muted)';
  }
  toggle.addEventListener('click', async () => {
    if (toggle.disabled) return;
    const next = toggle.getAttribute('aria-checked') !== 'true';
    paintAvailability(next);
    availabilityAvailable = next;
    try {
      const { available } = await GRApi.setAvailability(next);
      GR.showToast(available ? 'Estás en línea. ¡A rodar!' : 'En pausa. No recibirás solicitudes.');
    } catch (err) {
      paintAvailability(!next); availabilityAvailable = !next;
      GR.showToast(err.message, 'warn');
    }
  });

  /* ============ Verificación + resumen de hoy ============ */
  let weekChartDone = false;
  GRApi.driverSummary().then((data) => {
    $('k-today-trips').textContent = String(data.hoy.viajes);
    $('k-today-earn').textContent = money(data.hoy.ganancia);
    $('k-week-total').textContent = money(data.semana.ganancia);
    $('k-week-avg').textContent = money(data.semana.promedioDiario);

    const pendiente = data.verificacionEstado === 'pendiente';
    $('verification-pending').hidden = !pendiente;
    if (pendiente) {
      paintAvailability(false);
      avLabel.textContent = 'En revisión';
      avNote.textContent = 'Disponible al aprobar el administrador.';
      toggle.disabled = true;
      toggle.setAttribute('aria-disabled', 'true');
      availabilityAvailable = false;
    } else {
      toggle.disabled = false;
      availabilityAvailable = data.disponibilidad;
      paintAvailability(data.disponibilidad);
    }
    const v = data.verificacion || {};
    const row = (ok, label, note) => `<li><span class="${ok === 'aprobada' ? 'ck-ok' : 'ck-pend'}">${ok === 'aprobada' ? '✓' : '!'}</span> ${label} <span class="muted small">— ${note || (ok === 'aprobada' ? 'verificado' : 'pendiente')}</span></li>`;
    document.getElementById('verification-list').innerHTML =
      row(v.identidad, 'Identidad confirmada', v.identidad === 'aprobada' ? 'DNI verificado' : 'en revisión') +
      row(v.licencia, 'Licencia de conducir', v.licencia === 'aprobada' ? 'vigente' : 'en revisión') +
      row(v.soat, 'SOAT', v.soat === 'aprobada' ? 'vigente' : 'en revisión') +
      row(v.revisionTecnica, 'Revisión técnica', v.revisionTecnica === 'aprobada' ? 'vigente' : 'pendiente de validación');

    GRCharts.barChart($('week-chart'), {
      labels: data.semanal.map(d => d.dia),
      values: data.semanal.map(d => d.ganancia),
      decimals: 0, ariaLabel: 'Ganancia en soles por día, últimos 7 días',
    });
    weekChartDone = true;
  }).catch(() => GR.showToast('No se pudo cargar tu resumen.', 'warn'));

  /* ============ Solicitudes REALES (tiempo real por polling) ============ */
  const requestCard = $('incoming-card');
  const emptyCard = $('empty-requests');
  const acceptedCard = $('accepted-card');
  const driverMsg = $('driver-msg');
  const updatedEl = $('live-updated');
  const timerBar = $('request-timer');
  const countdown = $('request-countdown');
  const acceptBtn = $('btn-accept');
  const rejectBtn = $('btn-reject');

  let currentRequest = null;
  let acceptedTripId = null;
  let countdownTimer = null;

  const secondsSince = (iso) => Math.floor((Date.now() - new Date(iso).getTime()) / 1000);

  function renderRequest(req) {
    currentRequest = req;
    $('req-passenger').textContent = `${req.pasajero.nombres} ${req.pasajero.apellidos}`;
    $('req-dest').textContent = req.destino.nombre;
    $('req-dest-addr').textContent = req.destino.direccion;
    $('req-pickup').textContent = `${req.driver && req.driver.eta_min != null ? req.driver.eta_min : 4} min · ${req.origen.nombre.split('·')[0].trim()}`;
    $('req-trip').textContent = `${req.distanceKm || '—'} km · ${req.durationMin || '—'} min`;
    $('req-fare').textContent = money(req.fare);
    $('req-surge').textContent = `Demanda ×${Number(req.surge || 1).toFixed(1)}`;
    $('req-service').textContent = SERVICE_LABEL[req.serviceType] || 'Estándar';
    const cf = req.counterfare;
    driverMsg.textContent = cf ? `Oferta enviada: S/ ${Number(cf).toFixed(2)} — esperando respuesta del pasajero` : '';
    driverMsg.style.color = cf ? 'var(--teal)' : '';
    acceptedCard.hidden = true;
    requestCard.hidden = false;
    emptyCard.hidden = true;

    clearInterval(countdownTimer);
    const tickCountdown = () => {
      const age = secondsSince(req.created_at || req.createdAt);
      const left = Math.max(0, WAIT_WINDOW - age);
      timerBar.style.width = (left / WAIT_WINDOW * 100) + '%';
      countdown.textContent = left > 0 ? `${left} s para responder` : 'Tiempo agotado — el pasajero sigue esperando…';
    };
    tickCountdown();
    countdownTimer = setInterval(tickCountdown, 500);
  }

  async function pollRequests() {
    try {
      const { requests, disponibilidad, verificacionEstado } = await GRApi.driverRequests();
      availabilityAvailable = disponibilidad;
      updatedEl.textContent = 'justo ahora';
      if (verificacionEstado !== 'aprobada') {
        requestCard.hidden = true; emptyCard.hidden = false; currentRequest = null;
        return;
      }
      if (requests && requests.length) {
        $('req-count').textContent = String(requests.length);
        renderRequest(requests[0]); // el motor (RN2) asigna siempre al más cercano disponible
      } else {
        currentRequest = null;
        clearInterval(countdownTimer);
        requestCard.hidden = true; emptyCard.hidden = false;
      }
    } catch {
      updatedEl.textContent = 'sin conexión con el servidor';
    }
  }
  const pollTimer = setInterval(pollRequests, 2500);
  pollRequests();

  // Contador "actualizado hace X s"
  let idle = 0;
  setInterval(() => {
    idle += 1;
    if (idle % 2 === 0 && updatedEl.textContent !== 'sin conexión con el servidor') {
      updatedEl.textContent = idle >= 4 ? `hace ${idle} s` : 'justo ahora';
    }
  }, 1000);

  function clearRequestState() {
    currentRequest = null;
    clearInterval(countdownTimer);
  }

  acceptBtn.addEventListener('click', async () => {
    if (!currentRequest) return;
    if (!availabilityAvailable) { GR.showToast('Activa tu disponibilidad y verifica tu cuenta para aceptar.', 'warn'); return; }
    acceptBtn.disabled = true;
    try {
      const { trip, mensaje } = await GRApi.acceptDriverRequest(currentRequest.id);
      acceptedTripId = trip.id;
      acceptedCard.hidden = false;
      requestCard.hidden = true; emptyCard.hidden = true;
      $('accepted-passenger').textContent = `${trip.pasajero.nombres} ${trip.pasajero.apellidos} · ✓ verificado`;
      $('accepted-route').textContent = `Recojo: ${trip.origen.nombre} → ${trip.destino.nombre}`;
      clearRequestState();
      GR.showToast(mensaje || 'Viaje aceptado. Dirígete al recojo.');
    } catch (err) {
      driverMsg.textContent = err.message;
      driverMsg.style.color = 'var(--warn)';
      GR.showToast(err.message, 'warn');
      pollRequests();
    } finally {
      acceptBtn.disabled = false;
    }
  });

  rejectBtn.addEventListener('click', async () => {
    if (!currentRequest) return;
    rejectBtn.disabled = true;
    try {
      const { mensaje } = await GRApi.declineDriverRequest(currentRequest.id);
      GR.showToast(mensaje);
    } catch (err) {
      GR.showToast(err.message, 'warn');
    } finally {
      rejectBtn.disabled = false;
      clearRequestState();
      setTimeout(pollRequests, 350);
    }
  });

  $('btn-offer').addEventListener('click', () => {
    if (!currentRequest) { GR.showToast('No hay una solicitud activa para modificar.', 'warn'); return; }
    document.getElementById('offer-price').value = Number(currentRequest.fare || 0).toFixed(2);
    document.getElementById('offer-msg').value = '';
    GR.openModal('offer-modal');
  });
  $('send-offer').addEventListener('click', async () => {
    if (!currentRequest) { GR.showToast('La solicitud expiró o fue atendida.', 'warn'); GR.closeModal(); return; }
    const price = Number(document.getElementById('offer-price').value);
    const msg = document.getElementById('offer-msg').value.trim();
    if (!Number.isFinite(price) || price < 5 || price > 500) {
      GR.showToast('Monto inválido. Ingresa entre S/ 5 y S/ 500.', 'warn'); return;
    }
    const btn = $('send-offer'); btn.disabled = true; btn.textContent = 'Enviando…';
    try {
      await GRApi.counterOffer(currentRequest.id, price, msg);
      GR.closeModal();
      driverMsg.textContent = `Oferta S/ ${price.toFixed(2)} enviada — el pasajero decidirá.`;
      driverMsg.style.color = 'var(--teal)';
      GR.showToast('Oferta enviada.');
      pollRequests();
    } catch (err) {
      GR.showToast(err.message, 'warn');
    } finally {
      btn.disabled = false; btn.textContent = 'Enviar oferta al pasajero';
    }
  });

  $('accepted-contact').addEventListener('click', () => GR.showToast('Llamando al pasajero… (+51 987 654 321)'));

  $('accepted-complete').addEventListener('click', async () => {
    if (!acceptedTripId) { GR.showToast('No hay un viaje activo.', 'warn'); return; }
    const btn = $('accepted-complete');
    btn.disabled = true;
    try {
      await GRApi.completeTrip(acceptedTripId);
      GR.showToast('Viaje completado. Los importes se liquidarán en tu corte de mañana.');
      $('k-today-trips').textContent = String(Number($('k-today-trips').textContent || '0') + 1);
    } catch (err) {
      GR.showToast(err.message, 'warn');
    } finally {
      btn.disabled = false;
      acceptedTripId = null;
      acceptedCard.hidden = true;
      emptyCard.hidden = false;
      pollRequests();
    }
  });
})();
