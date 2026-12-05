'use strict';
(function () {
  const user = GR.requireAuth('admin');
  if (!user) return;

  const $ = (id) => document.getElementById(id);
  const fmt = (n, d = 1) => Number(n).toFixed(d).replace('.', ',');

  const RAW = [
    ['P1', 'P-T1', 1, 32, 0], ['P1', 'P-T2', 1, 45, 1], ['P1', 'P-T3', 1, 38, 0],
    ['P2', 'P-T1', 1, 40, 0], ['P2', 'P-T2', 0, 73, 2], ['P2', 'P-T3', 1, 51, 1],
    ['P3', 'P-T1', 1, 35, 0], ['P3', 'P-T2', 1, 49, 1], ['P3', 'P-T3', 1, 43, 0],
    ['C1', 'C-T1', 1, 42, 0], ['C1', 'C-T2', 1, 58, 1], ['C1', 'C-T3', 0, 79, 2],
    ['C2', 'C-T1', 1, 37, 0], ['C2', 'C-T2', 1, 52, 1], ['C2', 'C-T3', 1, 54, 0],
  ];

  function classByThreshold(v, goodMin, warnMin) {
    if (v >= goodMin) return 'cell-ok';
    if (v >= warnMin) return 'cell-warn';
    return 'cell-bad';
  }

  GRApi.dashboard().then(({ metrics: m }) => {
    /* KPIs */
    const g = m.global, metas = m.metas;
    const tiles = [
      { v: fmt(g.exitoGlobal) + ' %', label: 'Éxito global (13/15 tareas)', met: g.exitoGlobal >= metas.exito, meta: `Meta ≥ ${metas.exito} %` },
      { v: fmt(g.tiempoMedio) + ' s', label: 'Tiempo medio por tarea', met: g.tiempoMedio <= metas.tiempoMax, meta: `Meta ≤ ${metas.tiempoMax} s` },
      { v: fmt(g.erroresPorParticipante), label: 'Errores por participante (9 en total)', met: g.erroresPorParticipante < metas.erroresMax, meta: `Meta < ${metas.erroresMax}` },
      { v: fmt(m.susMedia), label: 'SUS promedio (0–100)', met: m.susMedia >= metas.susMin, meta: `Meta ≥ ${metas.susMin}` },
    ];
    $('kpi-tiles').innerHTML = tiles.map(t => `<div class="col-12 col-sm-6 col-lg-4 col-xxl-3"><div class="kpi"><b>${t.v}</b><span>${t.label}</span><small class="${t.met ? 'met' : 'miss'}">${t.met ? '✓' : '✗'} ${t.meta}</small></div></div>`).join('');

    const taskIds = m.tareas.map(t => t.id);
    const successVals = m.tareas.map(t => t.exito);
    const timeVals = m.tareas.map(t => t.tiempoProm);
    const errTaskVals = m.erroresPorTarea.map(e => e.v);
    const susVals = m.sus.map(s => s.v);
    const errUserVals = m.erroresPorParticipante.map(e => e.v);

    /* Gráfica 1 · Éxito por tarea (réplica de la figura del informe) */
    GRCharts.barChart($('chart-success'), {
      labels: taskIds, values: successVals, unit: '%', decimals: 1,
      goal: metas.exito, goalLabel: `Meta ${metas.exito} %`,
      barClass: (v) => (v >= metas.exito ? 'bar-fill good' : v >= 50 ? 'bar-fill warn' : 'bar-fill bad'),
      ariaLabel: 'Porcentaje de éxito por tarea: P-T1 100, P-T2 66.7, P-T3 100, C-T1 100, C-T2 100, C-T3 50',
    });

    /* Gráfica 2 · Tiempo medio por tarea */
    GRCharts.barChart($('chart-time'), {
      labels: taskIds, values: timeVals, unit: ' s', decimals: 1,
      goal: metas.tiempoMax, goalLabel: `Meta ≤ ${metas.tiempoMax} s`,
      barClass: (v) => (v <= metas.tiempoMax ? 'bar-fill good' : 'bar-fill bad'),
      ariaLabel: 'Tiempo promedio por tarea en segundos: 35.7, 55.7, 44.0, 39.5, 55.0 y 66.5',
    });

    /* Gráfica 3 · SUS por participante */
    GRCharts.barChart($('chart-sus'), {
      labels: m.sus.map(s => s.p), values: susVals, decimals: 1,
      goal: metas.susMin, goalLabel: `Meta ${metas.susMin}`,
      barClass: (v) => (v >= metas.susMin ? 'bar-fill good' : 'bar-fill warn'),
      ariaLabel: 'SUS por participante: P1 85, P2 77.5, P3 82.5, C1 80, C2 87.5. Media 82.5',
    });

    /* Gráfica 4 · Errores por tarea (horizontal) */
    GRCharts.hBarChart($('chart-errors-task'), {
      labels: taskIds, values: errTaskVals,
      badIndex: errTaskVals.map((v, i) => (v > 2 ? i : -1)).filter(i => i >= 0),
      ariaLabel: 'Errores por tarea: P-T1 0, P-T2 4, P-T3 1, C-T1 0, C-T2 2, C-T3 2',
    });

    /* Gráfica 5 · Dona éxito global */
    GRCharts.donutChart($('chart-donut'), {
      segments: [
        { label: 'Completadas', value: g.tareasCompletadas, color: '#00A88F' },
        { label: 'No completadas', value: g.tareasTotales - g.tareasCompletadas, color: '#C0392B' },
      ],
      centerValue: fmt(g.exitoGlobal, 1) + '%', centerLabel: 'éxito',
      ariaLabel: '13 de 15 tareas completadas (86.7 %)',
    });

    /* Gráfica 6 · Errores por participante */
    GRCharts.barChart($('chart-errors-user'), {
      labels: m.erroresPorParticipante.map(e => e.p), values: errUserVals, decimals: 0,
      goal: 2, goalLabel: 'Umbral 2',
      barClass: (v) => (v > 2 ? 'bar-fill bad' : 'bar-fill good'),
      ariaLabel: 'Errores por participante: P1 1, P2 3, P3 1, C1 3, C2 1',
    });

    /* Tabla resultados */
    $('results-table').querySelector('tbody').innerHTML = m.tareas.map(t => `
      <tr><td><strong>${t.id}</strong></td><td>${t.perfil}</td><td>${t.tarea}</td>
        <td>${t.completadas}/${t.de}</td>
        <td class="${classByThreshold(t.exito, 85, 50)}">${fmt(t.exito)} %</td>
        <td class="${t.tiempoProm <= metas.tiempoMax ? 'cell-ok' : 'cell-bad'}">${fmt(t.tiempoProm)} s</td>
        <td class="${t.errores <= 2 ? '' : 'cell-bad'}">${t.errores}</td></tr>`).join('');

    /* Tabla hallazgos */
    $('findings-table').querySelector('tbody').innerHTML = m.hallazgos.map(h => `
      <tr><td><strong>${h.hallazgo}</strong></td><td>${h.evidencia}</td><td>${h.mejora}</td></tr>`).join('');

    /* Tabla ejecuciones crudas */
    $('raw-table').querySelector('tbody').innerHTML = RAW.map(r => `
      <tr><td>${r[0]}</td><td>${r[1]}</td><td class="${r[2] ? 'cell-ok' : 'cell-bad'}">${r[2]}</td><td>${r[3]}</td><td>${r[4]}</td></tr>`).join('');
  }).catch(err => {
    $('kpi-tiles').innerHTML = `<p class="form-error-banner show" role="alert">No se pudieron cargar los indicadores: ${err.message}</p>`;
  });
})();
