'use strict';
(function () {
  const user = GR.requireAuth('pasajero');
  if (!user) return;

  const $ = (id) => document.getElementById(id);
  const originInput = $('origin');
  const destinationInput = $('destination');
  const destError = $('dest-error');
  const serviceSelect = $('service-type');
  const adaptadoNote = $('adaptado-note');
  const datalist = $('lima-locations');
  let locations = [];
  let gpsOrigin = null;

  const driverMarkers = [
    { at: 'san-miguel', nombre: 'José López', carro: 'Auto gris', etaMin: 4 },
    { at: 'lince', nombre: 'María Fernández', carro: 'Sedán negro', etaMin: 6, adaptado: true },
    { at: 'san-borja', nombre: 'Carlos Ramírez', carro: 'Hatchback rojo', etaMin: 7 },
  ];

  GRMap.render($('home-map'), {
    originId: 'upn-oli', destinationId: null,
    placeholderDestination: { x: 332, y: 208 },
    drivers: driverMarkers, pulseAtOrigin: true, zoomable: true,
    ariaLabel: 'Mapa de Lima: tu ubicación y conductores cercanos',
  });

  /* --- Restaurar GPS "última ubicación guardada" --- */
  try {
    const saved = JSON.parse(localStorage.getItem('gr-gps-origin') || 'null');
    if (saved && saved.id && saved.lat) {
      gpsOrigin = saved;
      originInput.value = saved.label;
      const coordsHint = $('geo-coords');
      if (coordsHint) {
        coordsHint.hidden = false;
        coordsHint.textContent = `GPS · Lat ${saved.lat.toFixed(5)} · Lng ${saved.lng.toFixed(5)} · guardado`;
      }
    }
  } catch { /* sin estado previo */ }

  const avatarColors = ['#00A88F', '#00808F', '#B7791F', '#7B4BC4'];
  function renderNearbyDrivers(drivers) {
    const host = $('nearby-drivers');
    $('driver-count').textContent = `· ${drivers.length}`;
    if (!drivers.length) {
      host.innerHTML = '<p class="muted small">No hay conductores disponibles por ahora. Intenta de nuevo en breve.</p>';
      return;
    }
    host.innerHTML = drivers.map((d, i) => `
      <div class="driver-row">
        <div class="avatar" aria-hidden="true" style="background:${avatarColors[i % avatarColors.length]};color:#fff">${(d.nombre || '?').split(' ').map(w => w[0]).slice(0, 2).join('').toUpperCase()}</div>
        <div><b>${d.nombre}</b> · <span class="rating">★ ${Number(d.rating).toFixed(1)}</span><br>
          <span class="muted small">${d.carro} · Placa ${d.placa} · ${d.adaptado ? '<span class="badge badge-teal">Adaptado ✓</span>' : d.tipo === 'xl' ? '<span class="badge badge-info">XL</span>' : '✓ Verificado'}</span>
        </div>
        <div class="eta-pill"><b>${d.eta_min} min</b>llega al recojo</div>
      </div>`).join('');
  }
  GRApi.nearbyDrivers().then(({ drivers }) => renderNearbyDrivers(drivers)).catch(() => {
    $('nearby-drivers').innerHTML = '<p class="muted small">No se pudieron cargar los conductores cercanos.</p>';
  });

  GRApi.locations().then(({ locations: locs }) => {
    locations = locs;
    datalist.innerHTML = locs.map(l => `<option value="${l.nombre}"></option>`).join('');
    try {
      const saved = JSON.parse(localStorage.getItem('gr-pending-trip') || 'null');
      if (saved && saved.destinoId) {
        const loc = locs.find(l => l.id === saved.destinoId);
        if (loc) destinationInput.value = loc.nombre;
      }
    } catch { /* sin estado previo */ }
  }).catch(() => GR.showToast('No se pudieron cargar las ubicaciones', 'warn'));

  const findLoc = () => {
    const v = destinationInput.value.trim().toLowerCase();
    return locations.find(l => l.nombre.toLowerCase() === v || l.direccion.toLowerCase() === v || l.id === v) || null;
  };

  document.querySelectorAll('[data-dest]').forEach(btn => {
    btn.addEventListener('click', () => {
      const loc = locations.find(l => l.id === btn.dataset.dest);
      if (loc) { destinationInput.value = loc.nombre; destError.classList.remove('show'); }
    });
  });

  /* ============ Geolocalización real con GPS + reverse geocoding ============ */
  $('geolocate-btn').addEventListener('click', () => {
    if (!('geolocation' in navigator)) { GR.showToast('Tu navegador no soporta geolocalización.', 'warn'); return; }
    const btn = $('geolocate-btn');
    btn.disabled = true;
    GR.showToast('Pidiendo permiso de ubicación (GPS)…');

    navigator.geolocation.getCurrentPosition(async (pos) => {
      const lat = pos.coords.latitude, lng = pos.coords.longitude, acc = pos.coords.accuracy;
      let label = `Mi ubicación (${lat.toFixed(5)}, ${lng.toFixed(5)})`;
      try {
        const res = await fetch(`https://nominatim.openstreetmap.org/reverse?format=json&accept-language=es&lat=${lat}&lon=${lng}&zoom=18`, {
          headers: { 'Accept-Language': 'es' },
        });
        if (res.ok) {
          const g = await res.json();
          const a = g.address || {};
          const road = [a.road, a.house_number].filter(Boolean).join(' ');
          const zone = a.suburb || a.city_district || a.neighbourhood || a.town || a.village || a.city || '';
          label = [road, zone].filter(Boolean).join(', ') || g.display_name || label;
        }
      } catch { /* sin reverse geocoding: mostramos coords */ }

      // Crear/actualizar la ubicacion custom en el backend para que sirva como origen real
      try {
        const payload = { lat, lng, label, nombre: 'Mi ubicación actual' };
        const { location } = await GRApi.createCustomLocation(payload.lat, payload.lng, payload.label, payload.nombre);
        gpsOrigin = { id: location.id, label: location.direccion, lat: location.lat, lng: location.lng };
        localStorage.setItem('gr-gps-origin', JSON.stringify(gpsOrigin));
      } catch (err) {
        GR.showToast('No se pudo guardar tu ubicación en la base. Tendrás UPN Los Olivos como origen.', 'warn');
        gpsOrigin = null;
        localStorage.removeItem('gr-gps-origin');
      }

      originInput.value = gpsOrigin ? gpsOrigin.label : label;
      const coordsHint = $('geo-coords');
      if (coordsHint) {
        coordsHint.hidden = false;
        coordsHint.textContent = `GPS · Lat ${lat.toFixed(5)} · Lng ${lng.toFixed(5)} · precisión ±${Math.round(acc)} m`;
      }
      btn.disabled = false;
      GR.showToast('Ubicación actualizada: ' + (gpsOrigin ? gpsOrigin.label : label));
    }, (err) => {
      btn.disabled = false;
      const msg = err.code === err.PERMISSION_DENIED
        ? 'Permiso denegado. Usaremos UPN · Los Olivos como punto de partida.'
        : 'No se pudo obtener tu posición GPS. Usaremos UPN · Los Olivos.';
      originInput.value = 'UPN · Sede Los Olivos (Norte)';
      const coordsHint = $('geo-coords');
      if (coordsHint) coordsHint.hidden = true;
      GR.showToast(msg, 'warn');
    }, { enableHighAccuracy: true, timeout: 12000, maximumAge: 30000 });
  });

  serviceSelect.addEventListener('change', () => { adaptadoNote.hidden = serviceSelect.value !== 'adaptado'; });

  $('cta-quote').addEventListener('click', () => {
    const dest = findLoc();
    if (!dest) {
      destError.classList.add('show');
      destinationInput.setAttribute('aria-invalid', 'true');
      destinationInput.focus();
      return;
    }
    destError.classList.remove('show');
    destinationInput.removeAttribute('aria-invalid');
    // El origen es la ubicacion GPS registrada si existe; sino, UPN Los Olivos por defecto.
    const origenId = gpsOrigin && gpsOrigin.id ? gpsOrigin.id : 'upn-oli';
    localStorage.setItem('gr-pending-trip', JSON.stringify({ origenId, destinoId: dest.id, serviceType: serviceSelect.value, surge: 1 }));
    location.href = 'viaje-configurar.html';
  });
})();
