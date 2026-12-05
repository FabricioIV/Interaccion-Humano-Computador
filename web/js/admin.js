'use strict';
(function () {
  const user = GR.requireAuth('admin');
  if (!user) return;

  const $ = (id) => document.getElementById(id);
  const money = (n) => 'S/ ' + Number(n || 0).toFixed(2);
  const fmtDate = (iso) => { try { return new Date(iso).toLocaleDateString('es-PE', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }); } catch { return iso; } };
  const SERVICE_LABEL = { estandar: 'Estándar', adaptado: 'GoRide Adaptado', xl: 'GoRide XL' };
  const roleBadge = (r) => r === 'admin' ? '<span class="badge badge-info">Admin</span>' : r === 'conductor' ? '<span class="badge badge-teal">Conductor</span>' : '<span class="badge badge-ok">Pasajero</span>';
  const verifBadge = (v) => v === 'aprobada' ? '<span class="badge badge-ok">Aprobada</span>' : v === 'rechazada' ? '<span class="badge badge-danger">Rechazada</span>' : '<span class="badge badge-warn">Pendiente</span>';
  const statusBadge = (s) => s === 'completado' ? '<span class="badge badge-ok">Completado</span>'
    : s === 'cancelado' ? '<span class="badge badge-danger">Cancelado</span>'
    : s === 'aceptada' ? '<span class="badge badge-info">Aceptada</span>'
    : '<span class="badge badge-warn">En búsqueda</span>';

  let currentTripFilter = '';
  let currentRoleFilter = '';

  /* ============ KPIs + gráficas ============ */
  async function loadOverview() {
    try {
      const ov = await GRApi.adminOverview();
      const tiles = [
        { v: String(ov.usuarios.pasajeros), label: 'Pasajeros registrados', cls: '' },
        { v: `${ov.usuarios.conductoresAprobados}/${ov.usuarios.conductores}`, label: 'Conductores aprobados / totales', cls: ov.usuarios.conductoresPendientes ? 'miss' : 'met' },
        { v: String(ov.viajes.total), label: `Viajes (${ov.viajes.completados} completados)`, cls: '' },
        { v: ov.finanzas.comisionGoride.toFixed(2), label: 'Comisión GoRide (20 % GMV) · S/', cls: 'met' },
        { v: String(ov.calidad.ratingMedio || '—'), label: 'Rating medio de viajes', cls: ov.calidad.ratingMedio >= 4.2 ? 'met' : 'miss' },
        { v: String(ov.viajes.tasaCompletado) + ' %', label: 'Tasa de viajes completados', cls: ov.viajes.tasaCompletado >= 60 ? 'met' : 'miss' },
      ];
      $('admin-kpis').innerHTML = tiles.map(t => `<div class="col-12 col-sm-6 col-lg-4 col-xxl-3"><div class="kpi"><b>${t.v}</b><span>${t.label}</span>${t.cls ? `<small class="${t.cls}">${t.cls === 'met' ? '✓ saludable' : '! revisar'}</small>` : ''}</div></div>`).join('');

      GRCharts.barChart($('chart-daily-trips'), {
        labels: ov.daily.map(d => d.dia), values: ov.daily.map(d => d.viajes),
        decimals: 0, ariaLabel: 'Viajes por día en los últimos 14 días',
      });
      GRCharts.barChart($('chart-daily-revenue'), {
        labels: ov.daily.map(d => d.dia), values: ov.daily.map(d => d.ingresos),
        decimals: 2, unit: ' S/', ariaLabel: 'Ingresos brutos por día en los últimos 14 días',
      });
      GRCharts.donutChart($('chart-trip-status'), {
        segments: [
          { label: 'Completados', value: ov.viajes.completados, color: '#00A88F' },
          { label: 'Cancelados', value: ov.viajes.cancelados, color: '#C0392B' },
          { label: 'En curso', value: ov.viajes.enCurso, color: '#2E6BFF' },
        ],
        centerValue: String(ov.viajes.total), centerLabel: 'viajes',
        ariaLabel: `Total ${ov.viajes.total} viajes: ${ov.viajes.completados} completados, ${ov.viajes.cancelados} cancelados, ${ov.viajes.enCurso} en curso`,
      });
    } catch (err) {
      $('admin-kpis').innerHTML = `<p class="form-error-banner show" role="alert">${err.message}</p>`;
    }
  }

  /* ============ Conductores: verificación RN1 ============ */
  async function loadDrivers() {
    try {
      const { drivers } = await GRApi.adminDrivers();
      const pend = drivers.filter(d => d.verificacion === 'pendiente').length;
      const badge = $('pending-count');
      badge.textContent = `${pend} pendiente${pend === 1 ? '' : 's'}`;
      badge.className = 'badge ' + (pend ? 'badge-warn' : 'badge-ok');
      $('drivers-table').querySelector('tbody').innerHTML = drivers.map(d => `
        <tr>
          <td><strong>${d.nombre}</strong><br><span class="small muted">${d.email || 'sin cuenta vinculada'}${d.telefono ? ' · ' + d.telefono : ''}</span></td>
          <td>${d.carro}<br><span class="small muted">Placa ${d.placa} · ${SERVICE_LABEL[d.tipo] || d.tipo}${d.adaptado ? ' · ♿ Adaptado' : ''} · ★ ${d.rating}</span></td>
          <td class="small muted"></td>
          <td>${verifBadge(d.verificacion)}</td>
          <td>
            ${d.verificacion !== 'aprobada' ? `<button class="btn btn-sm" type="button" data-verify="aprobar" data-id="${d.id}">Aprobar</button>` : ''}
            ${d.verificacion !== 'rechazada' ? `<button class="btn btn-ghost btn-sm" type="button" data-verify="rechazar" data-id="${d.id}" style="color:var(--warn);border-color:var(--warn)">Rechazar</button>` : ''}
          </td>
        </tr>`).join('');
    } catch (err) {
      $('drivers-table').querySelector('tbody').innerHTML = `<tr><td colspan="5" role="alert">${err.message}</td></tr>`;
    }
  }
  $('drivers-table').addEventListener('click', async (e) => {
    const btn = e.target.closest('[data-verify]');
    if (!btn) return;
    btn.disabled = true;
    try {
      const { mensaje } = await GRApi.adminVerifyDriver(btn.dataset.id, btn.dataset.verify);
      GR.showToast(mensaje);
      await Promise.all([loadDrivers(), loadOverview()]);
    } catch (err) {
      GR.showToast(err.message, 'warn');
      btn.disabled = false;
    }
  });

  /* ============ Viajes globales ============ */
  async function loadTrips() {
    try {
      const { trips } = await GRApi.adminTrips(currentTripFilter);
      $('trips-table').querySelector('tbody').innerHTML = trips.length ? trips.map(t => `
        <tr>
          <td><strong>#${t.id.slice(-6).toUpperCase()}</strong></td>
          <td>${t.nombres} ${t.apellidos}<br><span class="small muted">${t.email}</span></td>
          <td class="small">${t.origen ? t.origen.nombre : '—'} → ${t.destino ? t.destino.nombre : '—'}</td>
          <td>${SERVICE_LABEL[t.serviceType] || t.serviceType}</td>
          <td>${t.status === 'cancelado' ? 'S/ 0.00' : money(t.fare)}</td>
          <td>${statusBadge(t.status)}</td>
          <td class="small muted">${fmtDate(t.createdAt)}</td>
        </tr>`).join('') : '<tr><td colspan="7" class="muted">Sin viajes para este filtro.</td></tr>';
    } catch (err) {
      $('trips-table').querySelector('tbody').innerHTML = `<tr><td colspan="7" role="alert">${err.message}</td></tr>`;
    }
  }
  document.querySelectorAll('[data-trip-filter]').forEach(btn => {
    btn.addEventListener('click', () => {
      currentTripFilter = btn.dataset.tripFilter;
      document.querySelectorAll('[data-trip-filter]').forEach(b => b.setAttribute('aria-pressed', String(b === btn)));
      loadTrips();
    });
  });

  /* ============ Usuarios ============ */
  async function loadUsers() {
    const q = $('user-search').value.trim();
    try {
      const { users } = await GRApi.adminUsers(currentRoleFilter, q);
      $('users-table').querySelector('tbody').innerHTML = users.length ? users.map(u => `
        <tr>
          <td><strong>${u.nombres} ${u.apellidos}</strong></td>
          <td class="small">${u.email}</td>
          <td class="small">${u.telefono}</td>
          <td>${roleBadge(u.role)}</td>
          <td>${u.totalViajes}</td>
          <td class="small muted">${fmtDate(u.created_at)}</td>
        </tr>`).join('') : '<tr><td colspan="6" class="muted">Sin usuarios para este filtro.</td></tr>';
    } catch (err) {
      $('users-table').querySelector('tbody').innerHTML = `<tr><td colspan="6" role="alert">${err.message}</td></tr>`;
    }
  }
  document.querySelectorAll('[data-role-filter]').forEach(btn => {
    btn.addEventListener('click', () => {
      currentRoleFilter = btn.dataset.roleFilter;
      document.querySelectorAll('[data-role-filter]').forEach(b => b.setAttribute('aria-pressed', String(b === btn)));
      loadUsers();
    });
  });
  $('user-search').addEventListener('input', () => loadUsers());

  loadOverview();
  loadDrivers();
  loadTrips();
  loadUsers();

  /* ============ Exportar CSV ============ */
  const esc = (v) => {
    const s = String(v == null ? '' : v).replace(/"/g, '""');
    return /[",;\n]/.test(s) ? `"${s}"` : s;
  };
  $('export-csv').addEventListener('click', async () => {
    try {
      const { trips } = await GRApi.adminTrips('');
      const header = ['ID', 'Fecha', 'Pasajero', 'Origen', 'Destino', 'Servicio', 'Metodo pago', 'Distancia km', 'Tarifa S/', 'Comision 20% S/', 'Estado', 'Calificacion'];
      const lines = [header.join(',')];
      trips.forEach(t => {
        const comision = t.status === 'completado' ? (Number(t.fare || 0) * 0.2).toFixed(2) : '0.00';
        lines.push([
          t.id,
          t.createdAt || t.created_at || '',
          `${t.nombres} ${t.apellidos}`,
          t.origen ? t.origen.nombre : '',
          t.destino ? t.destino.nombre : '',
          t.serviceType || t.service_type || 'estandar',
          t.paymentMethod || t.payment_method || '',
          t.distanceKm != null ? Number(t.distanceKm).toFixed(1) : '',
          t.status === 'cancelado' ? '0.00' : Number(t.fare || 0).toFixed(2),
          comision,
          t.status,
          t.rating || '',
        ].map(esc).join(','));
      });
      const blob = new Blob(['﻿' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = 'goride-viajes.csv';
      a.click();
      URL.revokeObjectURL(a.href);
      GR.showToast(`CSV exportado: ${trips.length} viajes.`);
    } catch (err) {
      GR.showToast(err.message, 'warn');
    }
  });

  /* Auto-refresco en tiempo real (cada 5 s): KPIs, conductores y viajes se actualizan solos */
  const liveStamp = document.createElement('p');
  liveStamp.className = 'small muted';
  liveStamp.style.cssText = 'margin:.5rem 0 0;display:flex;align-items:center;gap:.4rem';
  liveStamp.innerHTML = '<span style="width:8px;height:8px;border-radius:50%;background:#C0392B;display:inline-block;animation:blink 1.1s infinite"></span> En vivo · actualizado <span id="live-time">justo ahora</span>';
  const pageHead = document.querySelector('.page-head');
  if (pageHead) pageHead.appendChild(liveStamp);
  setInterval(() => {
    loadOverview();
    loadDrivers();
    loadTrips();
    const el = document.getElementById('live-time');
    if (el) el.textContent = new Date().toLocaleTimeString('es-PE', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
  }, 5000);
})();
