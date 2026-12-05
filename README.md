# PROYECTO_IHC — GoRide · Grupo 5 · Interacción Humano Computador

**Universidad Privada del Norte · Lima 2026 · Grupo 5** (Scrum Master: Fazz Escurra · Product Owner: Joaquin Pérez · Dev Team: Kenyho Irigoin / Fabricio Inca)

## 📂 Estructura del repositorio

```
PROYECTO_IHC/
├── informe/               ← Informe completo (fuentes y evidencias)
│   ├── Modelo de Informe (1).docx        (documento oficial — editado en este repo)
│   ├── Modelo de Informe (1) - BACKUP*.docx  (respaldos históricos)
│   └── evidencia/                          (figuras usadas en el informe: landing, admin, dashboards)
├── web/                   ← Aplicación web (front-end: HTML/CSS/JS + Leaflet offline)
│   ├── index.html … admin.html, login.html, viaje-configurar.html …
│   ├── css/ · js/ · vendor/ · icons/
│   └── README.md
├── backend/               ← Back (Node, sin dependencias externas)
│   ├── server.js          (REST + estáticos + compuertas admin HTTP-302)
│   ├── db.js              (SQLite vía node:sqlite — se crea y siembra solo)
│   ├── metrics.js
│   └── data/goride.db     (base REAL: usuarios, drivers, locations, trips, sessions, driver_state)
├── app-movil/             ← App móvil Android (Capacitor 8, es.upn.goride)
│   ├── android/           (proyecto nativo — Android Studio)
│   ├── www/               (web assets que consume la app)
│   ├── js/ · css/ · vendor/ · icons/ · manifest.json · sw.js
│   ├── capacitor.config.json · centrar-emulador.ps1
│   ├── run-android-studio.bat   ← un clic: emulador GoRide_API_34 + Android Studio (ventana centrada)
│   └── README.md
└── README.md              ← este archivo
```

## ▶️ Cómo ejecutar todo

1. **Backend + web (desde `backend/`)** — la web queda servida en :3000:
   ```powershell
   cd C:\Users\FABRICIO\Documents\PROYECTO_IHC\backend
   node server.js
   ```
2. **App móvil web (PWA, :3001) — opcional:**
   ```powershell
   cd C:\Users\FABRICIO\Documents\PROYECTO_IHC\app-movil
   node server.js
   ```
3. **Emulador + Android Studio**: doble clic en `app-movil\run-android-studio.bat` — lanza GoRide_API_34 (Pixel 6, Android 14), centra la ventana y abre Android Studio en `app-movil\android`.

## 👥 Cuentas demo (contraseña: `goride123`)

| Rol | Correo | Vista |
|---|---|---|
| Pasajero | pasajero@goride.com | `/inicio.html` (solicitar viaje, tarifa ETA) |
| Conductor | conductor@goride.com | `/panel-conductor.html` (aceptar/declinar, counter-offer) |
| Admin | admin@goride.com | `/admin.html` y `/dashboard.html` (KPIs reales + usabilidad) |

## 🗄️ Base de datos
`backend/data/goride.db` (SQLite, WAL). La usan **la web y el móvil al mismo tiempo** — las sesiones y los viajes son la misma fuente de verdad. Se siembra sola en el primer `node server.js` si falta (schema + 3 usuarios demo + locaciones UPN).

## 📱 Emulador
- AVD: `GoRide_API_34` · Pixel 6 · Android 14 (API 34) · google_apis · x86_64
- Dentro del emulador el host PC es `10.0.2.2`; el móvil lo detecta vía `window.Capacitor.isNativePlatform()` (`app-movil/js/api.js`) y sirve el bundle local por esquema HTTP.

## 🔗 Enlaces de entrega

| Documento / Enlace | Descripción |
|---|---|
| **Presentación (Canva)** | [https://canva.link/x9exxspe58r3b75](https://canva.link/x9exxspe58r3b75) — Exposición con Elevator Pitch, demo y resultados |
| **Informe de Medición PC 10** | `informe/EF_Informe_Medicion_IHUCOM.docx` — Testeo usabilidad: 5 participantes, 6 tareas, SUS 82.5, 86.7% éxito |
| **Dashboard interactivo** | `/dashboard.html` (solo admin) — 6 gráficas SVG con métricas en tiempo real |
| **Repositorio GitHub** | [github.com/FabricioIV/Interaccion-Humano-Computador](https://github.com/FabricioIV/Interaccion-Humano-Computador) |

## 📄 Documentos en carpeta `informe/`

| Archivo | Descripción |
|---|---|
| `Modelo de Informe (1).docx` | Documento oficial del proyecto (editado en este repo) |
| `EF_Informe_Medicion_IHUCOM.docx` | **Informe de medición PC 10 completo** (usabilidad, métricas, hallazgos) |
| `evidencia/` | 4 PNG: landing, admin desktop, admin mobile, dashboard usabilidad |
