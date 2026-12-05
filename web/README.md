# GoRide · Aplicación web (Front + Back)

**Grupo 5 · Interacción Humano Computador · Universidad Privada del Norte — Lima, 2026**

Sitio web completo de GoRide (transporte privado) según el informe del curso:
11 pantallas del prototipo (PC 9–11), dashboard de evaluación de usabilidad con gráficas (PC 10 y 12),
evidencias de responsividad y accesibilidad (PC 13), resumen navegable del informe,
**tres roles con interacciones distintas** (pasajero · conductor · **administrador**) y
**base de datos SQLite real**.

## Cómo ejecutarlo

Requisito: **Node.js 24** (usa `node:sqlite`, sin dependencias ni npm install).

```bash
cd GoRide
node backend/server.js
# → GoRide · servidor listo en http://localhost:3000
```

Abrir **http://localhost:3000**. Si el puerto 3000 está ocupado: `PORT=3100 node backend/server.js`.

### Cuentas de demostración

| Rol | Correo | Qué puede hacer | Contraseña |
|---|---|---|---|
| **Pasajero** | `pasajero@goride.com` | Solicitar viaje, tarifa real por distancia, seguimiento, historial, recibo, calificación | `goride123` |
| **Conductor** | `conductor@goride.com` | Panel del conductor: disponibilidad, solicitudes entrantes con destino y ganancia visibles, desempeño | `goride123` |
| **Administrador** | `admin@goride.com` | Verificación RN1 (aprobar/rechazar conductores), métricas globales, usuarios y viajes de toda la plataforma, comisiones | `goride123` |

> En `login.html` hay botones de autocompletado para las tres cuentas.

## Estructura

```
GoRide/
├── index.html               # Landing (Figura 1) + demo interactiva de teléfono
├── login.html               # Figura 2 · Inicio de sesión (+ admin)
├── registro.html            # Figura 3 · Registro de pasajero (F1) · formato validado
├── registro-conductor.html  # Figura 10 · Alta de conductor con verificación RN1
├── inicio.html              # Figura 4 · Inicio del pasajero (F3–F6)
├── viaje-configurar.html    # Figura 5 · Ruta + cotización real · toggle Mapa SVG / Google Maps
├── viaje-confirmar.html     # Figura 6 · Resumen y tarifa desglosada (RN5, RN3)
├── buscando-conductor.html  # Figura 7 · Búsqueda con radar animado (RN2, F4)
├── seguimiento.html         # Figura 8 · Mapa animado, ETA, compartir/emergencia/contacto
├── historial.html           # Figura 9 · Historial, recibos y calificación (F10, RN10)
├── panel-conductor.html     # Figura 11 · Disponibilidad, solicitudes, desempeño (RN1, RN10)
├── admin.html               # ★ Panel de administración (rol admin)
├── dashboard.html           # PC 12 · Dashboard de usabilidad con 6 gráficas SVG
├── proyecto.html            # Resumen navegable del informe (PC 2–13)
├── css/styles.css           # Diseño responsive propio + alto contraste + accesibilidad
├── js/                      # Vanilla JS: api.js, common.js (navbar/stepper/a11y), charts.js, map.js…
└── backend/
    ├── server.js            # API REST + servidor de estáticos (Node puro, cero dependencias)
    ├── db.js                # Capa SQLite (node:sqlite): esquema, siembra y conexión
    ├── metrics.js           # Estudio de usabilidad (PC 10) — datos simulados del informe
    └── data/goride.db       # Base de datos real (se crea y siembra al primer arranque)
```

## Tres roles, tres experiencias

| | **Pasajero** | **Conductor** | **Administrador** |
|---|---|---|---|
| Registro | correo/teléfono verificados por SMS (F1) | datos + vehículo + licencia + SOAT (F2) | cuenta seed `admin@goride.com` |
| Asignación | el sistema asigna por disponibilidad, proximidad, ETA y rating **solo entre conductores aprobados por el admin** (RN1, RN2) | recibe solicitudes solo tras verificación | aprueba o rechaza conductores (RN1) |
| Panel | inicio, ruta, ETA, seguimiento, historial | disponibilidad, solicitudes, ganancias, checklist de documentos | métricas (GMV, comisión 20 %, rating), usuarios, viajes, conductores |
| Permisos | sus propios viajes | los viajes asignados a él | toda la plataforma |

El ciclo completo funciona así: **un nuevo conductor se registra → queda «pendiente» → el admin lo aprueba en Admin → el conductor puede conectarse y recibe viajes**. Sin aprobación no hay asignación posible (verificado en `server.js`, candidatos `verificacion='aprobada'`).

## Validación de registro (cliente **y** servidor)

El servidor es la autoridad; el cliente muestra errores por campo en vivo. Ambos aplican las mismas reglas:

| Campo | Formato exigido |
|---|---|
| Nombres / Apellidos | Solo letras y espacios, 2–60 caracteres (`Pérez`, `María José`) |
| Correo | `nombre@correo.com` (regex estándar) |
| Teléfono | `+51 9XXXXXXXX` — +51 opcional, 9 dígitos empezando con 9 |
| Contraseña | Mínimo 8 caracteres, con al menos una letra y un número |
| Confirmar contraseña | Debe coincidir |
| Placa | `ABC-123` (3 letras, guion, 3 números) — se auto-formatea |
| Licencia | 6–12 caracteres alfanuméricos (ej. `Q06543217`) |
| Vehículo | Mínimo 3 caracteres (ej. `Toyota Yaris · Gris`) |

## API REST (backend)

| Método | Ruta | Acceso | Descripción |
|---|---|---|---|
| GET | `/api/health` | público | Estado (`{ ok, db: "sqlite" }`) |
| POST | `/api/auth/register` · `/login` · `/logout` | público | Registro con formato estricto / login (rate-limit 10/5 min) |
| GET | `/api/auth/me` | autenticado | Usuario de la sesión (Bearer token, 7 días) |
| GET | `/api/locations` | público | Ubicaciones de Lima |
| POST | `/api/quote` | público | Tarifa desglosada: base + km + servicio + demanda (tope ×2.5, RN5) |
| POST | `/api/trips` | pasajero | Crear viaje (asignación RN2 entre conductores **aprobados**, RN1) |
| GET | `/api/trips` · `/api/trips/:id` | propio/admin | Historial y detalle persistidos en SQLite |
| POST | `/api/trips/:id/cancel` · `/complete` · `/rate` | pasajero | Ciclo de vida (RN3, RN10) |
| GET | `/api/driver/summary` · POST `/api/driver/availability` | conductor | Panel del conductor (RN1 estado real de verificación) |
| GET | `/api/driver/requests` | conductor | Solicitudes reales asignadas a este conductor (tiempo real, polling 2.5 s) |
| POST | `/api/driver/requests/:id/accept` · `/decline` · `/counter` | conductor | Aceptar / rechazar (reasigna RN2) / **cambiar oferta** con mensaje para el pasajero |
| POST | `/api/trips/:id/accept-offer` · `/reject-offer` | pasajero | El pasajero acepta o rechaza la contraoferta del conductor |
| GET | `/api/admin/overview` | **admin** | KPIs: usuarios, viajes, GMV, comisión 20 %, serie diaria 14 días |
| GET | `/api/admin/drivers` | **admin** | Conductores con estado de verificación (pendientes primero) |
| POST | `/api/admin/drivers/:id/verify` | **admin** | `{ action: "aprobar" \| "rechazar" }` — aprobación RN1 |
| GET | `/api/admin/users` · `/api/admin/trips` | **admin** | Listado global de usuarios y viajes (con filtros) |
| GET | `/api/dashboard` | **admin** | Métricas del estudio de usabilidad (PC 10) |

## Consultar la base de datos

```bash
node -e "const {DatabaseSync}=require('node:sqlite');const db=new DatabaseSync('backend/data/goride.db');console.log(db.prepare('SELECT nombres, role FROM users').all());"
```

O abre `backend/data/goride.db` con cualquier cliente SQLite (DB Browser for SQLite, etc.).

## Gráficas (sin librerías externas)

`js/charts.js` genera gráficas SVG accesibles (`role="img"` + tabla `.sr-only` equivalente): éxito por tarea, tiempo, SUS, errores, completadas (dona), gasto por viaje y serie diaria del admin. Datos del estudio (PC 10, **simulados** según el informe) servidos por `GET /api/dashboard`.

## Sesiones: pública, usuario, admin

| | **Pública (sin usuario)** | **Pasajero** | **Conductor** | **Administrador** |
|---|---|---|---|---|
| Inicio (index.html) | **Solo presentación**: Inicio + Cómo funciona + botones «Iniciar sesión» / «Crear cuenta». Sin secciones de app. | Landing completa con accesos a la app («Ir a mi inicio →») | Landing completa (su inicio → Panel conductor) | Landing completa (su inicio → Admin) |
| Navbar | Inicio · Cómo funciona + **Iniciar sesión / Crear cuenta** | Inicio · Viajar · Mis viajes · El proyecto | Inicio · Mis viajes · El proyecto · **Panel conductor** | El proyecto · **Admin · Dashboard** |
| Viajar / viaje | ↗ redirige a login | ✅ | ❌ (redirige a su panel) | ❌ |
| Admin / Dashboard | ❌ | ❌ | ❌ | ✅ |

> Tras iniciar sesión, la app se divide según el rol: **pasajero** (flujo de viaje), **conductor** (panel de solicitudes), **administrador** (verificación RN1 + métricas + comisiones).

## Google Maps en «Selección de ruta»

La app usa **Google Maps** como mapa principal. Hay dos modos según tu clave de Google Cloud:

1. **Con API Key (interactivo pleno)**: pega tu clave en `js/gmaps-config.js` → `window.GORIDE_GMAPS_KEY = 'AIzaSy...'` y **toca el mapa para fijar el destino** (se ajusta al punto habilitado más cercano, RN9), con marcadores A/B y ruta real. Cómo obtenerla gratis (~5 min): `console.cloud.google.com` → APIs y servicios → Biblioteca → habilitar **Maps JavaScript API** → Credenciales → Crear clave. Restricción recomendada: referrers HTTP → `localhost:3000/*`.
2. **Sin API Key (respaldo)**: la página embebe el Google Maps clásico (`maps?output=embed`) — puedes ver y explorar la ruta con normalidad, pero no puede capturar toques (limitación del iframe sin clave, no de la app). El aviso se muestra en pantalla.

> El resto de pantallas (inicio, seguimiento, confirmación) mantienen el mapa SVG propio animado (funciona offline). Si consigues la clave o prefieres Google Maps en todas, es un ajuste menor: la integración ya está lista en `js/gmaps.js`.

## Accesibilidad (PC 13)

- Enlace «Saltar al contenido», navegación por teclado, foco visible
- Alto contraste (botón superior) y A− / A / A+ (barra flotante) con memoria en `localStorage`
- Etiquetas ARIA, `aria-live` en estados dinámicos, tablas equivalentes bajo cada gráfica
- «GoRide Adaptado»: servicio con rampa y datos de asistencia (silla, dimensiones)

## Funcionalidades del producto (además de las 11 pantallas)

- **Solicitudes reales en tiempo real**: el panel del conductor recibe el viaje apenas el pasajero lo confirma (polling, no simulación). Aceptar / Rechazar con **reasignación automática RN2** al siguiente conductor verificado.
- **Cambiar oferta**: el conductor propone otro monto (con mensaje) antes de aceptar; el pasajero la ve en su pantalla como un aviso destacado con Aceptar/Rechazar, y decide.
- **Geolocalización real**: el botón de ubicación en el inicio usa el GPS del navegador + dirección por reverse geocoding (OpenStreetMap Nominatim), con estado de «permiso denegado» profesional y fallback a la sede UPN.
- **Red UPN en Lima**: el origen/destino incluye las sedes de UPN: Los Olivos (Norte), Breña, Ate y Chorrillos. Disponibles también como `locations` en la API.
- **Panel admin en vivo**: KPIs, conductores y viajes se refrescan solos cada 5 s; botónes para **exportar CSV** de todos los viajes (con comisión calculada).
- **Mapas**: Google Maps embebido en Selección de ruta (tocar para fijar destino con API Key en `js/gmaps-config.js`) y mapa SVG propio offline en el resto de páginas.

## Separación pública / usuario / administrador

- **Público** (sin sesión): landing, login, registros, informe (`proyecto.html`).
- **Usuario autenticado**: flujo de viaje, historial, panel del conductor (rol conductor).
- **Administrador** (rol admin): `admin.html` y `dashboard.html` — la página y el endpoint `/api/dashboard` exigen sesión de administrador; el navbar y el footer ocultan los enlaces de admin/Dashboard a quien no lo es.

## Notas del informe aplicadas

- Los wireframes (PC 9/PC 11) son páginas funcionales; el testeo (PC 10) y el SUS **son simulados**, como indica el propio informe, y el dashboard lo advierte.
- Google Maps: en `viaje-configurar.html` hay un conmutador **Mapa GoRide (SVG, offline)** / **Google Maps (embed con indicaciones, requiere internet)**.

## 🔗 Enlaces de entrega

| Documento / Enlace | Descripción |
|---|---|
| **Presentación (Canva)** | [https://canva.link/x9exxspe58r3b75](https://canva.link/x9exxspe58r3b75) — Exposición con Elevator Pitch, demo y resultados |
| **Informe de Medición PC 10** | `../informe/EF_Informe_Medicion_IHUCOM.docx` — Testeo usabilidad completo |
| **Dashboard interactivo** | `/dashboard.html` (solo admin) — 6 gráficas SVG con métricas |
| **Repositorio GitHub** | [github.com/FabricioIV/Interaccion-Humano-Computador](https://github.com/FabricioIV/Interaccion-Humano-Computador) |
