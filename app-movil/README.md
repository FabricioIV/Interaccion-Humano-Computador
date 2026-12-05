# GoRide · App móvil (PWA) — Proyecto académico Grupo 5

**App móvil nativa-web** instalable desde el navegador como una app de teléfono (Android e iOS vía
"Añadir a pantalla de inicio"). Conectada en **lectura-escritura a la misma base SQLite corporativa**
que la web GoRide — comparte cuentas demo, ubicaciones, reglas de negocio y el motor de tarifa.

## Cómo arrancarla

Requisitos: **Node.js ≥ 18** (solo el motor; nada que instalar).

```powershell
cd C:\Users\FABRICIO\Documents\PROYECTO_IHC\app-movil
node server.js
```

→ abre **http://localhost:3001** en Chrome / Edge / Brave.

Para verificar desde el teléfono real (misma WiFi):

```powershell
node server.js
ipconfig | findstr IPv4
```

y en el teléfono: `http://<IP>:3001`.

## Cuentas demo (login por formulario)

| Rol | Correo | Contraseña |
|---|---|---|
| Pasajero | `pasajero@goride.com` | `goride123` |
| Conductor | `conductor@goride.com` | `goride123` |
| Administrador | `admin@goride.com` | `goride123` |

El login tiene botones «Pasajero/Conductor/Admin demo» que autocompletan la credencial.

## Arquitectura — una única fuente de verdad

```
┌─────────────────────────────────────┐
│ app-movil  (PWA · puerto 3001) │
│  - index.html (shell completo)       │
│  - vendor/leaflet/ (mapa local)      │
│  - media dev-only                    │
└──────────────┬──────────────────────┘
               │ fetch http://localhost:3000/api/*
               ▼
┌─────────────────────────────────────┐
│ GoRide backend (node server.js)    │
│  - SPA estático + compuerta admin   │
│  - Auth scrypt + Bearer             │
│  - /api/auth, /api/trips, /api/...  │
└──────────────┬──────────────────────┘
               │ better-sqlite via node:sqlite
               ▼
┌─────────────────────────────────────┐
│ SQLite · goride.db                  │
│  users, drivers, trips, locations   │
│  sessions, driver_state             │
└─────────────────────────────────────┘
```

## Funcionalidades por rol

**Pasajero** — tab bar inferior, 4 tabs
- **Inicio**: mapa local interactivo + CTA «Solicitar».
- **Viajar**: origen (UPN Los Olivos por defecto) y destino (todas las sedes), tipo de servicio
  (Estándar / Adaptado ♿ con dispositivo y dimensiones / XL), tarifa calculada en vivo,
  botón «Confirmar y buscar conductor».
- **Viajes**: histórico propio con cobro total acumulado, filtros visuales de estado (Completado / En búsqueda / etc.).
- **Perfil**: datos, rol, alto contraste, cerrar sesión.

**Conductor** — tab bar inferior, 4 tabs
- **Estado**: toggle de disponibilidad + checklist RN1 real (verificación id., licencia, SOAT, revisión técnica).
- **Solicitudes**: polling cada 2.5 s, aparece la solicitud **en vivo** en cuanto un pasajero la crea.
  Botones «Aceptar» / «Rechazar» / «Cambiar oferta» (propuesta + mensaje al pasajero, 0 tarifa fija).
- **Ganancias**: hoy, esta semana, proyección, barras por día.
- **Perfil**: datos, rol, alto contraste, cerrar sesión.

**Administrador** — tab bar inferior, 4 tabs
- **Resumen**: KPIs (usuarios totales, conductores, aprobados, pendientes, GMV, comisión 20%,
  gráfica de barras de viajes últimos 14 días), auto-refresco cada 5 s.
- **Conductores**: tabla de todos los conductores (pendientes y aprobados), botón «Aprobar» / «Rechazar»
  sin salir de la app (RN1 en el teléfono).
- **Viajes**: todos los viajes de la plataforma filtrables por estado.
- **Cuenta**: datos y botón de cerrar sesión.

## Arquitectura PWA

- **Manifest** (`manifest.json`) — instala la app como cualquier app nativa en el teléfono.
- **Service Worker** (`sw.js`) — cachea el shell estático y todos los assets locales para offline tras la primera visita.
- **Capacitor-ready** — el código está listo para empaquetar con Capacitor si el grupo decide ir a App Store / Play Store.

## 📱 Abrirlo en el emulador / Android Studio de esta misma carpeta

En `app-movil/` está el **proyecto Android nativo** (Capacitor).

```
app-movil/
├── android/              ← proyecto Android (Studio)
├── android/app/src/main/assets/public/   ← web bundle sincronizado (cap sync)
├── www/                  ← web assets finales que Capacitor copia al APK
├── run-android-studio.bat ← atajo: lanza emulador + abre Android Studio
└── capacitor.config.json
```

### Pasos rápidos

1. **Una única vez**: Node debe tener Capacitor. Ya está instalado (`node_modules/` en `package.json`).
2. Doble clic en **`run-android-studio.bat`**. Lanza el emulador `GoRide_API_34` (Pixel 6, Android 14, google_apis) y abre Android Studio apuntando a la carpeta `android/`.
3. Esperar a que Android Studio sincronice Gradle (primera vez tarda varios minutos).
4. Pulsar el botón **Run ▶** (triángulo verde). Aparecerá el emulador `GoRide_API_34` y la app se instalará.
5. Alternativamente, desde consola:
   ```powershell
   cd android
   $env:JAVA_HOME = "C:\Program Files\Java\jdk-24"
   $env:PATH      = "$env:JAVA_HOME\bin;$env:PATH"
   .\gradlew.bat :app:assembleDebug
   # o instalar directamente:
   & "$env:ANDROID_HOME\platform-tools\adb.exe" install -r app\build\outputs\apk\debug\app-debug.apk
   ```

### Dentro del emulador — conexión al backend

El WebView sirve la app desde `http://localhost` (`server.androidScheme: 'http'` en `capacitor.config.json`, necesario porque el backend es HTTP) y las llamadas van a **`http://10.0.2.2:3000/api/...`** = el puerto 3000 de tu PC (alias loopback del emulador). El backend GoRide debe estar encendido (`node backend/server.js`) y su CORS incluye `http://localhost` y `https://localhost` para el WebView.

La variable `window.GorideAPI.BASE_URL` lo detecta automáticamente: nativo → `http://10.0.2.2:3000`; navegador → `http://localhost:3000`.

Para forzar el host en otro entorno: `window.GORIDE_API_BASE = 'http://<TU-IP>:3000';` antes de `js/api.js`.

### Centrar la ventana del emulador

Si el emulador aparece pegado arriba o fuera de la pantalla, ejecute:

```powershell
powershell -ExecutionPolicy Bypass -File centrar-emulador.ps1
```

Busca la ventana 'Android Emulator - GoRide_API_34:5554', la centra y la reduce (solo si excede la pantalla). 'run-android-studio.bat' ya lo llama automaticamente en segundo plano en cada arranque.

### AVDs configurados en este equipo

| AVD | Dispositivo | SO | Imagen |
|---|---|---|---|
| `GoRide_API_34` | Pixel 6 | Android 14 (API 34, UpsideDownCake) | google_apis x86_64 |
| `finanzas34` | Pixel 6 | Android 14 (API 34, UpsideDownCake) | google_apis x86_64 |

Crear un AVD nuevo: Android Studio → **Tools → Device Manager**, o desde consola:
```powershell
& "$env:LOCALAPPDATA\Android\Sdk\cmdline-tools\12.0\bin\avdmanager.bat" create avd -n mi-avd -k "system-images;android-34;google_apis;x86_64" --device pixel_6
```

### Tareas posteriores al build

- Pulsar **Build → Generate Signed App Bundle / APK** para producir un AAB listo para Play Store.
- Subir el icono de Play Store, agregar descripción, screenshots desde el emulador.
- Editar el esquema de colores del splash con `android/app/src/main/res/values/styles.xml`.

---

## Estructura de carpetas de la app

```
app-movil/
├── index.html            ← shell con todos los "screens" dentro (SPA)
├── manifest.json
├── sw.js                 ← service worker
├── server.js             ← http estático en :3001 (zero deps)
├── package.json
├── icons/                ← iconos PWA (192, 512, maskable, apple-touch-icon)
├── css/app.css           ← estilos mobile-first + accesibilidad
├── js/api.js             ← cliente REST apuntando a :3000
├── js/app.js             ← orquestador: tabs, screens, polling, formularios
└── vendor/leaflet/       ← mapa local interactivo
```

## Observaciones

- **Mismo backend, misma BD**: las cuentas demo y todos los ajustes (auto-dignidicación RN1, tarifa RN5, asignación RN2, comportamiento live) funcionan idéntico que en la web.
- **No se usa dependencia ninguna**; Node puro sirve los archivos estáticos.
- **PWA 100 % local**: todo el shell (HTML/CSS/JS/iconos) está en este equipo; se ejecuta sin internet después de la primera carga (Service Worker cachea).
