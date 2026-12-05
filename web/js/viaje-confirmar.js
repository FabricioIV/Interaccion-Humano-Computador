'use strict';
(function () {
  const user = GR.requireAuth('pasajero');
  if (!user) return;

  const $ = (id) => document.getElementById(id);
  const errorBox = $('confirm-error');
  const confirmBtn = $('confirm-trip');

  let pending = null;
  try { pending = JSON.parse(localStorage.getItem('gr-pending-trip') || 'null'); } catch { /* vacío */ }
  if (!pending || !pending.destinoId) {
    GR.showToast('Primero configura tu ruta.', 'warn');
    setTimeout(() => { location.href = 'viaje-configurar.html'; }, 600);
    return;
  }

  const SERVICE_LABEL = { estandar: 'GoRide Estándar', adaptado: 'GoRide Adaptado ♿', xl: 'GoRide XL' };
  const money = (n) => 'S/ ' + Number(n).toFixed(2);
  const isAdaptado = pending.serviceType === 'adaptado';
  $('adaptado-fieldset').hidden = !isAdaptado;
  $('r-service').textContent = SERVICE_LABEL[pending.serviceType] || SERVICE_LABEL.estandar;

  let quoteData = null;

  async function loadQuote() {
    try {
      const { origen, destino, quote } = await GRApi.quote({
        origenId: pending.origenId, destinoId: pending.destinoId,
        serviceType: pending.serviceType, surge: pending.surge || 1,
      });
      quoteData = { origen, destino, quote };
      $('r-origin').textContent = origen.nombre;
      $('r-dest').textContent = destino.nombre;
      $('r-distance').textContent = quote.distanciaKm.toFixed(1) + ' km';
      $('r-duration').textContent = quote.durationMin + ' min';
      $('r-km').textContent = quote.distanciaKm.toFixed(1);
      $('r-distance-fare').textContent = money(quote.desglose.tarifaDistancia);
      $('r-surge').textContent = '×' + quote.surge.toFixed(1);
      $('r-total').textContent = money(quote.desglose.total);
      GRMap.render($('confirm-map'), {
        originId: origen.id, destinationId: destino.id, zoomable: true,
        ariaLabel: `Ruta de ${origen.nombre} a ${destino.nombre}`,
      });
    } catch (err) {
      errorBox.textContent = 'No se pudo calcular la tarifa: ' + err.message;
      errorBox.classList.add('show');
    }
  }

  confirmBtn.addEventListener('click', async () => {
    errorBox.classList.remove('show');
    confirmBtn.disabled = true; confirmBtn.textContent = 'Confirmando…';
    const payment = (document.querySelector('input[name="payment"]:checked') || {}).value || 'efectivo';
    const payload = {
      origenId: pending.origenId, destinoId: pending.destinoId,
      serviceType: pending.serviceType, surge: pending.surge || 1,
      paymentMethod: payment,
    };
    if (isAdaptado) {
      payload.adaptado = {
        dispositivo: $('dispositivo').value,
        largoCm: Number($('largo').value) || 110,
        anchoCm: Number($('ancho').value) || 68,
        rampa: $('rampa').checked,
        asistencia: $('asistencia').checked,
      };
    }
    try {
      const { trip } = await GRApi.createTrip(payload);
      localStorage.removeItem('gr-pending-trip');
      localStorage.setItem('gr-active-trip', trip.id);
      GR.showToast('Solicitud enviada. Buscando conductor…');
      setTimeout(() => { location.href = 'buscando-conductor.html?id=' + encodeURIComponent(trip.id); }, 500);
    } catch (err) {
      errorBox.textContent = err.message;
      errorBox.classList.add('show');
      confirmBtn.disabled = false; confirmBtn.textContent = 'Confirmar viaje';
    }
  });

  loadQuote();
})();
