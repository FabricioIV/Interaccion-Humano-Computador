'use strict';
(function () {
  const user = GR.requireAuth('pasajero');
  if (!user) return;

  const $ = (id) => document.getElementById(id);
  const originSel = $('origin');
  const destSel = $('destination');
  const routeError = $('route-error');
  const surge = $('surge');
  const surgeOut = $('surge-out');
  const surgeState = $('surge-state');
  const frame = $('gmaps-embed');
  const mapNote = $('map-mode-note');

  let locations = [];
  let pending = { origenId: 'upn-oli', destinoId: null, serviceType: 'estandar', surge: 1 };
  try { pending = Object.assign(pending, JSON.parse(localStorage.getItem('gr-pending-trip') || '{}')); } catch { /* vacío */ }
  surge.value = String(pending.surge || 1);

  const money = (n) => 'S/ ' + Number(n).toFixed(2);
  const locName = (id) => (locations.find(l => l.id === id) || {}).nombre || '';
  const locDir = (id) => (locations.find(l => l.id === id) || {}).direccion || '';

  function updateGmapsEmbed() {
    const oLoc = locations.find(l => l.id === originSel.value);
    const dLoc = locations.find(l => l.id === destSel.value);
    const q = dLoc && oLoc ? `saddr=${encodeURIComponent(oLoc.direccion || oLoc.nombre)}&daddr=${encodeURIComponent(dLoc.direccion || dLoc.nombre)}` :
              oLoc ? `saddr=${encodeURIComponent(oLoc.direccion || oLoc.nombre)}&daddr=${encodeURIComponent('Lima')}` :
              'q=Lima&hl=es';
    frame.src = `https://www.google.com/maps?${q}&hl=es&output=embed`;
  }

  function currentOrigin() {
    return locations.find(l => l.id === originSel.value) || null;
  }
  function currentDestination() {
    return destSel.value ? locations.find(l => l.id === destSel.value) || null : null;
  }

  async function updateQuote() {
    const o = currentOrigin();
    const dest = currentDestination();
    $('q-distance').textContent = '— km'; $('q-duration').textContent = '— min'; $('q-fare').textContent = 'S/ —';
    updateGmapsEmbed();
    if (!o || !dest) return;
    if (o.id === dest.id) { routeError.textContent = 'El origen y el destino no pueden ser el mismo punto.'; return; }
    routeError.textContent = '';
    try {
      const { quote } = await GRApi.quote({ origenId: o.id, destinoId: dest.id, serviceType: pending.serviceType, surge: Number(surge.value) });
      $('q-distance').textContent = quote.distanciaKm.toFixed(1) + ' km';
      $('q-duration').textContent = quote.durationMin + ' min';
      $('q-fare').textContent = money(quote.desglose.total);
      pending.destinoId = dest.id;
    } catch (err) {
      GR.showToast(err.message, 'warn');
    }
  }

  function syncSurgeLabel() {
    const v = Number(surge.value);
    surgeOut.textContent = '×' + v.toFixed(1);
    surgeState.textContent = v >= 2.5 ? 'tope máximo alcanzado (RN5)' : v > 1 ? `alta demanda (×${v.toFixed(1)})` : 'tarifa base';
  }

  GRApi.locations().then(({ locations: locs }) => {
    locations = locs;

    const agrupar = (label, list) => `<optgroup label="${label}">${list.map(l => `<option value="${l.id}">${l.nombre}</option>`).join('')}</optgroup>`;
    const upnSedes = locations.filter(l => l.id.startsWith('upn-'));
    const gpsActual = locations.find(l => l.id.startsWith('gps-'));
    const otras = locations.filter(l => !l.id.startsWith('upn-') && !l.id.startsWith('gps-'));

    const optionsHtml =
      (gpsActual ? agrupar('★ Mi ubicación actual (GPS)', [gpsActual]) : '') +
      agrupar('Sedes UPN', upnSedes) +
      agrupar('Otras ubicaciones habilitadas', otras);
    originSel.innerHTML = optionsHtml;
    destSel.innerHTML = `<option value="" selected>— Elige un destino —</option>${optionsHtml}`;

    originSel.value = pending.origenId && locations.some(l => l.id === pending.origenId) ? pending.origenId : 'upn-oli';
    if (pending.destinoId && locations.some(l => l.id === pending.destinoId)) destSel.value = pending.destinoId;

    syncSurgeLabel();
    updateQuote();
  }).catch(() => GR.showToast('No se pudieron cargar las ubicaciones', 'warn'));

  originSel.addEventListener('change', updateQuote);
  destSel.addEventListener('change', () => { if (destSel.value) routeError.textContent = ''; updateQuote(); });
  surge.addEventListener('input', () => { syncSurgeLabel(); pending.surge = Number(surge.value); updateQuote(); });

  $('swap-btn').addEventListener('click', () => {
    const curDest = destSel.value;
    const curOrig = originSel.value;
    if (!curDest) return;
    // Intercambia el destino con el origen
    destSel.value = curOrig;
    originSel.value = curDest;
    updateQuote();
  });

  $('confirm-route').addEventListener('click', () => {
    const o = currentOrigin();
    const dest = currentDestination();
    if (!dest) { routeError.textContent = 'Elige un destino de la lista.'; destSel.focus(); return; }
    if (!o) { routeError.textContent = 'Origen inválido.'; return; }
    if (dest.id === o.id) { routeError.textContent = 'El origen y el destino no pueden ser el mismo punto.'; return; }
    routeError.textContent = '';
    localStorage.setItem('gr-pending-trip', JSON.stringify({
      origenId: o.id, destinoId: dest.id,
      serviceType: pending.serviceType, surge: Number(surge.value),
    }));
    location.href = 'viaje-confirmar.html';
  });
})();
