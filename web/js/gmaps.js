/**
 * GoRide · Integración Google Maps (opcional, interactiva)
 * Si js/gmaps-config.js define GORIDE_GMAPS_KEY, carga el Maps JavaScript API
 * y monta un mapa interactivo: clic = fijar destino (ajustado a la ubicación
 * conocida más cercana, RN9), marcadores A/B y ruta real.
 * Sin clave, el contenedor queda para el iframe embebido (fallback).
 */
'use strict';
window.GRMaps = (function () {
  const KEY = window.GORIDE_GMAPS_KEY || '';
  const state = { map: null, markerA: null, markerB: null, directionsService: null, directionsRenderer: null, onPick: null, ready: false };

  function haversine(a, b) {
    const R = 6371, toRad = (d) => d * Math.PI / 180;
    const dLat = toRad(b.lat - a.lat), dLng = toRad(b.lng - a.lng);
    const h = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
    return 2 * R * Math.asin(Math.sqrt(h));
  }

  /** Carga el script del Maps JS API una sola vez */
  function load(callback) {
    if (window.google && window.google.maps) return callback();
    const cbName = '__grGmapsReady';
    window[cbName] = () => { delete window[cbName]; callback(); };
    const s = document.createElement('script');
    s.src = 'https://maps.googleapis.com/maps/api/js?key=' + encodeURIComponent(KEY) + '&loading=async&callback=' + cbName;
    s.async = true;
    s.onerror = () => { if (window[cbName]) { delete window[cbName]; } callback(new Error('No se pudo cargar Google Maps. Revisa tu clave.')); };
    document.head.appendChild(s);
  }

  /**
   * Monta el mapa interactivo. Devuelve true si se activó el modo interactivo,
   * false si no hay clave o falló la carga (el caller usa iframe de respaldo).
   */
  function initInteractive(container, opts) {
    if (!KEY) return false;
    const { locations = [], originId = 'upn-oli', onPick } = opts || {};
    state.onPick = onPick || null;
    load((err) => {
      if (err) { container.innerHTML = '<p class="muted" style="padding:1rem">' + err.message + ' Se usará el iframe de respaldo.</p>'; return; }
      const o = locations.find(l => l.id === originId) || locations[0] || { lat: -11.9639, lng: -77.0703 };
      const map = new google.maps.Map(container, {
        center: { lat: o.lat, lng: o.lng }, zoom: 13,
        mapTypeControl: false, streetViewControl: false, fullscreenControl: true,
        clickableIcons: false,
        styles: [{ featureType: 'poi', stylers: [{ visibility: 'simplified' }] }],
      });
      state.map = map;
      state.directionsService = new google.maps.DirectionsService();
      state.directionsRenderer = new google.maps.DirectionsRenderer({ map, suppressMarkers: true });
      state.markerA = new google.maps.Marker({ position: { lat: o.lat, lng: o.lng }, map, label: 'A', title: o.nombre });

      map.addListener('click', (e) => {
        const click = { lat: e.latLng.lat(), lng: e.latLng.lng() };
        // Ajustar al punto conocido más cercano (cobertura RN9: solo zonas habilitadas)
        let best = null, bestD = Infinity;
        locations.forEach(l => {
          const d = haversine(click, l);
          if (d < bestD) { bestD = d; best = l; }
        });
        if (!best) return;
        markB(best, map);
        if (state.onPick) state.onPick(best);
      });
      state.ready = true;
    });
    return true;
  }

  function markB(loc, map) {
    const m = state; const gmap = map || m.map; if (!gmap) return;
    if (m.markerB) m.markerB.setMap(null);
    m.markerB = new google.maps.Marker({ position: { lat: loc.lat, lng: loc.lng }, map: gmap, label: 'B', title: loc.nombre });
  }

  function updateRoute(originLoc, destLoc) {
    if (!state.directionsService || !originLoc || !destLoc) return;
    state.directionsService.route({
      origin: { lat: originLoc.lat, lng: originLoc.lng },
      destination: { lat: destLoc.lat, lng: destLoc.lng },
      travelMode: 'DRIVING',
    }, (result, status) => {
      if (status === 'OK') state.directionsRenderer.setDirections(result);
    });
  }

  return { initInteractive, markB, updateRoute, isConfigured: () => !!KEY };
})();
