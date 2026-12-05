'use strict';
/**
 * Contenido dinámico de la página «El proyecto»: tablas del informe y mapa de pantallas.
 */
(function () {
  const user = GR.requireAuth('admin');
  if (!user) return;

  const $ = (id) => document.getElementById(id);

  const RF = [
    ['F1', 'Registro de usuario', 'Registro con correo y teléfono, con verificación de identidad por SMS.'],
    ['F2', 'Perfil de conductor', 'Datos personales y carga de documentos y fotografías para verificación.'],
    ['F3', 'Solicitud de viaje', 'Solicitud mediante selección de punto de origen y destino.'],
    ['F4', 'Matching en tiempo real', 'Asignación de conductor por proximidad e idoneidad; objetivo < 10 s.'],
    ['F5', 'Visualización de ETA', 'Tiempo aproximado de llegada y distancia del conductor al recojo.'],
    ['F6', 'Seguimiento en tiempo real', 'Ubicación del conductor en el mapa durante el servicio.'],
    ['F7', 'Cancelación y políticas', 'Cancelación informando condiciones y posibles cargos.'],
    ['F8', 'Pago integrado', 'Tarjetas, billeteras digitales y efectivo, con registro de transacciones.'],
    ['F9', 'Calificación y feedback', 'Calificación y comentarios mutuos al finalizar el viaje.'],
    ['F10', 'Historial de viajes', 'Consulta de viajes anteriores: fechas, recorridos, importes y comprobantes.'],
  ];
  const RNF = [
    ['NF1', 'Disponibilidad', 'Disponibilidad mensual mínima del 99,5 % del sistema.'],
    ['NF2', 'Rendimiento', 'El 95 % de las solicitudes críticas de la API en < 500 ms.'],
    ['NF3', 'Escalabilidad', 'Soportar incrementos de usuarios concurrentes sin degradación.'],
    ['NF4', 'Seguridad de datos', 'Cifrado, autenticación segura y control de acceso.'],
    ['NF5', 'Privacidad', 'Tratamiento adecuado de datos personales y consentimiento de ubicación.'],
    ['NF6', 'Accesibilidad', 'Compatible con lectores de pantalla y navegación por teclado.'],
    ['NF7', 'Compatibilidad', 'Funcionar en las versiones de Android e iOS definidas.'],
    ['NF8', 'Interoperabilidad', 'Integración con mapas, geolocalización y pasarelas de pago.'],
    ['NF9', 'Usabilidad', '≥ 90 % de participantes completa las tareas principales en pruebas.'],
    ['NF10', 'Mantenibilidad', 'Código fácil de modificar, corregir y actualizar.'],
  ];
  const RN = [
    ['RN1', 'Verificación obligatoria de conductores', 'Licencia vigente, documentación vehicular e identidad antes de recibir solicitudes.'],
    ['RN2', 'Asignación de conductores', 'Por disponibilidad, proximidad, ETA y calificación; prima la eficiencia.'],
    ['RN3', 'Política de cancelación', 'Cancelación antes del inicio; pasado el periodo de tolerancia puede generarse penalización informada.'],
    ['RN4', 'Tiempo de espera del conductor', 'Mínimo 5 minutos en el punto de recojo; luego el conductor puede cancelar con las condiciones correspondientes.'],
    ['RN5', 'Tarifas dinámicas', 'Variación por demanda, disponibilidad, distancia y tránsito; tope ×2,5 la base, mostrada antes de confirmar.'],
    ['RN6', 'Procesamiento de pagos y reembolsos', 'Tarjetas, billeteras y efectivo; reembolsos aprobados en ≤ 72 h.'],
    ['RN7', 'Seguridad en las transacciones', 'Tres pagos fallidos consecutivos bloquean temporalmente el método y exigen verificación adicional.'],
    ['RN8', 'Incentivos a conductores', 'Bonificaciones por metas en zonas u horarios de baja disponibilidad.'],
    ['RN9', 'Restricción de zonas de servicio', 'Solo zonas habilitadas; fuera de cobertura, aviso antes de confirmar.'],
    ['RN10', 'Control de calidad del servicio', 'Calificación mutua; promedio < 4,2 en 30 días eleva a evaluación y posible suspensión.'],
  ];
  const STORIES = [
    ['HU-01', 'Como pasajero, quiero registrarme con correo y teléfono, para acceder de forma segura a GoRide.', 'F1', 'registro.html'],
    ['HU-02', 'Como conductor, quiero registrar mis datos y documentos, para verificarme y recibir solicitudes.', 'F2', 'registro-conductor.html'],
    ['HU-03', 'Como pasajero, quiero seleccionar origen y destino, para solicitar un viaje rápido y fácil.', 'F3', 'viaje-configurar.html'],
    ['HU-04', 'Como pasajero, quiero que se me asigne un conductor cercano, para reducir el tiempo de espera.', 'F4', 'buscando-conductor.html'],
    ['HU-05', 'Como pasajero, quiero ver ETA y distancia del conductor, para organizar mejor mi tiempo.', 'F5', 'seguimiento.html'],
    ['HU-06', 'Como pasajero, quiero ver la ubicación del conductor en tiempo real, para esperar tranquilo.', 'F6', 'seguimiento.html'],
    ['HU-07', 'Como pasajero, quiero cancelar y conocer las condiciones, para tener control sobre mis decisiones.', 'F7', 'viaje-confirmar.html'],
  ];
  const SCREENS = [
    ['Figura 1', 'Landing Page', 'index.html'],
    ['Figura 2', 'Inicio de sesión', 'login.html'],
    ['Figura 3', 'Registro de pasajero', 'registro.html'],
    ['Figura 4', 'Inicio del pasajero', 'inicio.html'],
    ['Figura 5', 'Selección de origen y destino', 'viaje-configurar.html'],
    ['Figura 6', 'Confirmación de viaje', 'viaje-confirmar.html'],
    ['Figura 7', 'Búsqueda de conductor', 'buscando-conductor.html'],
    ['Figura 8', 'Seguimiento del viaje', 'seguimiento.html'],
    ['Figura 9', 'Historial de viajes', 'historial.html'],
    ['Figura 10', 'Registro de conductor', 'registro-conductor.html'],
    ['Figura 11', 'Panel del conductor', 'panel-conductor.html'],
    ['PC 12', 'Dashboards (admin)', 'dashboard.html'],
  ];

  const rows = (arr) => arr.map(r => `<tr><td><strong>${r[0]}</strong></td><td>${r[1]}</td><td>${r[2]}</td></tr>`).join('');
  if ($('rf-table')) $('rf-table').innerHTML = rows(RF);
  if ($('rnf-table')) $('rnf-table').innerHTML = rows(RNF);

  if ($('rn-list')) {
    $('rn-list').innerHTML = RN.map(r => `
      <details class="card-block" style="padding:.6rem .9rem">
        <summary style="cursor:pointer;font-weight:700"><span class="badge badge-teal" style="margin-right:.4rem">${r[0]}</span>${r[1]}</summary>
        <p class="muted small" style="margin:.4rem 0 0">${r[2]}</p>
      </details>`).join('');
  }

  if ($('stories-list')) {
    $('stories-list').innerHTML = STORIES.map(s => `
      <div class="story">
        <span class="id">${s[0]}</span>
        <span>${s[1]}<br><span class="small muted">Requerimiento ${s[2]} · <a class="link" href="${s[3]}">ver en el sitio →</a></span></span>
      </div>`).join('');
  }

  if ($('screens-map')) {
    $('screens-map').innerHTML = SCREENS.map(s => `
      <a class="mini-card" href="${s[2]}" style="text-decoration:none;color:inherit;display:block">
        <b>${s[0]}</b>${s[1]}
      </a>`).join('');
  }
})();
