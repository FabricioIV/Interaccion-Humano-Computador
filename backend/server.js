/**
 * GoRide · Backend REST API + servidor de estáticos (sin dependencias externas)
 * Grupo 5 · Interacción Humano Computador · Universidad Privada del Norte (2026)
 *
 * Uso:  node backend/server.js   →   http://localhost:3000
 * Base de datos: SQLite real (node:sqlite) en backend/data/goride.db — se crea y siembra al arrancar.
 *
 * Roles: pasajero · conductor · admin — cada uno con sus propios endpoints y permisos.
 * Seguridad: scrypt + sal, tokens Bearer con expiración, rate-limit en login,
 *            validación estricta de entradas en servidor, cabeceras de seguridad, CSP.
 */
'use strict';
const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const db = require('./db').init();
const { metrics } = require('./metrics');

const PORT = process.env.PORT || 3000;
const ROOT = path.join(__dirname, '..', 'web'); // front servido como estático desde ../web
const BODY_LIMIT = 1024 * 1024;

/* ------------------------------ Utilidades ---------------------------------- */
const MIME = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8', '.json': 'application/json; charset=utf-8',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg',
  '.svg': 'image/svg+xml', '.ico': 'image/x-icon', '.webp': 'image/webp',
  '.woff2': 'font/woff2', '.txt': 'text/plain; charset=utf-8', '.md': 'text/markdown; charset=utf-8',
};

/* Orígenes permitidos. Incluye el origen del WebView de Capacitor
   ('http://localhost' o 'https://localhost' sin puerto) además de los
   puertos de desarrollo local y del alias del emulador Android. */
const ALLOWED_ORIGINS = new Set(['http://localhost:3001', 'http://localhost:3000', 'http://localhost', 'https://localhost', 'http://127.0.0.1:3001', 'http://127.0.0.1:3000', 'http://127.0.0.1', 'http://10.0.2.2:3000', 'http://10.0.2.2:3001', 'null', 'file://']);
function corsOrigin(req) {
  const o = String(req && req.headers && req.headers.origin || '');
  return ALLOWED_ORIGINS.has(o) ? o : null;
}

const send = (res, status, body, headers = {}) => {
  const isObj = typeof body === 'object' && body !== null;
  const payload = isObj ? JSON.stringify(body) : String(body);
  const cors = corsOrigin(res && res.req);
  const base = {
    'Content-Type': isObj ? 'application/json; charset=utf-8' : 'text/plain; charset=utf-8',
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'DENY',
    'Referrer-Policy': 'same-origin',
  };
  if (cors) {
    base['Access-Control-Allow-Origin'] = cors;
    base['Access-Control-Allow-Credentials'] = 'true';
    base['Vary'] = 'Origin';
  }
  res.writeHead(status, Object.assign(base, headers));
  res.end(payload);
};
const sendJson = (res, status, obj, extraHeaders) => send(res, status, obj, Object.assign({ 'Cache-Control': 'no-store' }, extraHeaders || {}));

/* Validación estricta de registro */
const NAME_RX = /^[A-Za-záéíóúüñÁÉÍÓÚÜÑ][A-Za-záéíóúüñÁÉÍÓÚÜÑ .'\-]{1,59}$/;
const EMAIL_RX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const PHONE_RX = /^(\+51)?9\d{8}$/;                     // Perú: +51 opcional + 9 dígitos (empieza con 9)
const PLACA_RX = /^[A-Za-z]{3}-?\d{3}$/;                      // ABC-123
const LICENCIA_RX = /^[A-Za-z0-9]{6,12}$/;
const isEmail = (s) => EMAIL_RX.test(String(s || '').trim());
const cleanStr = (s, max = 200) => String(s == null ? '' : s).trim().slice(0, max);
const clamp = (n, min, max) => Math.min(max, Math.max(min, n));
const passwordOk = (p) => typeof p === 'string' && p.length >= 8 && /[A-Za-záéíóú]/i.test(p) && /\d/.test(p);
const normalizePhone = (p) => String(p || '').trim().replace(/[\s\-.()]/g, '');  // +51 912 345 678 → +51912345678
const normalizePlaca = (p) => String(p || '').trim().toUpperCase().replace(/[^A-Z0-9-]/g, '').replace(/^([A-Z]{3})-?(\d{3})$/, '$1-$2');

function haversineKm(a, b) {
  const R = 6371, toRad = (d) => (d * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat), dLng = toRad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}
const ROAD_FACTOR = 1.25;
const SERVICE_MULT = { estandar: 1.0, adaptado: 1.12, xl: 1.35 };
const BASE_FARE = 4.5, KM_RATE = 1.85, SERVICE_FEE = 1.5, SURGE_CAP = 2.5;

function quote(origen, destino, serviceType, surge) {
  const km = Math.round(haversineKm(origen, destino) * ROAD_FACTOR * 10) / 10;
  const durationMin = Math.round((km / 26) * 60 + 4);
  const mult = SERVICE_MULT[serviceType] || 1;
  const s = clamp(Number(surge) || 1, 1, SURGE_CAP);
  const distanciaImporte = Math.round(KM_RATE * km * 100) / 100;
  const subtotal = Math.round(((BASE_FARE + distanciaImporte) * mult) * 100) / 100;
  const total = Math.round((subtotal * s + SERVICE_FEE) * 100) / 100;
  return {
    distanciaKm: km, durationMin, surge: s, serviceType,
    desglose: { tarifaBase: BASE_FARE, tarifaDistancia: distanciaImporte, multiplicadorServicio: mult, subtotal, tarifaServicio: SERVICE_FEE, demanda: s, total },
  };
}

const rowLocation = (id) => db.prepare('SELECT * FROM locations WHERE id = ?').get(id) || null;
function publicUser(u) {
  if (!u) return null;
  const { pass_hash, salt, ...rest } = u;
  return Object.assign({}, rest, {
    verificado: !!rest.verificado,
    role: rest.role,
  });
}
const driverPublic = (d) => d ? (({ user_id, ...rest }) => Object.assign({}, rest, { adaptado: !!rest.adaptado }))(d) : null;

function tripPublic(t) {
  if (!t) return null;
  const origen = rowLocation(t.origen_id), destino = rowLocation(t.destino_id);
  const driver = t.driver_id ? db.prepare('SELECT * FROM drivers WHERE id = ?').get(t.driver_id) : null;
  const pasajero = db.prepare('SELECT id, nombres, apellidos, verificado FROM users WHERE id = ?').get(t.user_id) || null;
  const ageSec = Math.floor((Date.now() - new Date(t.created_at).getTime()) / 1000);
  let breakdown = null; try { breakdown = t.breakdown ? JSON.parse(t.breakdown) : null; } catch { breakdown = null; }
  let adaptado = null; try { adaptado = t.adaptado ? JSON.parse(t.adaptado) : null; } catch { adaptado = null; }
  return Object.assign({}, t, {
    status: t.status, ageSec,
    origen, destino,
    driver: driverPublic(driver),
    pasajero,
    counterfare: t.counterfare != null ? t.counterfare : null,
    countermsg: t.countermsg || null,
    distanceKm: t.distance_km, durationMin: t.duration_min,
    serviceType: t.service_type, paymentMethod: t.payment_method,
    origenId: t.origen_id, destinoId: t.destino_id,
    breakdown, adaptado,
    cancelMotivo: t.cancel_motivo,
    incident: !!t.incident,
    ratingComment: t.rating_comment,
    createdAt: t.created_at, completedAt: t.completed_at, driverId: t.driver_id, userId: t.user_id,
  });
}

/* --------------------------------- Auth ------------------------------------- */
const LOGIN_WINDOW_MS = 5 * 60 * 1000, LOGIN_MAX = 10;
const loginAttempts = new Map();

function userIdFromCookie(req) {
  const raw = String(req.headers.cookie || '');
  const m = raw.match(/(?:^|;\s*)gr_token=([a-f0-9]{64})(?:;|$)/i);
  if (!m) return null;
  const s = db.prepare('SELECT user_id FROM sessions WHERE token = ? AND expires_at > ?').get(m[1], Date.now());
  return s ? s.user_id : null;
}
function sessionCookie(token, maxAgeSec) {
  return `gr_token=${token}; HttpOnly; Path=/; SameSite=Strict; Max-Age=${maxAgeSec}`;
}

function createSession(userId) {
  const token = crypto.randomBytes(32).toString('hex');
  db.prepare('DELETE FROM sessions WHERE expires_at < ?').run(Date.now());
  db.prepare('INSERT INTO sessions (token, user_id, expires_at) VALUES (?,?,?)').run(token, userId, Date.now() + 7 * 86400000);
  return token;
}
function userFromRequest(req) {
  const h = req.headers['authorization'] || '';
  const m = h.match(/^Bearer\s+([a-f0-9]{64})$/i);
  if (m) {
    const s = db.prepare('SELECT user_id FROM sessions WHERE token = ? AND expires_at > ?').get(m[1], Date.now());
    if (s) return db.prepare('SELECT * FROM users WHERE id = ?').get(s.user_id) || null;
  }
  const uid = userIdFromCookie(req);
  if (uid) return db.prepare('SELECT * FROM users WHERE id = ?').get(uid) || null;
  return null;
}
function requireAuth(req, res, role) {
  const u = userFromRequest(req);
  if (!u) { sendJson(res, 401, { error: 'Debes iniciar sesión para acceder.' }); return null; }
  if (role && u.role !== role) { sendJson(res, 403, { error: 'No tienes permisos para esta acción.' }); return null; }
  return u;
}

/* ------------------------------ Enrutador ----------------------------------- */
const routes = [];
const addRoute = (method, pattern, handler) => {
  const keys = [];
  const rx = new RegExp('^' + pattern.split('/').map((seg) => {
    if (seg.startsWith(':')) { keys.push(seg.slice(1)); return '([^/]+)'; }
    return seg.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }).join('/') + '$');
  routes.push({ method, rx, keys, handler });
};

const readBody = (req) => new Promise((resolve, reject) => {
  let size = 0; const chunks = [];
  req.on('data', (c) => {
    size += c.length;
    if (size > BODY_LIMIT) { reject(new Error('Cuerpo demasiado grande')); req.destroy(); return; }
    chunks.push(c);
  });
  req.on('end', () => {
    if (!chunks.length) return resolve({});
    try { resolve(JSON.parse(Buffer.concat(chunks).toString('utf8'))); }
    catch { reject(new Error('JSON inválido')); }
  });
  req.on('error', reject);
});

/* ------------------------------- Endpoints ---------------------------------- */
addRoute('GET', '/api/health', async (req, res) => sendJson(res, 200, { ok: true, service: 'GoRide API', version: '2.0.0', db: 'sqlite' }));

addRoute('POST', '/api/auth/register', async (req, res, body) => {
  const role = body.role === 'conductor' ? 'conductor' : body.role === 'pasajero' ? 'pasajero' : null;
  if (!role) return sendJson(res, 400, { error: 'Rol inválido. Debe ser «pasajero» o «conductor».' });

  const nombres = cleanStr(body.nombres, 60), apellidos = cleanStr(body.apellidos, 60);
  const email = cleanStr(body.email, 120).toLowerCase(), telefono = normalizePhone(body.telefono);
  const password = String(body.password || '');

  // Formato de registro (client + server)
  if (!NAME_RX.test(nombres)) return sendJson(res, 400, { error: 'Nombres: solo letras y espacios (2–60 caracteres).' });
  if (!NAME_RX.test(apellidos)) return sendJson(res, 400, { error: 'Apellidos: solo letras y espacios (2–60 caracteres).' });
  if (!isEmail(email)) return sendJson(res, 400, { error: 'Correo electrónico inválido (ej. nombre@correo.com).' });
  if (!PHONE_RX.test(telefono)) return sendJson(res, 400, { error: 'Teléfono inválido. Formato: +51 9XXXXXXXX (9 dígitos, empieza con 9).' });
  if (!passwordOk(password)) return sendJson(res, 400, { error: 'Contraseña: mínimo 8 caracteres, con al menos una letra y un número.' });
  if (db.prepare('SELECT 1 FROM users WHERE email = ? COLLATE NOCASE').get(email)) {
    return sendJson(res, 409, { error: 'Ya existe una cuenta con ese correo.' });
  }

  const salt = crypto.randomBytes(16).toString('hex');
  const userId = 'u-' + crypto.randomBytes(6).toString('hex');

  if (role === 'conductor') {
    const licencia = cleanStr(body.licencia, 12).toUpperCase();
    const placa = normalizePlaca(body.placa);
    const carro = cleanStr(body.carro, 60);
    if (!LICENCIA_RX.test(licencia)) return sendJson(res, 400, { error: 'Licencia: 6–12 caracteres alfanuméricos (ej. Q06543217).' });
    if (!PLACA_RX.test(placa)) return sendJson(res, 400, { error: 'Placa: formato ABC-123 (3 letras, guion, 3 números).' });
    if (carro.length < 3) return sendJson(res, 400, { error: 'Vehículo: describe marca, modelo y color (mín. 3 caracteres).' });
    const hash = crypto.scryptSync(password, salt, 64).toString('hex');
    db.prepare('INSERT INTO users (id, role, nombres, apellidos, email, telefono, salt, pass_hash, licencia, placa, carro, verificado) VALUES (?,?,?,?,?,?,?,?,?,?,?,0)')
      .run(userId, role, nombres, apellidos, email, telefono, salt, hash, licencia, placa, carro);
    db.prepare('INSERT INTO drivers (id, user_id, nombre, rating, viajes, carro, placa, tipo, eta_min, adaptado, verificacion) VALUES (?,?,?,?,?,?,?,?,?,?,?)')
      .run('d-' + crypto.randomBytes(6).toString('hex'), userId, `${nombres} ${apellidos}`, 5.0, 0, carro, placa, 'estandar', 5, body.adaptado === true ? 1 : 0, 'pendiente');
    db.prepare('INSERT INTO driver_state (user_id, available) VALUES (?,1)').run(userId);
  } else {
    const hash = crypto.scryptSync(password, salt, 64).toString('hex');
    db.prepare('INSERT INTO users (id, role, nombres, apellidos, email, telefono, salt, pass_hash, verificado) VALUES (?,?,?,?,?,?,?,?,1)')
      .run(userId, role, nombres, apellidos, email, telefono, salt, hash);
  }

  const user = db.prepare('SELECT * FROM users WHERE id = ?').get(userId);
  const token = createSession(userId);
  sendJson(res, 201, { token, user: publicUser(user) }, { 'Set-Cookie': sessionCookie(token, 7 * 86400) });
});

addRoute('POST', '/api/auth/login', async (req, res, body) => {
  const ip = (req.socket.remoteAddress || 'unknown');
  const now = Date.now();
  const att = loginAttempts.get(ip);
  if (att && att.resetAt > now && att.count >= LOGIN_MAX) {
    return sendJson(res, 429, { error: 'Demasiados intentos. Espera unos minutos e inténtalo de nuevo.' });
  }
  const email = cleanStr(body.email, 120).toLowerCase();
  const password = String(body.password || '');
  const u = db.prepare('SELECT * FROM users WHERE email = ? COLLATE NOCASE').get(email);
  const ok = u && crypto.scryptSync(password, u.salt, 64).toString('hex') === u.pass_hash;
  if (!ok) {
    const cur = att && att.resetAt > now ? att : { count: 0, resetAt: now + LOGIN_WINDOW_MS };
    cur.count += 1; loginAttempts.set(ip, cur);
    return sendJson(res, 401, { error: 'Correo o contraseña incorrectos.' });
  }
  loginAttempts.delete(ip);
  const token = createSession(u.id);
  sendJson(res, 200, { token, user: publicUser(u) }, { 'Set-Cookie': sessionCookie(token, 7 * 86400) });
});

addRoute('POST', '/api/auth/logout', async (req, res) => {
  const h = req.headers['authorization'] || '';
  const m = h.match(/^Bearer\s+([a-f0-9]{64})$/i);
  if (m) db.prepare('DELETE FROM sessions WHERE token = ?').run(m[1]);
  const cookieToken = (String(req.headers.cookie || '').match(/(?:^|;\s*)gr_token=([a-f0-9]{64})/) || [])[1];
  if (cookieToken) db.prepare('DELETE FROM sessions WHERE token = ?').run(cookieToken);
  sendJson(res, 200, { ok: true }, { 'Set-Cookie': sessionCookie('', 0) });
});

addRoute('GET', '/api/auth/me', async (req, res) => {
  const u = requireAuth(req, res); if (!u) return;
  sendJson(res, 200, { user: publicUser(u) });
});

addRoute('GET', '/api/locations', async (req, res) => {
  sendJson(res, 200, { locations: db.prepare('SELECT * FROM locations ORDER BY nombre').all() });
});

// Registra un punto GPS del usuario como ubicación custom — el sistema puede
// usarlo como origen o destino real para el cálculo de tarifa y el recorrido.
addRoute('POST', '/api/locations/custom', async (req, res, body) => {
  const u = requireAuth(req, res); if (!u) return;
  const lat = Number(body.lat), lng = Number(body.lng);
  if (!Number.isFinite(lat) || Math.abs(lat) > 90) return sendJson(res, 400, { error: 'Latitud inválida.' });
  if (!Number.isFinite(lng) || Math.abs(lng) > 180) return sendJson(res, 400, { error: 'Longitud inválida.' });
  const label = cleanStr(body.label, 80) || `Lat ${lat.toFixed(5)}, Lng ${lng.toFixed(5)}`;
  const nombre = cleanStr(body.nombre || label, 80);
  const id = 'gps-' + crypto.randomBytes(5).toString('hex');
  db.prepare('INSERT INTO locations (id, nombre, direccion, lat, lng) VALUES (?,?,?,?,?)')
    .run(id, nombre, label, lat, lng);
  const loc = db.prepare('SELECT * FROM locations WHERE id = ?').get(id);
  sendJson(res, 201, { location: loc });
});

addRoute('POST', '/api/quote', async (req, res, body) => {
  const o = rowLocation(cleanStr(body.origenId, 40)), d = rowLocation(cleanStr(body.destinoId, 40));
  if (!o || !d) return sendJson(res, 400, { error: 'Origen o destino no válido.' });
  if (o.id === d.id) return sendJson(res, 400, { error: 'El origen y el destino no pueden ser el mismo punto.' });
  const serviceType = ['estandar', 'adaptado', 'xl'].includes(body.serviceType) ? body.serviceType : 'estandar';
  sendJson(res, 200, { origen: o, destino: d, quote: quote(o, d, serviceType, body.surge) });
});

addRoute('GET', '/api/drivers/nearby', async (req, res) => {
  sendJson(res, 200, { drivers: db.prepare("SELECT * FROM drivers WHERE verificacion = 'aprobada'").all().map(driverPublic) });
});

addRoute('POST', '/api/trips', async (req, res, body) => {
  const u = requireAuth(req, res, 'pasajero'); if (!u) return;
  const o = rowLocation(cleanStr(body.origenId, 40)), d = rowLocation(cleanStr(body.destinoId, 40));
  if (!o || !d) return sendJson(res, 400, { error: 'Origen o destino no válido.' });
  if (o.id === d.id) return sendJson(res, 400, { error: 'Elige un destino distinto al punto de partida.' });
  const serviceType = ['estandar', 'adaptado', 'xl'].includes(body.serviceType) ? body.serviceType : 'estandar';
  const paymentMethod = ['efectivo', 'tarjeta', 'yape'].includes(body.paymentMethod) ? body.paymentMethod : 'efectivo';
  const q = quote(o, d, serviceType, body.surge);

  // Asignación RN2: solo conductores VERIFICADOS por el admin (RN1)
  let candidates;
  if (serviceType === 'adaptado') candidates = db.prepare("SELECT * FROM drivers WHERE verificacion='aprobada' AND adaptado=1").all();
  else if (serviceType === 'xl') candidates = db.prepare("SELECT * FROM drivers WHERE verificacion='aprobada' AND tipo='xl'").all();
  else candidates = db.prepare("SELECT * FROM drivers WHERE verificacion='aprobada' AND tipo!='xl'").all();
  if (!candidates.length) return sendJson(res, 503, { error: 'No hay conductores verificados disponibles para este servicio. Intenta otro tipo o espera unos minutos.' });
  const driver = candidates.sort((a, b) => a.eta_min - b.eta_min)[0];

  const adaptado = serviceType === 'adaptado' ? JSON.stringify({
    dispositivo: cleanStr(body.adaptado && body.adaptado.dispositivo, 60) || 'Silla de ruedas',
    largoCm: clamp(Number(body.adaptado && body.adaptado.largoCm) || 100, 60, 200),
    anchoCm: clamp(Number(body.adaptado && body.adaptado.anchoCm) || 65, 40, 120),
    rampa: !!(body.adaptado && body.adaptado.rampa),
    asistencia: !!(body.adaptado && body.adaptado.asistencia),
  }) : null;

  const tripId = 't-' + crypto.randomBytes(5).toString('hex');
  db.prepare(`INSERT INTO trips (id, user_id, driver_id, origen_id, destino_id, service_type, payment_method, status, surge, base_fare, km_rate, distance_km, duration_min, fare, breakdown, adaptado, created_at)
              VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`)
    .run(tripId, u.id, driver.id, o.id, d.id, serviceType, paymentMethod, 'buscando', q.surge, BASE_FARE, KM_RATE,
         q.distanciaKm, q.durationMin, q.desglose.total, JSON.stringify(q.desglose), adaptado, new Date().toISOString());

  const trip = db.prepare('SELECT * FROM trips WHERE id = ?').get(tripId);
  sendJson(res, 201, { trip: tripPublic(trip) });
});

addRoute('GET', '/api/trips', async (req, res) => {
  const u = requireAuth(req, res); if (!u) return;
  let rows;
  if (u.role === 'pasajero') rows = db.prepare('SELECT * FROM trips WHERE user_id = ? ORDER BY created_at DESC LIMIT 200').all(u.id);
  else if (u.role === 'conductor') rows = db.prepare('SELECT t.* FROM trips t JOIN drivers d ON d.id = t.driver_id WHERE d.user_id = ? ORDER BY t.created_at DESC LIMIT 200').all(u.id);
  else rows = db.prepare('SELECT * FROM trips ORDER BY created_at DESC LIMIT 200').all(); // admin
  sendJson(res, 200, { trips: rows.map(tripPublic) });
});

addRoute('GET', '/api/trips/:id', async (req, res, _b, params) => {
  const u = requireAuth(req, res); if (!u) return;
  const t = db.prepare('SELECT * FROM trips WHERE id = ?').get(params.id);
  if (!t) return sendJson(res, 404, { error: 'Viaje no encontrado.' });
  const isDriver = t.driver_id && db.prepare('SELECT 1 FROM drivers WHERE id = ? AND user_id = ?').get(t.driver_id, u.id);
  if (u.role !== 'admin' && t.user_id !== u.id && !isDriver) return sendJson(res, 403, { error: 'Este viaje no te pertenece.' });
  sendJson(res, 200, { trip: tripPublic(t) });
});

addRoute('POST', '/api/driver/requests/:id/counter', async (req, res, body, params) => {
  const u = requireAuth(req, res, 'conductor'); if (!u) return;
  const d = db.prepare('SELECT * FROM drivers WHERE user_id = ?').get(u.id);
  if (!d) return sendJson(res, 404, { error: 'No tienes perfil de conductor.' });
  const t = db.prepare('SELECT * FROM trips WHERE id = ?').get(params.id);
  if (!t || t.driver_id !== d.id) return sendJson(res, 404, { error: 'Solicitud no encontrada para este conductor.' });
  if (t.status !== 'buscando') return sendJson(res, 409, { error: 'La solicitud ya no está abierta.' });

  const price = Math.round(Number(body.price) * 100) / 100;
  if (!Number.isFinite(price) || price < 5 || price > 500) {
    return sendJson(res, 400, { error: 'Monto inválido. Ingresa entre S/ 5 y S/ 500.' });
  }
  db.prepare('UPDATE trips SET counterfare = ?, countermsg = ? WHERE id = ?')
    .run(price, cleanStr(body.mensaje, 200) || null, t.id);
  const updated = db.prepare('SELECT * FROM trips WHERE id = ?').get(t.id);
  sendJson(res, 200, { trip: tripPublic(updated), mensaje: 'Oferta enviada al pasajero. Verá el monto antes de confirmar.' });
});

addRoute('POST', '/api/trips/:id/accept-offer', async (req, res, _b, params) => {
  const u = requireAuth(req, res); if (!u) return;
  const t = db.prepare('SELECT * FROM trips WHERE id = ?').get(params.id);
  if (!t || t.user_id !== u.id) return sendJson(res, 404, { error: 'Viaje no encontrado.' });
  if (!(t.counterfare && t.counterfare > 0)) return sendJson(res, 400, { error: 'No hay una oferta pendiente de tu conductor.' });
  if (t.status !== 'buscando') return sendJson(res, 409, { error: 'El viaje ya no está en búsqueda.' });
  const fare = Math.round(t.counterfare * 100) / 100;
  db.prepare("UPDATE trips SET fare = ?, status = 'aceptada', counterfare = NULL, countermsg = NULL, accepted_at = ? WHERE id = ?")
    .run(fare, new Date().toISOString(), t.id);
  const updated = db.prepare('SELECT * FROM trips WHERE id = ?').get(t.id);
  sendJson(res, 200, { trip: tripPublic(updated), mensaje: 'Oferta aceptada. Tu conductor está en camino.' });
});

addRoute('POST', '/api/trips/:id/reject-offer', async (req, res, _b, params) => {
  const u = requireAuth(req, res); if (!u) return;
  const t = db.prepare('SELECT * FROM trips WHERE id = ?').get(params.id);
  if (!t || t.user_id !== u.id) return sendJson(res, 404, { error: 'Viaje no encontrado.' });
  if (t.status !== 'buscando') return sendJson(res, 409, { error: 'El viaje ya no está en búsqueda.' });
  db.prepare('UPDATE trips SET counterfare = NULL, countermsg = NULL WHERE id = ?').run(t.id);
  const updated = db.prepare('SELECT * FROM trips WHERE id = ?').get(t.id);
  sendJson(res, 200, { trip: tripPublic(updated), mensaje: 'Oferta rechazada. Seguiremos buscando un conductor.' });
});

addRoute('POST', '/api/trips/:id/cancel', async (req, res, body, params) => {
  const u = requireAuth(req, res); if (!u) return;
  const t = db.prepare('SELECT * FROM trips WHERE id = ?').get(params.id);
  if (!t || t.user_id !== u.id) return sendJson(res, 404, { error: 'Viaje no encontrado.' });
  if (t.status === 'completado') return sendJson(res, 409, { error: 'El viaje ya fue completado.' });
  if (t.status === 'cancelado') return sendJson(res, 200, { trip: tripPublic(t), politica: 'El viaje ya estaba cancelado.' });
  db.prepare('UPDATE trips SET status = ?, cancel_motivo = ?, cancelled_at = ? WHERE id = ?')
    .run('cancelado', cleanStr(body.motivo, 140) || 'Cancelado por el pasajero', new Date().toISOString(), t.id);
  const updated = db.prepare('SELECT * FROM trips WHERE id = ?').get(t.id);
  const ageSec = Math.floor((Date.now() - new Date(t.created_at).getTime()) / 1000);
  const politica = ageSec <= 180
    ? 'Cancelación sin costo: estás dentro del periodo de tolerancia (3 minutos desde la asignación).'
    : 'Cancelación con cargo (RN3): el conductor ya estaba en ruta. Se aplicará una tarifa fija según la política.';
  sendJson(res, 200, { trip: tripPublic(updated), politica });
});

addRoute('POST', '/api/trips/:id/complete', async (req, res, _b, params) => {
  const u = requireAuth(req, res); if (!u) return;
  const t = db.prepare('SELECT * FROM trips WHERE id = ?').get(params.id);
  if (!t) return sendJson(res, 404, { error: 'Viaje no encontrado.' });
  const isDriver = t.driver_id && db.prepare('SELECT 1 FROM drivers WHERE id = ? AND user_id = ?').get(t.driver_id, u.id);
  if (u.role !== 'admin' && t.user_id !== u.id && !isDriver) return sendJson(res, 403, { error: 'Este viaje no te pertenece.' });
  if (t.status === 'cancelado') return sendJson(res, 409, { error: 'El viaje fue cancelado.' });
  db.prepare("UPDATE trips SET status = 'completado', completed_at = ? WHERE id = ?").run(new Date().toISOString(), t.id);
  if (t.driver_id) db.prepare('UPDATE drivers SET viajes = viajes + 1 WHERE id = ?').run(t.driver_id);
  const updated = db.prepare('SELECT * FROM trips WHERE id = ?').get(t.id);
  sendJson(res, 200, { trip: tripPublic(updated) });
});

addRoute('POST', '/api/trips/:id/rate', async (req, res, body, params) => {
  const u = requireAuth(req, res); if (!u) return;
  const t = db.prepare('SELECT * FROM trips WHERE id = ?').get(params.id);
  if (!t || t.user_id !== u.id) return sendJson(res, 404, { error: 'Viaje no encontrado.' });
  if (t.status !== 'completado') return sendJson(res, 409, { error: 'Solo puedes calificar viajes completados.' });
  const stars = clamp(Math.round(Number(body.stars) || 0), 1, 5);
  db.prepare('UPDATE trips SET rating = ?, rating_comment = ?, incident = ? WHERE id = ?')
    .run(stars, cleanStr(body.comment, 280), body.incident === true ? 1 : 0, t.id);
  const updated = db.prepare('SELECT * FROM trips WHERE id = ?').get(t.id);
  sendJson(res, 200, { trip: tripPublic(updated), referencia: 'Promedio mínimo exigido al conductor: 4.2 (RN10).' });
});

addRoute('GET', '/api/driver/summary', async (req, res) => {
  const u = requireAuth(req, res, 'conductor'); if (!u) return;
  const m = metrics;
  const drv = db.prepare('SELECT * FROM drivers WHERE user_id = ?').get(u.id);
  const avail = db.prepare('SELECT available FROM driver_state WHERE user_id = ?').get(u.id);
  const verification = drv ? drv.verificacion : 'pendiente';
  const week = m.semanal.reduce((a, d) => a + d.viajes, 0);
  const earnings = Math.round(m.semanal.reduce((a, d) => a + d.ganancia, 0) * 100) / 100;
  const today = m.semanal[m.semanal.length - 1];
  sendJson(res, 200, {
    disponibilidad: avail ? !!avail.available : true,
    hoy: { viajes: today.viajes, ganancia: today.ganancia, horasOnline: 6.5, tasaAceptacion: 92 },
    semana: { viajes: week, ganancia: earnings, promedioDiario: Math.round((earnings / 7) * 100) / 100 },
    rating: drv ? drv.rating : 4.9,
    rating30d: 4.8, viajesTotales: drv ? drv.viajes : 0,
    verificacion: {
      licencia: verification, soat: verification, identidad: verification,
      revisionTecnica: verification === 'aprobada' ? 'aprobada' : 'pendiente',
    },
    verificacionEstado: verification,
    semanal: m.semanal,
  });
});

addRoute('GET', '/api/driver/requests', async (req, res) => {
  const u = requireAuth(req, res, 'conductor'); if (!u) return;
  const d = db.prepare('SELECT * FROM drivers WHERE user_id = ?').get(u.id);
  if (!d) return sendJson(res, 404, { error: 'No tienes perfil de conductor.' });
  const rows = db.prepare("SELECT * FROM trips WHERE driver_id = ? AND status = 'buscando' ORDER BY created_at ASC LIMIT 20").all(d.id);
  const avail = db.prepare('SELECT available FROM driver_state WHERE user_id = ?').get(u.id);
  sendJson(res, 200, {
    requests: rows.map(tripPublic),
    disponibilidad: avail ? !!avail.available : true,
    verificacionEstado: d.verificacion,
  });
});

addRoute('POST', '/api/driver/requests/:id/accept', async (req, res, _b, params) => {
  const u = requireAuth(req, res, 'conductor'); if (!u) return;
  const d = db.prepare('SELECT * FROM drivers WHERE user_id = ?').get(u.id);
  if (!d) return sendJson(res, 404, { error: 'No tienes perfil de conductor.' });
  const t = db.prepare('SELECT * FROM trips WHERE id = ?').get(params.id);
  if (!t || t.driver_id !== d.id) return sendJson(res, 404, { error: 'Solicitud no encontrada para este conductor.' });
  if (t.status !== 'buscando') return sendJson(res, 409, { error: 'La solicitud ya fue atendida (aceptada por ti, rechazada o cancelada por el pasajero).' });
  db.prepare("UPDATE trips SET status = 'aceptada', accepted_at = ? WHERE id = ?").run(new Date().toISOString(), t.id);
  const updated = db.prepare('SELECT * FROM trips WHERE id = ?').get(t.id);
  sendJson(res, 200, { trip: tripPublic(updated), mensaje: 'Viaje aceptado. Dirígete al punto de recojo.' });
});

addRoute('POST', '/api/driver/requests/:id/decline', async (req, res, _b, params) => {
  const u = requireAuth(req, res, 'conductor'); if (!u) return;
  const d = db.prepare('SELECT * FROM drivers WHERE user_id = ?').get(u.id);
  if (!d) return sendJson(res, 404, { error: 'No tienes perfil de conductor.' });
  const t = db.prepare('SELECT * FROM trips WHERE id = ?').get(params.id);
  if (!t || t.driver_id !== d.id) return sendJson(res, 404, { error: 'Solicitud no encontrada para este conductor.' });
  if (t.status !== 'buscando') return sendJson(res, 409, { error: 'La solicitud ya no está disponible.' });

  // RN2: reasignar al siguiente conductor verificado idóneo (excluyendo a quien rechazó)
  let pool;
  if (t.service_type === 'adaptado') pool = db.prepare("SELECT * FROM drivers WHERE verificacion='aprobada' AND adaptado=1 AND id != ?").all(d.id);
  else if (t.service_type === 'xl') pool = db.prepare("SELECT * FROM drivers WHERE verificacion='aprobada' AND tipo='xl' AND id != ?").all(d.id);
  else pool = db.prepare("SELECT * FROM drivers WHERE verificacion='aprobada' AND tipo!='xl' AND id != ?").all(d.id);
  pool = pool.sort((a, b) => a.eta_min - b.eta_min);
  if (pool.length) {
    db.prepare("UPDATE trips SET driver_id = ? WHERE id = ?").run(pool[0].id, t.id);
    const updated = db.prepare('SELECT * FROM trips WHERE id = ?').get(t.id);
    return sendJson(res, 200, { trip: tripPublic(updated), reasignado: true, conductor: pool[0].nombre, mensaje: `Solicitud reasignada a ${pool[0].nombre} (ETA ${pool[0].eta_min} min).` });
  }
  // Nadie más disponible: el viaje queda en espera
  db.prepare('UPDATE trips SET driver_id = NULL WHERE id = ?').run(t.id);
  sendJson(res, 200, { trip: null, reasignado: false, mensaje: 'No hay más conductores disponibles. La solicitud quedó en espera del sistema.' });
});

addRoute('POST', '/api/driver/availability', async (req, res, body) => {
  const u = requireAuth(req, res, 'conductor'); if (!u) return;
  db.prepare('INSERT INTO driver_state (user_id, available) VALUES (?,?) ON CONFLICT(user_id) DO UPDATE SET available = excluded.available')
    .run(u.id, body.available !== false ? 1 : 0);
  const row = db.prepare('SELECT available FROM driver_state WHERE user_id = ?').get(u.id);
  sendJson(res, 200, { available: !!row.available });
});

/* ------------------------- Endpoints de administrador ------------------------ */
addRoute('GET', '/api/admin/overview', async (req, res) => {
  const u = requireAuth(req, res, 'admin'); if (!u) return;
  const q = (sql) => db.prepare(sql).get();
  const completados = q("SELECT COUNT(*) n FROM trips WHERE status='completado'").n;
  const cancelados = q("SELECT COUNT(*) n FROM trips WHERE status='cancelado'").n;
  const enCurso = q("SELECT COUNT(*) n FROM trips WHERE status IN ('buscando','aceptada','conductor_en_camino')").n;
  const gmv = q("SELECT COALESCE(SUM(fare),0) s FROM trips WHERE status='completado'").s;
  const avgRating = q("SELECT COALESCE(AVG(rating),0) a FROM trips WHERE rating IS NOT NULL").a;
  const incidencias = q("SELECT COUNT(*) n FROM trips WHERE incident=1").n;
  const pasajeros = q("SELECT COUNT(*) n FROM users WHERE role='pasajero'").n;
  const conductores = q('SELECT COUNT(*) n FROM drivers').n;
  const aprob = q("SELECT COUNT(*) n FROM drivers WHERE verificacion='aprobada'").n;
  const pend = q("SELECT COUNT(*) n FROM drivers WHERE verificacion='pendiente'").n;
  const totalTrips = q('SELECT COUNT(*) n FROM trips').n;
  // Serie diaria (últimos 14 días)
  const rows14 = db.prepare("SELECT date(created_at) d, COUNT(*) n, COALESCE(SUM(CASE WHEN status='completado' THEN fare END),0) rev FROM trips WHERE created_at >= date('now','-13 days') GROUP BY d").all();
  const byDay = new Map(rows14.map(r => [r.d, r]));
  const daily = [];
  for (let i = 13; i >= 0; i--) {
    const d = new Date(Date.now() - i * 86400000).toISOString().slice(0, 10);
    const r = byDay.get(d) || { n: 0, rev: 0 };
    daily.push({ dia: d.slice(5), viajes: r.n, ingresos: Math.round((r.rev || 0) * 20) / 100 });
  }
  const totalUsers = q('SELECT COUNT(*) n FROM users').n;
  sendJson(res, 200, {
    usuarios: { pasajeros, conductores, conductoresAprobados: aprob, conductoresPendientes: pend, total: totalUsers },
    viajes: { total: totalTrips, completados, cancelados, enCurso, tasaCompletado: totalTrips ? Math.round((completados / totalTrips) * 1000) / 10 : 0 },
    finanzas: {
      gmv: Math.round(gmv * 100) / 100,
      comisionGoride: Math.round(gmv * 0.2 * 100) / 100,
      ticketPromedio: completados ? Math.round((gmv / completados) * 100) / 100 : 0,
    },
    calidad: { ratingMedio: Math.round(avgRating * 10) / 10, incidencias, susMedia: metrics.susMedia, exitoGlobal: metrics.global.exitoGlobal },
    daily,
  });
});

addRoute('GET', '/api/admin/drivers', async (req, res) => {
  const u = requireAuth(req, res, 'admin'); if (!u) return;
  const rows = db.prepare(`SELECT d.*, u.email, u.telefono, u.created_at
                           FROM drivers d LEFT JOIN users u ON u.id = d.user_id
                           ORDER BY CASE d.verificacion WHEN 'pendiente' THEN 0 WHEN 'aprobada' THEN 1 ELSE 2 END, d.nombre`).all();
  sendJson(res, 200, { drivers: rows.map(driverPublic) });
});

addRoute('POST', '/api/admin/drivers/:id/verify', async (req, res, body, params) => {
  const u = requireAuth(req, res, 'admin'); if (!u) return;
  const action = body.action === 'aprobar' ? 'aprobada' : body.action === 'rechazar' ? 'rechazada' : null;
  if (!action) return sendJson(res, 400, { error: 'Acción inválida: usa «aprobar» o «rechazar».' });
  const d = db.prepare('SELECT * FROM drivers WHERE id = ?').get(params.id);
  if (!d) return sendJson(res, 404, { error: 'Conductor no encontrado.' });
  db.prepare('UPDATE drivers SET verificacion = ? WHERE id = ?').run(action, d.id);
  if (d.user_id) db.prepare('UPDATE users SET verificado = ? WHERE id = ?').run(action === 'aprobada' ? 1 : 0, d.user_id);
  const updated = db.prepare('SELECT * FROM drivers WHERE id = ?').get(d.id);
  sendJson(res, 200, { driver: driverPublic(updated), mensaje: action === 'aprobada' ? 'Conductor aprobado. Ya puede recibir solicitudes (RN1).' : 'Conductor rechazado. No recibirá solicitudes (RN1).' });
});

addRoute('GET', '/api/admin/users', async (req, res) => {
  const u = requireAuth(req, res, 'admin'); if (!u) return;
  const url = new URL(req.url, 'http://localhost');
  const role = cleanStr(url.searchParams.get('role'), 12);
  const q = cleanStr(url.searchParams.get('q'), 60).toLowerCase();
  let sql = `SELECT u.*, (SELECT COUNT(*) FROM trips WHERE user_id = u.id) AS totalViajes FROM users u`;
  const params = [];
  const conds = [];
  if (role) { conds.push('u.role = ?'); params.push(role); }
  if (q) { conds.push('(lower(u.email) LIKE ? OR lower(u.nombres) LIKE ? OR lower(u.apellidos) LIKE ?)'); params.push(`%${q}%`, `%${q}%`, `%${q}%`); }
  if (conds.length) sql += ' WHERE ' + conds.join(' AND ');
  sql += ' ORDER BY u.created_at DESC LIMIT 300';
  const rows = db.prepare(sql).all(...params);
  sendJson(res, 200, { users: rows.map(publicUser) });
});

addRoute('GET', '/api/admin/trips', async (req, res) => {
  const u = requireAuth(req, res, 'admin'); if (!u) return;
  const url = new URL(req.url, 'http://localhost');
  const status = cleanStr(url.searchParams.get('status'), 20);
  let sql = `SELECT t.*, u.nombres, u.apellidos, u.email FROM trips t JOIN users u ON u.id = t.user_id`;
  const params = [];
  if (status) { sql += ' WHERE t.status = ?'; params.push(status); }
  sql += ' ORDER BY t.created_at DESC LIMIT 100';
  const rows = db.prepare(sql).all(...params);
  sendJson(res, 200, { trips: rows.map(tripPublic) });
});

addRoute('GET', '/api/dashboard', async (req, res) => {
  const u = requireAuth(req, res, 'admin'); if (!u) return;
  sendJson(res, 200, { metrics });
});

/* ------------------------------ Archivos estáticos -------------------------- */
// Páginas exclusivas para administradores (importan cookie de sesión HttpOnly)
const ADMIN_PAGES = new Set(['/admin.html', '/dashboard.html', '/proyecto.html']);
function adminPageGate(req, res, pathname) {
  if (!ADMIN_PAGES.has(pathname)) return true;
  const uid = userIdFromCookie(req);
  if (uid) {
    const u = db.prepare("SELECT id FROM users WHERE id = ? AND role = 'admin'").get(uid);
    if (u) return true;
  }
  res.writeHead(302, { Location: '/login.html?next=' + encodeURIComponent(pathname.slice(1)), 'Cache-Control': 'no-store' });
  res.end();
  return false;
}

function serveStatic(req, res, pathname) {
  let rel = decodeURIComponent(pathname);
  if (rel === '/') rel = '/index.html';
  if (!adminPageGate(req, res, rel)) return;
  const filePath = path.normalize(path.join(ROOT, rel));
  if (!filePath.startsWith(ROOT)) return send(res, 403, 'Acceso denegado');
  const relFromRoot = path.relative(ROOT, filePath).replace(/\\/g, '/');
  if (relFromRoot.startsWith('backend/')) return send(res, 403, 'Acceso denegado');
  fs.stat(filePath, (err, st) => {
    if (err || !st.isFile()) return send(res, 404, 'Recurso no encontrado');
    const ext = path.extname(filePath).toLowerCase();
    const type = MIME[ext] || 'application/octet-stream';
    res.writeHead(200, {
      'Content-Type': type, 'X-Content-Type-Options': 'nosniff',
      'Cache-Control': (ext === '.html' || ext === '.css' || ext === '.js') ? 'no-cache' : 'public, max-age=3600',
      'Content-Security-Policy': "default-src 'self'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com https://unpkg.com; font-src 'self' https://fonts.gstatic.com; img-src 'self' data: https://maps.gstatic.com https://*.google.com https://*.ggpht.com https://*.tile.openstreetmap.org; script-src 'self' https://unpkg.com; connect-src 'self' https://maps.googleapis.com https://nominatim.openstreetmap.org https://router.project-osrm.org; frame-src https://www.google.com/maps",
    });
    fs.createReadStream(filePath).pipe(res);
  });
}

/* --------------------------------- Servidor --------------------------------- */
const server = http.createServer(async (req, res) => {
  // CORS preflight para la app móvil (localhost:3001) y el mismo origen
  if (req.method === 'OPTIONS') {
    const cors = corsOrigin(req);
    if (cors) {
      res.writeHead(204, {
        'Access-Control-Allow-Origin': cors,
        'Access-Control-Allow-Methods': 'GET, POST, PATCH, OPTIONS',
        'Access-Control-Allow-Headers': 'Authorization, Content-Type',
        'Access-Control-Allow-Credentials': 'true',
        'Access-Control-Max-Age': '86400',
        'Vary': 'Origin',
      });
      return res.end();
    }
    return send(res, 405, 'Método no permitido');
  }
  const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
  const pathname = url.pathname;

  if (pathname.startsWith('/api/')) {
    const route = routes.find((r) => r.method === req.method && r.rx.test(pathname));
    if (!route) return sendJson(res, 404, { error: 'Ruta no encontrada.' });
    try {
      const body = ['POST', 'PUT', 'PATCH'].includes(req.method) ? await readBody(req) : {};
      const m = pathname.match(route.rx);
      const params = {};
      route.keys.forEach((k, i) => { params[k] = decodeURIComponent(m[i + 1]); });
      return await route.handler(req, res, body, params);
    } catch (e) {
      return sendJson(res, 400, { error: e.message || 'Solicitud inválida.' });
    }
  }
  if (req.method !== 'GET' && req.method !== 'HEAD') return send(res, 405, 'Método no permitido');
  serveStatic(req, res, pathname);
});

server.listen(PORT, () => {
  console.log(`GoRide · servidor listo en http://localhost:${PORT}`);
  console.log('DB: SQLite (backend/data/goride.db)');
  console.log('Cuentas demo → pasajero@goride.com · conductor@goride.com · admin@goride.com  (contraseña: goride123)');
});
