/**
 * GoRide · Capa de base de datos (SQLite real vía node:sqlite, sin dependencias)
 * Archivo: backend/data/goride.db — se crea y siembra en el primer arranque.
 *
 * Tablas: users, drivers, locations, trips, sessions, driver_state
 */
'use strict';
const { DatabaseSync } = require('node:sqlite');
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');

const DATA_DIR = path.join(__dirname, 'data');
const DB_FILE = process.env.GORIDE_DB || path.join(DATA_DIR, 'goride.db');

const hashPassword = (password, salt) => crypto.scryptSync(String(password), String(salt), 64).toString('hex');
const newSalt = () => crypto.randomBytes(16).toString('hex');

const SCHEMA = `
PRAGMA journal_mode = WAL;
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS users (
  id          TEXT PRIMARY KEY,
  role        TEXT NOT NULL CHECK (role IN ('pasajero','conductor','admin')),
  nombres     TEXT NOT NULL,
  apellidos   TEXT NOT NULL,
  email       TEXT NOT NULL UNIQUE COLLATE NOCASE,
  telefono    TEXT NOT NULL,
  salt        TEXT NOT NULL,
  pass_hash   TEXT NOT NULL,
  verificado  INTEGER NOT NULL DEFAULT 0,
  licencia    TEXT,
  placa       TEXT,
  carro       TEXT,
  created_at  TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS drivers (
  id             TEXT PRIMARY KEY,
  user_id        TEXT UNIQUE REFERENCES users(id) ON DELETE SET NULL,
  nombre         TEXT NOT NULL,
  rating         REAL NOT NULL DEFAULT 5.0,
  viajes         INTEGER NOT NULL DEFAULT 0,
  carro          TEXT NOT NULL,
  placa          TEXT NOT NULL,
  tipo           TEXT NOT NULL DEFAULT 'estandar',
  eta_min        INTEGER NOT NULL DEFAULT 5,
  adaptado       INTEGER NOT NULL DEFAULT 0,
  verificacion   TEXT NOT NULL DEFAULT 'pendiente' CHECK (verificacion IN ('pendiente','aprobada','rechazada'))
);

CREATE TABLE IF NOT EXISTS locations (
  id         TEXT PRIMARY KEY,
  nombre     TEXT NOT NULL,
  direccion  TEXT NOT NULL,
  lat        REAL NOT NULL,
  lng        REAL NOT NULL
);

CREATE TABLE IF NOT EXISTS trips (
  id              TEXT PRIMARY KEY,
  user_id         TEXT NOT NULL REFERENCES users(id),
  driver_id       TEXT REFERENCES drivers(id),
  origen_id       TEXT NOT NULL REFERENCES locations(id),
  destino_id      TEXT NOT NULL REFERENCES locations(id),
  service_type    TEXT NOT NULL DEFAULT 'estandar',
  payment_method  TEXT NOT NULL DEFAULT 'efectivo',
  status          TEXT NOT NULL DEFAULT 'buscando',
  surge           REAL NOT NULL DEFAULT 1.0,
  base_fare       REAL NOT NULL DEFAULT 4.5,
  km_rate         REAL NOT NULL DEFAULT 1.85,
  distance_km     REAL,
  duration_min    INTEGER,
  fare            REAL,
  breakdown       TEXT,
  adaptado        TEXT,
  cancel_motivo   TEXT,
  cancelled_at    TEXT,
  created_at      TEXT NOT NULL DEFAULT (datetime('now')),
  completed_at    TEXT,
  rating          INTEGER,
  rating_comment  TEXT,
  incident        INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS idx_trips_user ON trips(user_id);
CREATE INDEX IF NOT EXISTS idx_trips_created ON trips(created_at);

CREATE TABLE IF NOT EXISTS sessions (
  token       TEXT PRIMARY KEY,
  user_id     TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at  INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS driver_state (
  user_id    TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  available  INTEGER NOT NULL DEFAULT 1
);
`;

const seedLocations = [
  ['upn-oli', 'UPN · Sede Los Olivos (Norte)', 'Av. Alfredo Mendiola 3047, Los Olivos', -11.9639, -77.0703],
  ['upn-brena', 'UPN · Sede Breña', 'Av. 9 de Diciembre 1636, Breña', -12.0577, -77.0460],
  ['upn-ate', 'UPN · Sede Ate', 'Av. H. A. José Mendoza 101, Ate', -12.0300, -76.9200],
  ['upn-chorrillos', 'UPN · Sede Chorrillos', 'Av. Guardia Peruana 890, Chorrillos', -12.1739, -77.0200],
  ['cp-lima', 'Centro de prácticas', 'Jr. Ucayali 258, Cercado de Lima', -12.0476, -77.0335],
  ['jorge-chavez', 'Aeropuerto Internacional Jorge Chávez', 'Av. Elmer Faucett s/n, Callao', -12.0219, -77.1143],
  ['miraflores', 'Miraflores · Av. Pardo 450', 'Av. José Larco 450, Miraflores', -12.1215, -77.0297],
  ['san-borja', 'Av. Javier Prado Este 2465', 'Av. Javier Prado Este 2465, San Borja', -12.0870, -77.0020],
  ['san-isidro', 'San Isidro · República de Panamá', 'Av. República de Panamá 3716, San Isidro', -12.0980, -77.0360],
  ['san-miguel', 'S. Miguel · Plaza San Miguel', 'Av. La Marina 2355, San Miguel', -12.0780, -77.0820],
  ['lince', 'Lince · Av. Arequipa', 'Av. Arequipa 2577, Lince', -12.0825, -77.0360],
  ['callao', 'Callao · Plaza Grau', 'Jr. Constitución 550, Callao', -12.0550, -77.1180],
  ['surco', 'Santiago de Surco · Av. Primavera', 'Av. Primavera 950, Surco', -12.1160, -76.9900],
];

function seed(db) {
  const now = Date.now();
  const day = 86400000;
  const iso = (ms) => new Date(ms).toISOString();
  const insUser = db.prepare('INSERT INTO users (id, role, nombres, apellidos, email, telefono, salt, pass_hash, verificado, licencia, placa, carro, created_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)');
  const insDriver = db.prepare('INSERT INTO drivers (id, user_id, nombre, rating, viajes, carro, placa, tipo, eta_min, adaptado, verificacion) VALUES (?,?,?,?,?,?,?,?,?,?,?)');
  const insTrip = db.prepare(`INSERT INTO trips (id, user_id, driver_id, origen_id, destino_id, service_type, payment_method, status, surge, base_fare, km_rate, distance_km, duration_min, fare, breakdown, adaptado, created_at, completed_at, rating, rating_comment)
                              VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`);
  const insState = db.prepare('INSERT INTO driver_state (user_id, available) VALUES (?,1)');

  const saltP = newSalt(), saltC = newSalt(), saltA = newSalt();
  insUser.run('u-pasajero', 'pasajero', 'Fabricio', 'Inca Vásquez', 'pasajero@goride.com', '+51 987 654 321', saltP, hashPassword('goride123', saltP), 1, null, null, null, '2026-09-02T10:00:00.000Z');
  insUser.run('u-conductor', 'conductor', 'José', 'López', 'conductor@goride.com', '+51 999 888 777', saltC, hashPassword('goride123', saltC), 1, 'Q06543217', 'ABC-123', 'Auto gris', '2026-08-15T09:30:00.000Z');
  insUser.run('u-admin', 'admin', 'Admin', 'GoRide', 'admin@goride.com', '+51 900 111 222', saltA, hashPassword('goride123', saltA), 1, null, null, null, '2026-07-01T08:00:00.000Z');

  insDriver.run('d1', 'u-conductor', 'José López', 4.9, 1240, 'Auto gris', 'ABC-123', 'estandar', 4, 0, 'aprobada');
  insDriver.run('d2', null, 'María Fernández', 4.8, 980, 'Sedán negro', 'DEF-456', 'estandar', 6, 1, 'aprobada');
  insDriver.run('d3', null, 'Carlos Ramírez', 4.7, 1530, 'Hatchback rojo', 'GHI-789', 'xl', 7, 0, 'aprobada');
  // Un conductor en revisión para demostrar el flujo del panel admin (RN1)
  insDriver.run('d4', null, 'Luis Mendoza', 5.0, 12, 'Toyota Yaris · Azul', 'JKL-321', 'estandar', 9, 0, 'pendiente');

  const mk = (id, daysAgo, oId, dId, opts) => Object.assign({
    id, daysAgo, oId, dId,
    service_type: 'estandar', payment_method: 'efectivo', status: 'completado', surge: 1,
    base_fare: 4.5, km_rate: 1.85, distance_km: 7.4, duration_min: 24, fare: 18.2,
    breakdown: null, adaptado: null, rating: null, rating_comment: null,
  }, opts);
  const tripsSeed = [
    mk('t-1001', 1, 'upn-oli', 'cp-lima', { payment_method: 'yape', rating: 5, rating_comment: 'Rápido y seguro', distance_km: 7.4, duration_min: 24, fare: 18.2, surge: 1 }),
    mk('t-1002', 3, 'cp-lima', 'upn-oli', { service_type: 'adaptado', payment_method: 'yape', rating: 5, rating_comment: 'Vehículo con rampa, excelente', distance_km: 7.4, duration_min: 27, fare: 20.02, adaptado: JSON.stringify({ dispositivo: 'Silla de ruedas manual', largoCm: 110, anchoCm: 68, rampa: true, asistencia: true }) }),
    mk('t-1003', 5, 'upn-oli', 'miraflores', { payment_method: 'tarjeta', rating: 4, rating_comment: 'Buen viaje', distance_km: 17.8, duration_min: 38, fare: 37.43 }),
    mk('t-1004', 8, 'lince', 'san-isidro', { payment_method: 'efectivo', rating: 4, distance_km: 5.1, duration_min: 15, fare: 13.94 }),
    mk('t-1005', 12, 'upn-oli', 'jorge-chavez', { payment_method: 'tarjeta', status: 'cancelado', distance_km: 9.6, duration_min: 21, fare: 0 }),
    mk('t-1006', 15, 'san-miguel', 'upn-oli', { service_type: 'xl', payment_method: 'yape', rating: 5, rating_comment: 'Muy cómodo', distance_km: 11.2, duration_min: 29, fare: 31.17 }),
  ];
  tripsSeed.forEach(t => insTrip.run(
    t.id, 'u-pasajero', 'd1', t.oId, t.dId,
    t.service_type, t.payment_method, t.status, t.surge, t.base_fare, t.km_rate,
    t.distance_km ?? null, t.duration_min ?? null, t.fare ?? null, t.breakdown ?? null,
    t.adaptado ?? null, iso(now - t.daysAgo * day),
    t.status === 'completado' ? iso(now - t.daysAgo * day + 22 * 60000) : null,
    t.rating ?? null, t.rating_comment ?? null
  ));

  insState.run('u-conductor');
}

function init() {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  const isNew = !fs.existsSync(DB_FILE);
  const db = new DatabaseSync(DB_FILE);
  db.exec(SCHEMA);
  // Migraciones tolerantes para bases de datos ya creadas
  const cols = db.prepare("PRAGMA table_info(trips)").all().map(r => r.name);
  if (!cols.includes('accepted_at')) db.exec('ALTER TABLE trips ADD COLUMN accepted_at TEXT');
  if (!cols.includes('counterfare')) db.exec('ALTER TABLE trips ADD COLUMN counterfare REAL');
  if (!cols.includes('countermsg')) db.exec('ALTER TABLE trips ADD COLUMN countermsg TEXT');
  // Sincronizar ubicaciones: UPSERT (renombra/mueve sin borrar datos) y retirar sedes descontinuadas
  try { db.prepare("DELETE FROM locations WHERE id IN ('upn-oeste','upn-este','upn-sur') AND NOT EXISTS (SELECT 1 FROM trips WHERE origen_id = locations.id OR destino_id = locations.id)").run(); } catch (e) { console.warn('[db] no se pudieron retirar sedes obsoletas:', e.message); }
  const insLoc = db.prepare(`INSERT INTO locations (id, nombre, direccion, lat, lng) VALUES (?,?,?,?,?)
                             ON CONFLICT(id) DO UPDATE SET nombre=excluded.nombre, direccion=excluded.direccion, lat=excluded.lat, lng=excluded.lng`);
  seedLocations.forEach(l => insLoc.run(...l));
  const count = db.prepare('SELECT COUNT(*) AS n FROM users').get().n;
  if (count === 0) seed(db);
  return db;
}

module.exports = { init, hashPassword, newSalt, DB_FILE };
