/**
 * GoRide · Puerta de la landing: decide qué ve una sesión anónima y cuál una con sesión
 * Anónima: solo Inicio + Cómo funciona (+ CTA Iniciar sesión / Crear cuenta).
 * Autenticada: además, ve las secciones de conductores, empresas y reglas.
 */
'use strict';
(function () {
  const authed = GRApi.isAuthed() && GRApi.getUser();
  document.querySelectorAll('.auth-only').forEach(el => { el.hidden = !authed; });
  const anonCtas = document.querySelectorAll('.cta-anon');
  const authCtas = document.querySelectorAll('.cta-auth');
  anonCtas.forEach(el => { el.hidden = !!authed; });
  authCtas.forEach(el => { el.hidden = !authed; });
  if (authed) {
    const u = GRApi.getUser();
    const home = u.role === 'conductor' ? 'panel-conductor.html' : u.role === 'admin' ? 'admin.html' : 'inicio.html';
    const cta = document.getElementById('cta-role-home');
    if (cta) cta.setAttribute('href', home);
  }
})();
