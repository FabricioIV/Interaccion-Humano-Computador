/**
 * Indicadores del estudio de usabilidad (PC 10) — datos SIMULADOS según el informe.
 * Contenido estático de presentación; el resto de datos vive en goride.db.
 */
'use strict';

const metrics = {
  simulated: true,
  note: 'Cifras ficticias documentadas en el informe (PC 10). No derivan de cuestionarios aplicados a usuarios reales.',
  participantes: ['P1', 'P2', 'P3', 'C1', 'C2'],
  tareas: [
    { id: 'P-T1', perfil: 'Pasajero', tarea: 'Reconocer formulario de registro y campos obligatorios', completadas: 3, de: 3, exito: 100.0, tiempoProm: 35.7, errores: 0 },
    { id: 'P-T2', perfil: 'Pasajero', tarea: 'Seleccionar origen UPN Los Olivos, destino y verificar tarifa', completadas: 2, de: 3, exito: 66.7, tiempoProm: 55.7, errores: 4 },
    { id: 'P-T3', perfil: 'Pasajero', tarea: 'Identificar estado de búsqueda, ETA y seguimiento', completadas: 3, de: 3, exito: 100.0, tiempoProm: 44.0, errores: 1 },
    { id: 'C-T1', perfil: 'Conductor', tarea: 'Reconocer datos y documentación del registro', completadas: 2, de: 2, exito: 100.0, tiempoProm: 39.5, errores: 0 },
    { id: 'C-T2', perfil: 'Conductor', tarea: 'Localizar disponibilidad y solicitudes en el panel', completadas: 2, de: 2, exito: 100.0, tiempoProm: 55.0, errores: 2 },
    { id: 'C-T3', perfil: 'Conductor', tarea: 'Interpretar solicitud y cómo aceptarla o revisarla', completadas: 1, de: 2, exito: 50.0, tiempoProm: 66.5, errores: 2 },
  ],
  sus: [{ p: 'P1', v: 85 }, { p: 'P2', v: 77.5 }, { p: 'P3', v: 82.5 }, { p: 'C1', v: 80 }, { p: 'C2', v: 87.5 }],
  susMedia: 82.5,
  erroresPorParticipante: [{ p: 'P1', v: 1 }, { p: 'P2', v: 3 }, { p: 'P3', v: 1 }, { p: 'C1', v: 3 }, { p: 'C2', v: 1 }],
  erroresPorTarea: [{ t: 'P-T1', v: 0 }, { t: 'P-T2', v: 4 }, { t: 'P-T3', v: 1 }, { t: 'C-T1', v: 0 }, { t: 'C-T2', v: 2 }, { t: 'C-T3', v: 2 }],
  global: { tareasCompletadas: 13, tareasTotales: 15, exitoGlobal: 86.7, tiempoMedio: 48.5, erroresTotal: 9, erroresPorParticipante: 1.8, erroresPorIntento: 0.60 },
  metas: { exito: 85, tiempoMax: 60, susMin: 80, erroresMax: 2 },
  hallazgos: [
    { hallazgo: 'Ruta y tarifa', evidencia: 'P2 no culmina P-T2 y comete 2 errores.', mejora: 'Diferenciar campos de origen/destino; destacar resumen y botón de confirmación.' },
    { hallazgo: 'Aceptación de solicitud', evidencia: 'C1 no culmina C-T3 y comete 2 errores.', mejora: 'Separar visualmente «Ver detalles» y «Aceptar viaje».' },
    { hallazgo: 'Jerarquía en panel', evidencia: 'C1 y C2 emplean 58 y 52 s en C-T2.', mejora: 'Colocar disponibilidad y solicitudes pendientes en la zona superior.' },
    { hallazgo: 'Seguimiento', evidencia: 'Los tres perfiles de pasajero completan P-T3.', mejora: 'Mantener estados visibles y añadir etiquetas textuales al ETA.' },
  ],
  semanal: [
    { dia: 'Lun', viajes: 9, ganancia: 96.5 }, { dia: 'Mar', viajes: 12, ganancia: 128.0 },
    { dia: 'Mié', viajes: 8, ganancia: 84.2 }, { dia: 'Jue', viajes: 14, ganancia: 151.8 },
    { dia: 'Vie', viajes: 17, ganancia: 193.6 }, { dia: 'Sáb', viajes: 21, ganancia: 247.5 },
    { dia: 'Dom', viajes: 10, ganancia: 104.9 },
  ],
};

module.exports = { metrics };
