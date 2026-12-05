/* =====================================================================
   GoRide · App móvil · Lógica de navegación, pantallas y estado
   ===================================================================== */
'use strict';

/* ==========  TEMA / CONTRASTE  ========== */
(function applySavedTheme() {
  try {
    const high = localStorage.getItem('goride-mobile-contrast') === 'high';
    if (high) document.documentElement.setAttribute('data-contrast', 'high');
  } catch (_) { /* sin acceso a localStorage */ }
})();

/* ==========  TOAST  ========== */
const Toast = (() => {
  const el = document.getElementById('toast');
  let timer = null;
  return function show(msg, type) {
    if (!el) return;
    el.textContent = msg;
    el.className = 'toast show' + (type === 'warn' ? ' warn' : type === 'ok' ? ' ok' : '');
    clearTimeout(timer);
    timer = setTimeout(() => { el.className = 'toast'; }, 4200);
  };
})();

/* ==========  ICONOS DEL TABBAR  ========== */
const ICON = {
  'inicio': '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><path d="M3 12l9-9 9 9M5 10v10a1 1 0 0 0 1 1h4v-6h4v6h4a1 1 0 0 0 1-1V10"/></svg>',
  'viaje':  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><path d="M5 17H3v-5l2-6h11l4 5h2v6h-2M7 17a2 2 0 1 0 0 4 2 2 0 0 0 0-4zm10 0a2 2 0 1 0 0 4 2 2 0 0 0 0-4z"/></svg>',
  'historial': '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><path d="M3 12a9 9 0 1 0 3.5-7.1L3 8"/><path d="M3 4v4h4M12 8v4l3 2"/></svg>',
  'perfil': '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 4-7 8-7s8 3 8 7"/></svg>',
  'disp':  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/></svg>',
  'solicitudes': '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><path d="M6 8h12a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-8a2 2 0 0 1 2-2z"/><path d="M9 8V6a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v2"/><circle cx="12" cy="14" r="1.5"/></svg>',
  'ganancias': '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><path d="M3 17l6-6 4 4 8-8"/><path d="M15 7h6v6"/></svg>',
  'resumen': '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="2"/><path d="M8 12l3 3 5-6"/></svg>',
  'conductores': '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><circle cx="9" cy="7" r="4"/><path d="M2 21c0-4 3-7 7-7"/><circle cx="17" cy="16" r="3"/><path d="M14 21c0-2 1.5-4 3-4s3 2 3 4"/></svg>',
  'viajes-admin': '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><path d="M3 12h18M5 6h14M7 18h10"/></svg>',
  'perfil-admin': '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 4-7 8-7s8 3 8 7"/></svg>',
};

const ROLE_TABS = {
  pasajero: [
    { id: 'inicio', label: 'Inicio', ic: 'inicio' },
    { id: 'viaje',  label: 'Viajar', ic: 'viaje' },
    { id: 'historial', label: 'Viajes', ic: 'historial' },
    { id: 'perfil', label: 'Perfil', ic: 'perfil' },
  ],
  conductor: [
    { id: 'disp', label: 'Estado', ic: 'disp' },
    { id: 'solicitudes', label: 'Solicitudes', ic: 'solicitudes' },
    { id: 'ganancias', label: 'Ganancias', ic: 'ganancias' },
    { id: 'perfil', label: 'Perfil', ic: 'perfil' },
  ],
  admin: [
    { id: 'resumen', label: 'Resumen', ic: 'resumen' },
    { id: 'conductores', label: 'Conductores', ic: 'conductores' },
    { id: 'viajes-admin', label: 'Viajes', ic: 'viajes-admin' },
    { id: 'perfil-admin', label: 'Cuenta', ic: 'perfil-admin' },
  ],
};

function buildTabbar(role) {
  const tabbar = document.getElementById('tabbar');
  if (!tabbar) return;
  const tabs = ROLE_TABS[role] || ROLE_TABS.pasajero;
  tabbar.innerHTML = tabs.map(t => `
    <button class="tab" type="button" data-tab="${t.id}" role="tab" aria-selected="false" aria-controls="screen-${t.id}">
      <span class="ic" aria-hidden="true">${ICON[t.ic] || ''}</span>
      ${t.label}
    </button>`).join('');
  tabbar.hidden = false;
  tabbar.querySelectorAll('.tab').forEach(btn => {
    btn.addEventListener('click', () => showScreen(btn.dataset.tab));
  });
}

function renderValue(id, value) {
  const el = document.getElementById(id);
  if (el) el.textContent = String(value);
}

function showScreen(id) {
  document.querySelectorAll('.screen').forEach(s => { s.hidden = s.dataset.screen !== id; });
  document.querySelectorAll('#tabbar .tab').forEach(btn => btn.setAttribute('aria-selected', String(btn.dataset.tab === id)));
  const active = document.querySelector('.screen[data-screen="' + id + '"]');
  if (active) active.scrollTop = 0;
  // side effects por pantalla
  if (id === 'viaje')        fillViajeForm();
  if (id === 'historial')    loadHistorial(GorideAPI.getUser());
  if (id === 'disp')         loadConductorToday(GorideAPI.getUser());
  if (id === 'ganancias')    loadConductorEarnings(GorideAPI.getUser());
  if (id === 'solicitudes')  startSolicitudesPoll();
  if (id === 'resumen')      { loadAdminSummary(); startAdminRefresh(); }
  if (id === 'conductores')  loadAdminDrivers();
  if (id === 'viajes-admin') loadAdminTrips('');
}

/* ==========  RENDER DE SESIÓN  ========== */
function initialsFor(user) {
  return ((user.nombres || '?')[0] + (user.apellidos || '')[0]).toUpperCase();
}
function applyUserFill(user) {
  document.querySelectorAll('[data-user-nombres]').forEach(el => { el.textContent = user.nombres || ''; el.title = user.nombres || ''; });
  document.querySelectorAll('[data-user-apellidos]').forEach(el => { el.textContent = user.apellidos || ''; });
  const perfilInit = document.getElementById('perfil-initials'); if (perfilInit) perfilInit.textContent = initialsFor(user);
  const perfilEmail = document.getElementById('perfil-email'); if (perfilEmail) perfilEmail.textContent = user.email || '—';
  const perfilRole  = document.getElementById('perfil-role');  if (perfilRole)  perfilRole.textContent  = (user.role === 'conductor' ? 'Conductor' : user.role === 'admin' ? 'Administrador' : 'Pasajero') + ' · Verificado';
  const headerRole  = document.getElementById('header-role');  if (headerRole)  { headerRole.textContent  = user.role === 'conductor' ? 'Conductor' : user.role === 'admin' ? 'Admin' : 'Pasajero'; headerRole.className = 'badge ' + (user.role === 'admin' ? 'info' : user.role === 'conductor' ? 'warn' : 'ok'); }
}

async function loadConductorActiveAccepted() {
  try {
    const { trips } = await GorideAPI.myTrips();
    const active = (trips || []).find(t => t.status === 'aceptada' || t.status === 'conductor_en_camino');
    if (active) {
      driverEnrutaTripId = active.id;
      renderDriverEnruta(active);
      return true;
    }
  } catch (_) { /* ignorar */ }
  return false;
}

async function startApp() {
  const user = GorideAPI.getUser();
  if (!GorideAPI.isAuthed() || !user) {
    showScreen('login');
    document.getElementById('app-header').hidden = true;
    document.getElementById('tabbar').hidden = true;
    return;
  }
  document.getElementById('app-header').hidden = false;
  applyUserFill(user);
  buildTabbar(user.role);
  const first = (ROLE_TABS[user.role] || ROLE_TABS.pasajero)[0].id;
  showScreen(first);
  if (user.role === 'conductor') {
    loadConductorActiveAccepted().then(restored => { if (restored) showScreen('enruta-driver'); });
  }
}

/* ==========  LOGIN / FORM  ========== */
(function setupLogin() {
  const form = document.getElementById('login-form');
  if (!form) return;
  const email = document.getElementById('login-email');
  const pass  = document.getElementById('login-password');
  const err   = document.getElementById('login-error');
  const btn   = document.getElementById('btn-login');

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    err.textContent = '';
    btn.disabled = true; btn.textContent = 'Entrando…';
    try {
      const { token, user } = await GorideAPI.login((email.value || '').trim().toLowerCase(), pass.value);
      GorideAPI.setSession(token, user);
      Toast('Sesión iniciada. Bienvenido, ' + user.nombres + '.', 'ok');
      startApp();
    } catch (ex) {
      err.textContent = ex.message || 'No se pudo iniciar sesión.';
      btn.disabled = false; btn.textContent = 'Entrar';
    }
  });

  document.querySelectorAll('[data-demo]').forEach(btn => {
    btn.addEventListener('click', () => {
      const target = (btn.dataset.demo || '').trim();
      email.value = target;
      pass.value = 'goride123';
      email.focus();
    });
  });
})();

/* ==========  INICIO (pasajero)  ========== */
let mapInicio = null;
let mapEnruta = null;

function initMap(elementId, center, options) {
  if (!window.L) return null;
  try {
    const el = document.getElementById(elementId);
    if (el) el.innerHTML = '';
    const map = L.map(elementId, Object.assign({ center, zoom: 12, attributionControl: true }, options || {}));
    L.tileLayer('vendor/lima-map.svg', {
      bounds: [[-12.22, -77.28], [-11.85, -76.80]],
      tileSize: 1024, zIndex: 1, noWrap: true, minZoom: 10, maxZoom: 17,
      attribution: 'GoRide · mapa local'
    }).addTo(map);
    return map;
  } catch (_) { return null; }
}

async function loadInicio(user) {
  if (mapInicio) return;
  const center = [-12.0476, -77.0335];
  mapInicio = initMap('map', center, { tap: true });
  if (mapInicio) {
    const pin = L.circleMarker(center, { radius: 12, color: '#05302F', fillColor: '#00C49A', fillOpacity: 1, weight: 3 }).addTo(mapInicio);
    pin.bindPopup('<b>Estás aquí</b><br>UPN · Los Olivos');
  }
}

function renderTripDisponibles(containerId, hostSelector) {
  // Reservada para futura implementación de mapa interactivo con drivers
}

/* ==========  VIAJE (pasajero)  ========== */
let locations = [];
let pendingService = 'estandar';
let pendingTripId = null;

async function loadLocations() {
  if (locations.length) return locations;
  try {
    const { locations: locs } = await GorideAPI.locations();
    locations = locs;
  } catch (_) { locations = []; }
  return locations;
}

async function fillViajeForm() {
  const originSel = document.getElementById('viaje-origen');
  const destSel   = document.getElementById('viaje-destino');
  const locs = await loadLocations();
  const optsOrigin = `<option value="upn-oli" selected>${locs.find(l => l.id === 'upn-oli')?.nombre || 'UPN · Sede Los Olivos (Norte)'}</option>`;
  originSel.innerHTML = optsOrigin + locs.filter(l => l.id !== 'upn-oli').map(l => `<option value="${l.id}">${l.nombre}</option>`).join('');
  destSel.innerHTML = `<option value="">— Elige un destino —</option>` + locs.map(l => `<option value="${l.id}">${l.nombre}</option>`).join('');
  await updateQuote();
}

async function updateQuote() {
  const originSel = document.getElementById('viaje-origen');
  const destSel   = document.getElementById('viaje-destino');
  if (!originSel.value || !destSel.value) {
    document.getElementById('quote-total').textContent = 'S/ —';
    document.getElementById('quote-dist').textContent  = '— km';
    document.getElementById('quote-time').textContent  = '— min';
    return;
  }
  try {
    const { quote } = await GorideAPI.quote(originSel.value, destSel.value, pendingService, 1);
    document.getElementById('quote-total').textContent = 'S/ ' + quote.desglose.total.toFixed(2);
    document.getElementById('quote-dist').textContent  = quote.distanciaKm.toFixed(1) + ' km';
    document.getElementById('quote-time').textContent  = quote.durationMin + ' min';
  } catch (_) {
    document.getElementById('quote-total').textContent = 'S/ —';
  }
}

async function startPassengerTrip() {
  const originSel = document.getElementById('viaje-origen');
  const destSel   = document.getElementById('viaje-destino');
  const errEl     = document.getElementById('viaje-error');
  errEl.textContent = ''; errEl.classList.remove('show');
  if (!destSel.value) { errEl.textContent = 'Selecciona un destino.'; errEl.classList.add('show'); return; }
  if (destSel.value === originSel.value) { errEl.textContent = 'El destino no puede ser igual al origen.'; errEl.classList.add('show'); return; }
  const dispositivoEl = document.getElementById('viaje-dispositivo');
  const adaptadoEl   = document.getElementById('viaje-dimensiones');
  const payload = {
    origenId: originSel.value,
    destinoId: destSel.value,
    serviceType: pendingService,
    paymentMethod: 'yape',
    surge: 1,
    adaptado: pendingService === 'adaptado' ? {
      dispositivo: dispositivoEl.value,
      largoCm: Number(adaptadoEl.value.split('×')[0].trim()) || 110,
      anchoCm: Number((adaptadoEl.value.split('×')[1] || '').trim()) || 68,
      rampa: true,
      asistencia: true,
    } : null,
  };
  try {
    const { trip } = await GorideAPI.createTrip(payload);
    pendingTripId = trip.id;
    Toast('Buscando conductor…');
    showScreen('buscando');
    document.getElementById('buscando-sub').textContent = 'Tu viaje · ' + trip.destino.nombre;
    document.getElementById('viajes-resumen').textContent = 'S/ ' + Number(trip.fare).toFixed(2);
    document.getElementById('viajes-destino-text').textContent = trip.destino.nombre;
    startOfBuscandoPoll();
  } catch (err) {
    errEl.textContent = err.message; errEl.classList.add('show');
  }
}

let buscandoPollTimer = null;
function startOfBuscandoPoll() {
  clearInterval(buscandoPollTimer);
  buscandoPollTimer = setInterval(pollBuscando, 1500);
  pollBuscando();
}
async function pollBuscando() {
  if (!pendingTripId) { clearInterval(buscandoPollTimer); return; }
  try {
    const { trip } = await GorideAPI.getTrip(pendingTripId);
    // Oferta recibida
    if (trip.counterfare && trip.counterfare > 0 && trip.status === 'buscando') {
      const banner = document.getElementById('buscando-offer');
      document.getElementById('offer-amount').textContent = 'S/ ' + Number(trip.counterfare).toFixed(2);
      if (banner.hidden) {
        banner.hidden = false;
        Toast('Tu conductor propone otro monto');
      }
    } else {
      const banner = document.getElementById('buscando-offer');
      if (banner) banner.hidden = true;
    }
    if (trip.status === 'aceptada') {
      clearInterval(buscandoPollTimer);
      Toast('¡Conductor en camino!', 'ok');
      renderEnruta(trip);
      showScreen('enruta');
    }
  } catch (ex) {
    // En caso de viaje cancelado por el usuario
    if (ex && ex.status === 404) {
      clearInterval(buscandoPollTimer);
      Toast('Viaje no encontrado.', 'warn');
      showScreen('inicio');
    }
  }
}

function renderEnruta(trip) {
  document.getElementById('enruta-conductor').textContent = (trip.driver ? trip.driver.nombre : 'Conductor asignado');
  document.getElementById('enruta-carro').textContent      = (trip.driver ? trip.driver.carro + ' · ' + trip.driver.placa : '');
  document.getElementById('enruta-fare').textContent       = 'S/ ' + Number(trip.fare).toFixed(2);
  document.getElementById('enruta-destino').textContent    = trip.destino ? trip.destino.nombre : '';
  document.getElementById('enruta-eta').textContent        = 'Llegada al punto de recojo en ~4 min. Estado: ' + (trip.status === 'aceptada' ? 'conductor en camino' : trip.status);
  if (!mapEnruta && window.L) {
    mapEnruta = initMap('map-enruta', [trip.origen && trip.origen.lat ? trip.origen.lat : -12.0476, trip.origen && trip.origen.lng ? trip.origen.lng : -77.0335], { center: [trip.origen ? trip.origen.lat : -12.0476, trip.origen ? trip.origen.lng : -77.0335], zoom: 13 });
    if (mapEnruta && trip.destino) L.marker([trip.destino.lat, trip.destino.lng]).addTo(mapEnruta);
  }
}

/* ==========  RATING (pasajero)  ========== */
let selectedRating = 0;
(function setupRating() {
  const starsRow = document.getElementById('stars-row');
  if (!starsRow) return;
  for (let i = 1; i <= 5; i++) {
    const b = document.createElement('button');
    b.type = 'button'; b.textContent = '★';
    b.setAttribute('role', 'radio');
    b.setAttribute('aria-label', i + ' estrellas');
    b.setAttribute('aria-checked', 'false');
    b.style.cssText = 'font-size:2rem;background:none;border:0;color:#C4CFCD;cursor:pointer;padding:4px';
    b.addEventListener('click', () => {
      selectedRating = i;
      starsRow.querySelectorAll('button').forEach((x, k) => {
        x.style.color = k < i ? '#F2A900' : '#C4CFCD';
        x.setAttribute('aria-checked', String(k === i - 1));
      });
      document.getElementById('btn-submit-rating').disabled = false;
    });
    starsRow.appendChild(b);
  }
  document.getElementById('btn-submit-rating').addEventListener('click', async () => {
    if (!pendingTripId || !selectedRating) return;
    try {
      await GorideAPI.rateTrip(pendingTripId, selectedRating, '');
      Toast('¡Gracias por tu calificación!', 'ok');
      document.getElementById('rating-card').hidden = true;
      showScreen('historial');
      loadHistorial(GorideAPI.getUser());
    } catch (ex) { Toast('No se pudo enviar tu calificación.', 'warn'); }
  });
})();

/* ==========  HISTORIAL (pasajero)  ========== */
async function loadHistorial(user) {
  try {
    const { trips } = await GorideAPI.myTrips();
    const listEl = document.getElementById('hist-list');
    const emptyEl = document.getElementById('hist-empty');
    if (!trips || !trips.length) { listEl.innerHTML = ''; emptyEl.hidden = false; document.getElementById('hist-count').textContent = '0'; document.getElementById('hist-total').textContent = 'S/ —'; return; }
    emptyEl.hidden = true;
    const completed = trips.filter(t => t.status === 'completado');
    document.getElementById('hist-count').textContent = String(trips.length);
    document.getElementById('hist-total').textContent = 'S/ ' + completed.reduce((s, t) => s + Number(t.fare || 0), 0).toFixed(2);
    listEl.innerHTML = trips.slice(0, 20).map(t => `
      <div class="item"><div class="ic">${iconForStatus(t.status)}</div>
        <div><p class="t">${t.origen ? t.origen.nombre : '—'} → ${t.destino ? t.destino.nombre : '—'}</p><p class="s">${fmtDate(t.createdAt)} · ${labelService(t.serviceType)} · ${driverName(t)}</p></div>
        <div class="a"><strong class="price">S/ ${Number(t.fare || 0).toFixed(2)}</strong><br><span class="badge ${badgeForStatus(t.status)}" style="margin-top:4px">${labelStatus(t.status)}</span></div>
      </div>`).join('');
  } catch (ex) {
    document.getElementById('hist-list').innerHTML = `<div class="card"><p class="muted">${ex.message}</p></div>`;
  }
}
const fmtDate = (iso) => { try { return new Date(iso).toLocaleDateString('es-PE', { day: '2-digit', month: 'short' }); } catch { return iso; } };
const labelStatus = (s) => s === 'completado' ? 'Completado' : s === 'cancelado' ? 'Cancelado' : s === 'buscando' ? 'En búsqueda' : 'Aceptada';
const badgeForStatus = (s) => s === 'completado' ? 'ok' : s === 'cancelado' ? 'danger' : s === 'buscando' ? 'warn' : 'info';
const labelService = (s) => s === 'adaptado' ? 'Adaptado ♿' : s === 'xl' ? 'GoRide XL' : 'GoRide';
const driverName = (t) => t.driver ? t.driver.nombre : '—';
const iconForStatus = (s) => s === 'completado' ? '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M20 6L9 17l-5-5"/></svg>' : s === 'cancelado' ? '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M12 9v4M12 17h.01"/><circle cx="12" cy="12" r="9"/></svg>' : '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>';

/* ==========  CONDUCTOR (panel y enruta)  ========== */
async function loadConductorToday(user) {
  try {
    const data = await GorideAPI.driverSummary();
    // Estado real de verificación
    const list = document.getElementById('disp-verification');
    const pendiente = data.verificacionEstado !== 'aprobada';
    document.getElementById('disp-toggle').setAttribute('aria-checked', String(data.disponibilidad));
    const stateLabel = document.getElementById('disp-state-label');
    const stateNote  = document.getElementById('disp-state-note');
    stateLabel.textContent = data.disponibilidad ? 'Disponible' : pendiente ? 'En revisión' : 'En pausa';
    stateNote.textContent  = data.disponibilidad ? 'Recibirás solicitudes en tu zona.' : pendiente ? 'Disponible al aprobar el administrador.' : 'Toca el interruptor para activarte.';
    list.innerHTML = `
      <li class="row-flex" style="gap:8px"><span style="color:#0B6B3A;font-weight:800">✓</span>Identidad <span class="small muted">· DNI ${data.verificacion.identidad === 'aprobada' ? 'verificado' : 'pendiente'}</span></li>
      <li class="row-flex" style="gap:8px"><span style="color:#0B6B3A;font-weight:800">✓</span>Licencia de conducir <span class="small muted">· vigente</span></li>
      <li class="row-flex" style="gap:8px"><span style="color:#0B6B3A;font-weight:800">✓</span>SOAT <span class="small muted">· vigente</span></li>
      <li class="row-flex" style="gap:8px"><span style="color:#8a6d00;font-weight:800">!</span>Revisión técnica <span class="small muted">· ${data.verificacion.revisionTecnica === 'aprobada' ? 'aprobada' : 'pendiente de validación'}</span></li>`;
    document.getElementById('disp-viajes-hoy').textContent = String(data.hoy.viajes || 0);
    document.getElementById('disp-tasa').textContent       = (data.hoy.tasaAceptacion || 92) + '%';
    document.getElementById('disp-rating').textContent     = '★ ' + (data.rating || 4.9).toFixed(1);
  } catch (ex) {
    document.getElementById('disp-verification').innerHTML = `<li class="muted">${ex.message}</li>`;
  }
}

let conductorPollTimer = null;
async function loadConductorEarnings(user) {
  try {
    const data = await GorideAPI.driverSummary();
    const today = data.hoy.ganancia || 0;
    document.getElementById('gan-today').textContent = 'S/ ' + today.toFixed(2);
    document.getElementById('gan-total').textContent = 'S/ ' + Number(data.semana.ganancia || 0).toFixed(2);
    document.getElementById('gan-proyect').textContent = 'S/ ' + (Number(data.semana.ganancia || 0) / 7 * 7).toFixed(2);
    renderBarChart(data.semanal || []);
  } catch (ex) { /* ignorar */ }
}

function renderBarChart(semanal) {
  const bars = document.getElementById('gan-bars');
  const days = document.getElementById('gan-days');
  if (!bars || !days) return;
  const max = Math.max.apply(null, (semanal || []).map(d => d.ganancia).concat([1]));
  bars.innerHTML = (semanal || []).map(d => `
    <div style="flex:1;background:var(--teal);border-radius:6px 6px 0 0;height:${Math.max(6, (d.ganancia / max) * 100)}%;min-width:20px" title="${d.dia}: S/ ${Number(d.ganancia).toFixed(2)}"></div>`).join('');
  days.innerHTML = (semanal || []).map(d => `<span>${d.dia}</span>`).join('');
}

let solicitudesCurrentId = null;
let solicitudesPollTimer = null;

async function startSolicitudesPoll() {
  clearInterval(solicitudesPollTimer);
  await pollSolicitudes();
  solicitudesPollTimer = setInterval(pollSolicitudes, 2500);
}
async function pollSolicitudes() {
  const listUser = document.getElementById('screen-solicitudes');
  if (!listUser || listUser.hidden) { clearInterval(solicitudesPollTimer); return; }
  try {
    const { requests } = await GorideAPI.driverRequests();
    const card  = document.getElementById('req-card');
    const empty = document.getElementById('req-empty');
    if (requests && requests.length) {
      const req = requests[0];
      solicitudesCurrentId = req.id;
      // Rellenar campos
      document.getElementById('req-pasajero').textContent  = `${req.pasajero ? req.pasajero.nombres + ' ' + req.pasajero.apellidos : 'Pasajero'}`;
      document.getElementById('req-fare').textContent      = 'S/ ' + Number(req.fare).toFixed(2);
      document.getElementById('req-dest').textContent      = req.destino ? req.destino.nombre : '—';
      document.getElementById('req-dist').textContent      = (req.distanceKm || 0).toFixed(1) + ' km';
      document.getElementById('req-eta').textContent       = (req.durationMin || 0) + ' min';
      document.getElementById('req-countdown').textContent = '60 s';
      card.hidden = false;
      empty.hidden = true;
      // Botones
      document.getElementById('req-accept').onclick = async () => {
        document.getElementById('req-accept').disabled = true;
        try {
          const r = await GorideAPI.acceptDriverRequest(req.id);
          driverEnrutaTripId = r.trip && r.trip.id ? r.trip.id : null;
          Toast('Viaje aceptado ✓', 'ok');
          renderDriverEnruta(r.trip);
          showScreen('enruta-driver');
        } catch (ex) { Toast(ex.message, 'warn'); document.getElementById('req-accept').disabled = false; }
      };
      document.getElementById('req-reject').onclick = async () => {
        try {
          await GorideAPI.declineDriverRequest(req.id);
          Toast('Solicitud rechazada. Reasignada al siguiente conductor.');
        } catch (ex) { Toast(ex.message, 'warn'); }
      };
      document.getElementById('req-change-offer').onclick = () => openOfferModal(req);
    } else {
      solicitudesCurrentId = null;
      card.hidden = true;
      empty.hidden = false;
      document.getElementById('solicitudes-live-note').textContent = 'Actualizado ' + new Date().toLocaleTimeString('es-PE', {hour:'2-digit', minute:'2-digit', second:'2-digit'});
    }
  } catch (ex) {
    document.getElementById('solicitudes-live-note').textContent = 'Sin conexión con el servidor';
  }
}

function openOfferModal(req) {
  const modal = document.getElementById('modal-cambiar-oferta');
  modal.hidden = false;
  modal.dataset.tripId = req.id;
  document.getElementById('oferta-monto').value = Number(req.fare).toFixed(2);
  document.getElementById('oferta-msg').value   = '';
}

function closeAllModals() {
  document.querySelectorAll('.modal').forEach(m => { m.hidden = true; });
}

function renderDriverEnruta(trip) {
  document.getElementById('erd-pasajero').textContent = `${trip.pasajero ? trip.pasajero.nombres + ' ' + trip.pasajero.apellidos : 'Pasajero'}`;
  document.getElementById('erd-pickup').textContent   = trip.origen ? trip.origen.nombre : '—';
  document.getElementById('erd-dest').textContent     = trip.destino ? trip.destino.nombre : '—';
  document.getElementById('erd-dist').textContent     = (trip.distanceKm || 0).toFixed(1) + ' km';
  document.getElementById('erd-fare').textContent     = 'S/ ' + Number(trip.fare).toFixed(2);
  document.getElementById('erd-eta').textContent      = 'Dirígete al recojo · ' + (trip.duracion || '') + ' ' + (trip.durationMin || '') + ' min';
}

let driverEnrutaTripId = null;

/* ==========  ADMIN  ========== */
async function loadAdminSummary() {
  try {
    const data = await GorideAPI.adminOverview();
    document.getElementById('adm-users').textContent  = data.usuarios.total;
    document.getElementById('adm-drivers').textContent = data.usuarios.conductores;
    document.getElementById('adm-approbed').textContent= data.usuarios.conductoresAprobados;
    document.getElementById('adm-pending').textContent = data.usuarios.conductoresPendientes;
    document.getElementById('adm-gmv').textContent     = Number(data.finanzas.gmv || 0).toFixed(2);
    document.getElementById('adm-commission').textContent = 'S/ ' + Number(data.finanzas.comisionGoride || 0).toFixed(2);
    const maxViajes = Math.max.apply(null, data.daily.map(d => d.viajes).concat([1]));
    document.getElementById('adm-daily').innerHTML = data.daily.map(d =>
      `<div style="flex:1;background:var(--teal);border-radius:4px;min-height:8px;height:${Math.max(6, (d.viajes / maxViajes) * 100)}%" title="${d.dia}: ${d.viajes} viajes"></div>`).join('');
    document.getElementById('adm-daily-labels').innerHTML = data.daily.map(d => `<span>${d.dia.slice(5)}</span>`).join('');
    document.getElementById('adm-live-note').textContent = 'Actualizado a las ' + new Date().toLocaleTimeString('es-PE', {hour:'2-digit', minute:'2-digit', second:'2-digit'});
  } catch (ex) { /* ignorar */ }
}

async function loadAdminDrivers() {
  try {
    const { drivers } = await GorideAPI.adminDrivers();
    const list = document.getElementById('conductores-list');
    document.getElementById('con-empty').hidden = drivers.length !== 0;
    list.innerHTML = drivers.map(d => `
      <div class="item" style="grid-template-columns:44px 1fr auto;align-items:flex-start">
        <div class="ic" style="background:#EAF4F3;color:var(--deep);font:800 .85rem/1 system-ui">${(d.nombre || '?').split(' ').map(w => w[0]).slice(0, 2).join('').toUpperCase()}</div>
        <div>
          <p class="t">${d.nombre}</p>
          <p class="s">${d.carro || '—'} · Placa ${d.placa}${d.adaptado ? ' · Adaptado' : ''}</p>
          <p class="s" style="margin-top:4px"><span class="badge ${d.verificacion === 'aprobada' ? 'ok' : d.verificacion === 'rechazada' ? 'danger' : 'warn'}">${d.verificacion === 'aprobada' ? 'Aprobada' : d.verificacion === 'rechazada' ? 'Rechazada' : 'Pendiente'}</span></p>
        </div>
        <div class="a" style="display:flex;flex-direction:column;gap:4px">
          ${d.verificacion !== 'aprobada' ? `<button class="btn small ok" data-action="aprobar" data-id="${d.id}" type="button">Aprobar</button>` : ''}
          ${d.verificacion !== 'rechazada' ? `<button class="btn outline small" data-action="rechazar" data-id="${d.id}" type="button">Rechazar</button>` : ''}
        </div>
      </div>`).join('');
    list.querySelectorAll('[data-action]').forEach(btn => {
      btn.addEventListener('click', async () => {
        btn.disabled = true;
        try {
          const { mensaje } = await GorideAPI.adminVerifyDriver(btn.dataset.id, btn.dataset.action);
          Toast(mensaje);
          loadAdminDrivers();
          loadAdminSummary();
        } catch (ex) { Toast(ex.message, 'warn'); btn.disabled = false; }
      });
    });
  } catch (ex) {
    document.getElementById('conductores-list').innerHTML = `<p class="muted">${ex.message}</p>`;
  }
}

async function loadAdminTrips(filter) {
  try {
    const { trips } = await GorideAPI.adminTrips(filter);
    const list = document.getElementById('viajes-list');
    document.getElementById('viajes-empty').hidden = trips.length !== 0;
    list.innerHTML = trips.slice(0, 30).map(t => `
      <div class="item"><div class="ic">${iconForStatus(t.status)}</div>
        <div><p class="t">${t.origen ? t.origen.nombre : '—'} → ${t.destino ? t.destino.nombre : '—'}</p><p class="s">${fmtDate(t.createdAt)} · ${labelService(t.serviceType)}</p></div>
        <div class="a"><strong class="price">S/ ${Number(t.fare || 0).toFixed(2)}</strong><br><span class="badge ${badgeForStatus(t.status)}">${labelStatus(t.status)}</span></div>
      </div>`).join('');
  } catch (ex) {
    document.getElementById('viajes-list').innerHTML = `<p class="muted">${ex.message}</p>`;
  }
}

/* ==========  WIRE DE BOTONES  ========== */
document.addEventListener('click', (e) => {
  // data-action="goto-*" — navegación liviana a tabs
  const goto = e.target.closest('[data-action^="goto-"]');
  if (goto) {
    e.preventDefault();
    const target = goto.getAttribute('data-action').replace('goto-', '');
    if (target === 'viaje') {
      if (GorideAPI.getUser() && GorideAPI.getUser().role === 'pasajero') showScreen('viaje');
    }
  }

  // Logout
  const ctaLogoutAll = e.target.closest('#btn-logout, #perfil-logout, #padm-logout');
  if (ctaLogoutAll) {
    e.preventDefault();
    GorideAPI.logout().finally(() => {
      GorideAPI.setSession('', null);
      localStorage.removeItem('goride-mobile-token');
      localStorage.removeItem('goride-mobile-user');
      Toast('Sesión cerrada.');
      startApp();
    });
  }
});

document.getElementById('geo-origen').addEventListener('click', () => {
  const status = document.getElementById('gps-status');
  if (!('geolocation' in navigator)) { status.textContent = 'Tu navegador no soporta GPS.'; status.style.color = 'var(--warn)'; return; }
  status.textContent = 'Solicitando permiso…';
  navigator.geolocation.getCurrentPosition(pos => {
    status.textContent = 'GPS: ' + pos.coords.latitude.toFixed(4) + ', ' + pos.coords.longitude.toFixed(4) + ' · manteniendo UPN · Los Olivos como origen.';
    status.style.color = 'var(--green)';
  }, () => {
    status.textContent = 'Permiso denegado. Usaremos UPN · Los Olivos.';
    status.style.color = 'var(--warn)';
  }, { enableHighAccuracy: true, timeout: 8000 });
});

/* ==========  BOTONES PASAJERO  ========== */
document.querySelectorAll('#screen-viaje [data-service]').forEach(btn => {
  btn.addEventListener('click', () => {
    pendingService = btn.dataset.service;
    document.querySelectorAll('#screen-viaje [data-service]').forEach(b => b.setAttribute('aria-pressed', String(b === btn)));
    document.getElementById('field-dispositivo').hidden = pendingService !== 'adaptado';
    updateQuote();
  });
});
document.getElementById('viaje-origen').addEventListener('change', updateQuote);
document.getElementById('viaje-destino').addEventListener('change', updateQuote);
document.getElementById('btn-confirm-trip').addEventListener('click', startPassengerTrip);
document.getElementById('btn-cancel-search').addEventListener('click', async () => {
  if (pendingTripId) {
    try { await GorideAPI.cancelTrip(pendingTripId, 'Cancelado por el pasajero'); } catch (_) { /* ignorar */ }
    pendingTripId = null;
  }
  clearInterval(buscandoPollTimer);
  Toast('Solicitud cancelada (sin costo, dentro de tolerancia).');
  showScreen('inicio');
});
document.getElementById('accept-offer').addEventListener('click', async () => {
  if (!pendingTripId) return;
  try { await GorideAPI.acceptOffer(pendingTripId); Toast('Oferta aceptada. El conductor recibe confirmación.', 'ok'); document.getElementById('buscando-offer').hidden = true; } catch (ex) { Toast(ex.message, 'warn'); }
});
document.getElementById('reject-offer').addEventListener('click', async () => {
  if (!pendingTripId) return;
  try { await GorideAPI.rejectOffer(pendingTripId); Toast('Oferta rechazada. Seguimos buscando conductor.'); document.getElementById('buscando-offer').hidden = true; } catch (ex) { Toast(ex.message, 'warn'); }
});
document.getElementById('btn-complete-trip').addEventListener('click', async () => {
  if (!pendingTripId) return;
  try {
    await GorideAPI.completeTrip(pendingTripId);
    document.getElementById('enruta-eta').textContent = 'Viaje completado · califica tu experiencia.';
    document.getElementById('rating-card').hidden = false;
    Toast('Viaje completado ✓', 'ok');
  } catch (ex) { Toast(ex.message, 'warn'); }
});
document.getElementById('btn-call-driver').addEventListener('click', () => {
  Toast('Llamando al conductor… (+51 999 888 777)');
});

/* ==========  BOTONES CONDUCTOR  ========== */
(function setupConductorButtons() {
  const toggle = document.getElementById('disp-toggle');
  if (!toggle) return;
  toggle.addEventListener('click', async () => {
    if (toggle.getAttribute('aria-checked') === 'true') {
      toggle.setAttribute('aria-checked', 'false');
      await GorideAPI.setAvailability(false);
      document.getElementById('disp-state-label').textContent = 'En pausa';
      Toast('Disponibilidad desactivada.');
    } else {
      toggle.setAttribute('aria-checked', 'true');
      await GorideAPI.setAvailability(true);
      document.getElementById('disp-state-label').textContent = 'Disponible';
      Toast('Disponibilidad activada. ¡A rodar!', 'ok');
    }
  });
  document.getElementById('hist-hoy').addEventListener('click', () => showScreen('historial'));
  document.getElementById('erd-complete').addEventListener('click', async () => {
    if (driverEnrutaTripId) {
      try { await GorideAPI.completeTrip(driverEnrutaTripId); Toast('Viaje completado ✓', 'ok'); driverEnrutaTripId = null; showScreen('disp'); loadConductorToday(GorideAPI.getUser()); } catch (ex) { Toast(ex.message, 'warn'); }
    } else {
      Toast('No hay viaje activo.', 'warn');
    }
  });
  document.getElementById('gan-withdraw').addEventListener('click', () => Toast('Retiro simulado · próxima integración con BCP'));
})();

/* ==========  BOTONES ADMIN  ========== */
document.querySelectorAll('[data-viajes-filter]').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('[data-viajes-filter]').forEach(b => b.setAttribute('aria-pressed', String(b === btn)));
    loadAdminTrips(btn.dataset.viajesFilter || '');
  });
});

/* ==========  MODAL DE CAMBIAR OFERTA  ========== */
document.getElementById('oferta-cancel').addEventListener('click', closeAllModals);
document.getElementById('oferta-send').addEventListener('click', async () => {
  const modal = document.getElementById('modal-cambiar-oferta');
  const tripId = modal.dataset.tripId;
  const monto  = Number(document.getElementById('oferta-monto').value);
  const msg    = document.getElementById('oferta-msg').value.trim();
  if (!tripId) { closeAllModals(); return; }
  if (!Number.isFinite(monto) || monto < 5 || monto > 500) { Toast('Monto inválido.', 'warn'); return; }
  try {
    await GorideAPI.counterDriverOffer(tripId, monto, msg);
    document.getElementById('offer-card').hidden = false;
    document.getElementById('offer-propuesto').textContent = 'S/ ' + monto.toFixed(2);
    Toast('Oferta enviada al pasajero.');
    closeAllModals();
  } catch (ex) { Toast(ex.message, 'warn'); }
});

/* ==========  CONTRASTE  ========== */
document.getElementById('toggle-contrast').addEventListener('click', () => {
  const on = document.documentElement.getAttribute('data-contrast') === 'high';
  if (on) document.documentElement.removeAttribute('data-contrast');
  else    document.documentElement.setAttribute('data-contrast', 'high');
  document.getElementById('toggle-contrast').setAttribute('aria-pressed', String(!on));
  localStorage.setItem('goride-mobile-contrast', !on ? 'high' : 'off');
});

/* ==========  ADMIN auto-refresh ========== */
let adminRefreshTimer = null;
function startAdminRefresh() {
  clearInterval(adminRefreshTimer);
  adminRefreshTimer = setInterval(() => {
    const active = document.querySelector('.screen:not([hidden])');
    if (active && active.dataset.screen === 'resumen') loadAdminSummary();
  }, 5000);
}

/* ==========  GESTIÓN DE TABS ACTIVOS  ========== */

/* ==========  ARRANQUE  ========== */
(function startAppOnLoad() {
  startApp();
  // Demo: si no hay usuario pero hay token, validar me()
  if (GorideAPI.isAuthed()) {
    GorideAPI.me().then(({ user }) => { GorideAPI.setSession(GorideAPI.getToken(), user); startApp(); }).catch(() => {
      GorideAPI.setSession('', null);
      localStorage.removeItem('goride-mobile-token');
      localStorage.removeItem('goride-mobile-user');
      startApp();
    });
  }
})();
