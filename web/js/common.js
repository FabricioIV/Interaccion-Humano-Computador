/**
 * GoRide · Común a todas las páginas
 * Inyecta encabezado, pie, stepper del flujo, barra de accesibilidad (PC 13),
 * sistema de toasts y modales, y guarda de sesión.
 */
'use strict';
window.GR = (function () {
  const NAV = [
    { href: 'index.html', label: 'Inicio', key: 'inicio' },
    { href: 'inicio.html', label: 'Viajar', key: 'viajar' },
    { href: 'historial.html', label: 'Mis viajes', key: 'viajes' },
    { href: 'proyecto.html', label: 'El proyecto', key: 'proyecto' },
  ];

  /* ------------------------- Encabezado y pie ------------------------- */
  function renderHeader() {
    const host = document.getElementById('site-header');
    if (!host) return;
    const active = host.getAttribute('data-active') || '';
    const user = GRApi.getUser();

    // ---------- Sesión pública (sin usuario): presentación + login ----------
    if (!GRApi.isAuthed() || !user) {
      host.innerHTML = `
        <div class="bar">
          <a class="logo" href="index.html" aria-label="GoRide — inicio"><span class="logo-badge" aria-hidden="true">G</span>Go<span>Ride</span></a>
          <nav class="nav-main" aria-label="Navegación principal">
            <a href="index.html"${active === 'inicio' ? ' aria-current="page"' : ''}>Inicio</a>
            <a href="index.html#como-funciona">Cómo funciona</a>
          </nav>
          <div class="bar-actions">
            <button class="icon-btn" id="contrast-btn" type="button" aria-pressed="false" aria-label="Alternar alto contraste" title="Alto contraste">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><path d="M12 3a9 9 0 0 1 0 18z" fill="currentColor" stroke="none"/></svg>
            </button>
            <button class="menu-toggle" id="menu-toggle" type="button" aria-expanded="false" aria-controls="nav-list" aria-label="Abrir menú">
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 7h16M4 12h16M4 17h16"/></svg>
            </button>
            <a class="btn btn-ghost btn-sm" href="registro.html">Crear cuenta</a>
            <a class="btn btn-sm" href="login.html">Iniciar sesión</a>
          </div>
        </div>`;
      host.classList.add('top');
      host.querySelector('#menu-toggle')?.addEventListener('click', () => {
        const open = host.classList.toggle('nav-open');
        const toggle = host.querySelector('#menu-toggle');
        toggle.setAttribute('aria-expanded', String(open));
      });
      host.querySelector('#contrast-btn')?.addEventListener('click', toggleContrast);
      host.querySelector('.nav-main')?.setAttribute('id', 'nav-list');
      return;
    }

    // ---------- Sesión iniciada: según rol (pasajero / conductor / admin) ----------
    const role = user.role;
    const visibleNav = NAV.filter(n => {
      if (n.key === 'proyecto' && role !== 'admin') return false;   // Informe: solo admin
      if (role === 'conductor' && n.key === 'viajar') return false;
      if (role === 'admin' && (n.key === 'viajar' || n.key === 'viajes')) return false;
      return true;
    });
    const links = visibleNav.map(n =>
      `<a href="${n.href}"${n.key === active ? ' aria-current="page"' : ''}>${n.label}</a>`).join('');
    const driverLink = user.role === 'conductor'
      ? `<a href="panel-conductor.html"${active === 'panel' ? ' aria-current="page"' : ''}>Panel conductor</a>` : '';
    const adminLink = user.role === 'admin'
      ? `<a href="admin.html"${active === 'admin' ? ' aria-current="page"' : ''}>Admin</a>` : '';
    const dashboardLink = user.role === 'admin'
      ? `<a href="dashboard.html"${active === 'dashboard' ? ' aria-current="page"' : ''}>Dashboard</a>` : '';
    const authBlock = `<span class="user-chip" title="${user.email}"><span class="avatar" aria-hidden="true">${initials(user)}</span><span>${user.nombres}<br><small class="muted">${user.role === 'conductor' ? 'Conductor' : user.role === 'admin' ? 'Admin' : 'Pasajero'}</small></span></span>
         <button class="btn btn-ghost btn-sm" id="logout-btn" type="button">Salir</button>`;

    host.innerHTML = `
      <div class="bar">
        <a class="logo" href="index.html" aria-label="GoRide — inicio"><span class="logo-badge" aria-hidden="true">G</span>Go<span>Ride</span></a>
        <nav class="nav-main" aria-label="Navegación principal">${links}${driverLink}${adminLink}${dashboardLink}</nav>
        <div class="bar-actions">
          <button class="icon-btn" id="contrast-btn" type="button" aria-pressed="false" aria-label="Alternar alto contraste" title="Alto contraste">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><path d="M12 3a9 9 0 0 1 0 18z" fill="currentColor" stroke="none"/></svg>
          </button>
          <button class="menu-toggle" id="menu-toggle" type="button" aria-expanded="false" aria-controls="nav-list" aria-label="Abrir menú">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 7h16M4 12h16M4 17h16"/></svg>
          </button>
          ${authBlock}
        </div>
      </div>`;
    host.classList.add('top');

    const toggle = host.querySelector('#menu-toggle');
    const nav = host.querySelector('.nav-main');
    nav.id = 'nav-list';
    toggle.addEventListener('click', () => {
      const open = host.classList.toggle('nav-open');
      toggle.setAttribute('aria-expanded', String(open));
      toggle.setAttribute('aria-label', open ? 'Cerrar menú' : 'Abrir menú');
    });
    host.querySelector('#logout-btn')?.addEventListener('click', async () => {
      await GRApi.logout();
      showToast('Sesión cerrada. ¡Hasta pronto!');
      setTimeout(() => { window.location.href = 'index.html'; }, 600);
    });
    host.querySelector('#contrast-btn')?.addEventListener('click', toggleContrast);
  }

  function initials(u) {
    return ((u.nombres || '?')[0] + (u.apellidos || '')[0]).toUpperCase();
  }

  function renderFooter() {
    const host = document.getElementById('site-footer');
    if (!host) return;
    const user = GRApi.getUser();

    // ---------- Sesión pública: footer mínimo de presentación ----------
    if (!GRApi.isAuthed() || !user) {
      host.className = 'site-footer';
      host.innerHTML = `
        <div class="footer-grid" style="grid-template-columns:1fr 1fr auto auto">
          <div>
            <a class="logo" href="index.html" style="text-decoration:none"><span class="logo-badge" aria-hidden="true">G</span>Go<span>Ride</span></a>
            <p class="small muted" style="margin-top:.5rem;max-width:26rem">El transporte privado de Lima: tarifa visible antes de confirmar, ETA en tiempo real y conductores verificados.</p>
          </div>
          <div>
            <h5>GoRide</h5>
            <a href="index.html#como-funciona">Cómo funciona</a>
          </div>
          <div>
            <h5>Cuenta</h5>
            <a href="login.html">Iniciar sesión</a>
            <a href="registro.html">Crear cuenta</a>
          </div>
        </div>
        <div class="footer-bottom">
          <span>Grupo 5 · Interacción Humano Computador · UPN — Lima, 2026</span>
          <span>Tarifa visible antes de confirmar · RN5</span>
        </div>`;
      return;
    }

    // ---------- Sesión iniciada: footer completo ----------
    host.className = 'site-footer';
    host.innerHTML = `
      <div class="footer-grid">
        <div>
          <a class="logo" href="index.html" style="text-decoration:none"><span class="logo-badge" aria-hidden="true">G</span>Go<span>Ride</span></a>
          <p class="small muted" style="margin-top:.5rem">Transporte privado seguro y confiable en Lima. Conductores verificados, tarifa transparente antes de confirmar y seguimiento en tiempo real.</p>
        </div>
        <div>
          <h5>Viajar</h5>
          <a href="inicio.html">Solicitar un viaje</a>
          <a href="historial.html">Historial y recibos</a>
          <a href="registro-conductor.html">Quiero ser conductor</a>
          <a href="panel-conductor.html">Panel del conductor</a>
        </div>
        ${user && user.role === 'admin' ? `<div>
          <h5>El proyecto</h5>
          <a href="proyecto.html">Informe y equipo (Grupo 5)</a>
          <a href="dashboard.html">Dashboard de usabilidad</a>
          <a href="proyecto.html#accesibilidad">GoRide Adaptado</a>
          <a href="admin.html">Administración</a>
          <a href="index.html#reglas">Reglas claras del servicio</a>
        </div>` : ''}
        <div>
          <h5>Soporte</h5>
          <a href="login.html">Iniciar sesión</a>
          <a href="registro.html">Crear cuenta de pasajero</a>
          <a href="mailto:soporte@goride.pe">soporte@goride.pe</a>
          <a href="tel:+51800600000">0800-600-000 (24/7)</a>
        </div>
      </div>
      <div class="footer-bottom">
        <span>Grupo 5 · Interacción Humano Computador · Universidad Privada del Norte — Lima, 2026</span>
        <span>Datos del estudio de usabilidad: <strong>simulados</strong> (PC 10) · Hecho con HTML, CSS, JS y Node.js</span>
      </div>`;
  }

  /* ------------------- Stepper del flujo del viaje ------------------- */
  const STEPS = [
    { n: 1, label: 'Configurar ruta', href: 'viaje-configurar.html', key: 'configurar' },
    { n: 2, label: 'Confirmar', href: 'viaje-confirmar.html', key: 'confirmar' },
    { n: 3, label: 'Buscar conductor', href: 'buscando-conductor.html', key: 'buscando' },
    { n: 4, label: 'Seguimiento', href: 'seguimiento.html', key: 'seguimiento' },
    { n: 5, label: 'Historial', href: 'historial.html', key: 'historial' },
  ];
  function renderStepper() {
    document.querySelectorAll('.stepper[data-current]').forEach(host => {
      const current = host.getAttribute('data-current');
      const idx = STEPS.findIndex(s => s.key === current);
      host.setAttribute('aria-label', 'Progreso del flujo de viaje');
      host.innerHTML = '<ol>' + STEPS.map((s, i) => {
        const state = i < idx ? 'done' : (i === idx ? 'current' : 'todo');
        const sep = i < STEPS.length - 1 ? '<span class="sep" aria-hidden="true">›</span>' : '';
        const inner = state === 'done'
          ? `<li class="done"><span class="n" aria-hidden="true">✓</span><span>${s.label}</span></li>`
          : state === 'current'
            ? `<li aria-current="step"><span class="n" aria-hidden="true">${s.n}</span><span>${s.label}</span></li>`
            : `<li><span class="n" aria-hidden="true">${s.n}</span><span>${s.label}</span></li>`;
        return inner + sep;
      }).join('') + '</ol>';
    });
  }

  /* ------------------- Barra de accesibilidad (PC 13) ------------------- */
  const FONT_STEPS = [87.5, 100, 112.5, 125];
  let fontStep = (() => { const v = parseFloat(localStorage.getItem('gr-fontstep')); return Number.isFinite(v) ? v : 100; })();

  function applyFontStep() {
    document.documentElement.style.fontSize = fontStep + '%';
    localStorage.setItem('gr-fontstep', String(fontStep));
  }
  function toggleContrast() {
    const on = document.documentElement.getAttribute('data-contrast') === 'high';
    if (on) document.documentElement.removeAttribute('data-contrast');
    else document.documentElement.setAttribute('data-contrast', 'high');
    localStorage.setItem('gr-contrast', on ? 'off' : 'high');
    updateA11yBar();
  }
  function renderA11yBar() {
    if (document.querySelector('.a11y-bar')) return;
    const bar = document.createElement('div');
    bar.className = 'a11y-bar';
    bar.setAttribute('role', 'toolbar');
    bar.setAttribute('aria-label', 'Opciones de accesibilidad');
    bar.innerHTML = `
      <button type="button" data-font="dec" aria-label="Reducir tamaño de texto" title="Texto más pequeño">A−</button>
      <button type="button" data-font="reset" aria-label="Restablecer tamaño de texto" title="Tamaño normal">A</button>
      <button type="button" data-font="inc" aria-label="Aumentar tamaño de texto" title="Texto más grande">A+</button>
      <button type="button" id="a11y-contrast" aria-label="Alto contraste" title="Alto contraste" aria-pressed="false">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="9"/><path d="M12 3a9 9 0 0 1 0 18z" fill="currentColor" stroke="none"/></svg>
      </button>`;
    document.body.appendChild(bar);
    bar.addEventListener('click', (e) => {
      const btn = e.target.closest('button'); if (!btn) return;
      const i = FONT_STEPS.indexOf(fontStep);
      if (btn.dataset.font === 'inc') fontStep = FONT_STEPS[Math.min(FONT_STEPS.length - 1, (i < 0 ? 1 : i) + 1)];
      else if (btn.dataset.font === 'dec') fontStep = FONT_STEPS[Math.max(0, (i < 0 ? 1 : i) - 1)];
      else if (btn.dataset.font === 'reset') fontStep = 100;
      else if (btn.id === 'a11y-contrast') { toggleContrast(); return; }
      else return;
      applyFontStep();
    });
    updateA11yBar();
  }
  function updateA11yBar() {
    const btn = document.getElementById('a11y-contrast');
    if (btn) btn.setAttribute('aria-pressed', String(document.documentElement.getAttribute('data-contrast') === 'high'));
    const headerContrast = document.getElementById('contrast-btn');
    if (headerContrast) headerContrast.setAttribute('aria-pressed', String(document.documentElement.getAttribute('data-contrast') === 'high'));
  }
  function applyStoredA11y() {
    applyFontStep();
    if (localStorage.getItem('gr-contrast') === 'high') document.documentElement.setAttribute('data-contrast', 'high');
  }

  /* ----------------------------- Toast / Modal ----------------------------- */
  let toastTimer = null;
  function showToast(msg, type) {
    const t = document.getElementById('toast');
    if (!t) return;
    t.textContent = msg;
    t.className = 'show' + (type === 'warn' ? ' warn' : '');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { t.className = ''; }, 4200);
  }
  function openModal(id) {
    const m = document.getElementById(id);
    if (!m) return;
    m.classList.add('open');
    m.querySelector('.modal')?.focus();
    document.body.style.overflow = 'hidden';
  }
  function closeModal(m) {
    (m || document).querySelectorAll('.modal-overlay.open').forEach(el => el.classList.remove('open'));
    document.body.style.overflow = '';
  }
  function initModals() {
    document.querySelectorAll('.modal-overlay').forEach(overlay => {
      overlay.addEventListener('click', (e) => { if (e.target === overlay) closeModal(overlay); });
      overlay.querySelectorAll('[data-close-modal]').forEach(b => b.addEventListener('click', () => closeModal(overlay)));
    });
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeModal(document); });
  }

  /* ------------------------- Guardas de sesión ------------------------- */
  // Verificación en segundo plano: si el token expiró o la base se reinició,
  // limpiamos la sesión fantasma y enviamos al login sin bloquear el render.
  async function verifySessionInBackground() {
    if (!GRApi.isAuthed()) return;
    try { await GRApi.me(); }
    catch (err) {
      if (err && err.status === 401) {
        GRApi.clearSession();
        showToast('Tu sesión expiró. Inicia sesión nuevamente.', 'warn');
        setTimeout(() => {
          const publicPages = /login\.html|registro|index\.html|proyecto\.html/;
          if (!publicPages.test(location.pathname)) location.href = 'login.html';
        }, 900);
      }
    }
  }

  function requireAuth(role) {
    const user = GRApi.getUser();
    const roleLabel = role === 'conductor' ? 'conductores' : role === 'admin' ? 'administradores' : 'pasajeros';
    const homeFor = (u) => u.role === 'conductor' ? 'panel-conductor.html' : u.role === 'admin' ? 'admin.html' : 'inicio.html';
    if (!GRApi.isAuthed() || !user) {
      const next = encodeURIComponent(location.pathname.split('/').pop());
      showToast('Inicia sesión para continuar', 'warn');
      setTimeout(() => { location.href = 'login.html?next=' + next; }, 700);
      return null;
    }
    if (role && user.role !== role) {
      showToast(`Esta sección es para ${roleLabel}.`, 'warn');
      setTimeout(() => { location.href = homeFor(user); }, 900);
      return null;
    }
    return user;
  }

  /* ------------------------------- Init ------------------------------- */
  function init() {
    applyStoredA11y();
    renderHeader();
    renderFooter();
    renderStepper();
    renderA11yBar();
    initModals();
    verifySessionInBackground();
    // año dinámico si existe el placeholder
    document.querySelectorAll('[data-year]').forEach(el => { el.textContent = new Date().getFullYear(); });
  }
  document.addEventListener('DOMContentLoaded', init);

  return { showToast, openModal, closeModal, requireAuth, updateA11yBar };
})();
