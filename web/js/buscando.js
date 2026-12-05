'use strict';
(function () {
  const user = GR.requireAuth('pasajero');
  if (!user) return;

  const params = new URLSearchParams(location.search);
  const tripId = params.get('id') || localStorage.getItem('gr-active-trip');
  if (!tripId) { location.replace('inicio.html'); return; }

  const tipEl = document.getElementById('tip');
  const tips = [
    'Consejo: verifica la placa del vehículo antes de subir.',
    'Tu conductor ve tu destino antes de aceptar: nadie llega «a ciegas».',
    'Puedes compartir el viaje con un tercero para mayor seguridad.',
    '¿Usas silla de ruedas? En GoRide Adaptado asignamos vehículos con rampa.',
    'La tarifa mostrada antes de confirmar es final: sin sorpresas (RN5).',
  ];
  let tipIndex = 0;
  const tipTimer = setInterval(() => {
    tipIndex = (tipIndex + 1) % tips.length;
    tipEl.textContent = tips[tipIndex];
  }, 3000);

  /* --- Poll del viaje: esperar a que el conductor ACEPTE (tiempo real) --- */
  let done = false;
  const poll = async () => {
    try {
      const { trip } = await GRApi.getTrip(tripId);
      const offerBanner = document.getElementById('offer-banner');
      // Oferta del conductor (Cambiar oferta) — el pasajero decide
      if (trip.counterfare && trip.counterfare > 0 && trip.status === 'buscando') {
        document.getElementById('offer-amount').textContent = 'S/ ' + Number(trip.counterfare).toFixed(2);
        document.getElementById('offer-msg').textContent = trip.countermsg || '';
        if (offerBanner.hidden) {
          offerBanner.hidden = false;
          offerBanner.style.display = 'flex';
          GR.showToast('¡Tu conductor propuso una nueva oferta!');
        }
      } else if (offerBanner && !offerBanner.hidden) {
        offerBanner.hidden = true;
        offerBanner.style.display = 'none';
      }
      if (trip.status === 'aceptada' || trip.status === 'conductor_en_camino' || trip.status === 'completado') {
        done = true;
        clearInterval(pollTimer); clearInterval(tipTimer); clearTimeout(killTimer);
        GR.showToast(`¡${trip.driver ? trip.driver.nombre : 'Tu conductor'} aceptó el viaje! En camino al punto de recojo.`);
        setTimeout(() => { location.href = 'seguimiento.html?id=' + encodeURIComponent(tripId); }, 800);
      } else if (trip.status === 'cancelado') {
        done = true; clearInterval(pollTimer); clearInterval(tipTimer); clearTimeout(killTimer);
        location.replace('inicio.html');
      }
    } catch (err) {
      if (!done) { /* reintenta en el siguiente ciclo */ }
    }
  };
  const pollTimer = setInterval(poll, 1500);
  poll();

  // Aceptar / rechazar la oferta del conductor
  document.getElementById('accept-offer').addEventListener('click', async () => {
    const banner = document.getElementById('offer-banner');
    try {
      const { mensaje } = await GRApi.acceptOffer(tripId);
      banner.hidden = true; banner.style.display = 'none';
      GR.showToast(mensaje || 'Oferta aceptada.');
    } catch (err) { GR.showToast(err.message, 'warn'); }
  });
  document.getElementById('reject-offer').addEventListener('click', async () => {
    const banner = document.getElementById('offer-banner');
    try {
      const { mensaje } = await GRApi.rejectOffer(tripId);
      banner.hidden = true; banner.style.display = 'none';
      GR.showToast(mensaje || 'Oferta rechazada.');
    } catch (err) { GR.showToast(err.message, 'warn'); }
  });
  // 2 min sin que nadie acepte: cancelar y avisar
  const killTimer = setTimeout(async () => {
    if (done) return;
    done = true;
    clearInterval(pollTimer); clearInterval(tipTimer);
    try { await GRApi.cancelTrip(tripId, 'Sin conductores disponibles en la zona'); } catch { /* ok */ }
    localStorage.removeItem('gr-active-trip');
    GR.showToast('No hubo conductores disponibles. Tu solicitud se canceló sin cargo.', 'warn');
    setTimeout(() => location.href = 'inicio.html', 1200);
  }, 120000);

  document.getElementById('cancel-search').addEventListener('click', () => GR.openModal('cancel-modal'));
  document.getElementById('confirm-cancel').addEventListener('click', async () => {
    try {
      const { politica } = await GRApi.cancelTrip(tripId, 'Cancelado por el pasajero durante la búsqueda');
      GR.showToast(politica || 'Viaje cancelado.');
    } catch (err) {
      GR.showToast(err.message, 'warn');
    }
    localStorage.removeItem('gr-active-trip');
    setTimeout(() => { location.href = 'inicio.html'; }, 900);
  });
})();
