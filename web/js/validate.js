/**
 * GoRide · Validación de formato de registro (cliente)
 * Debe coincidir con las reglas del servidor en backend/server.js — la autoridad es el servidor,
 * aquí damos retroalimentación inmediata y accesible por campo.
 */
'use strict';
window.GRValidate = (function () {
  const NAME_RX = /^[A-Za-záéíóúüñÁÉÍÓÚÜÑ][A-Za-záéíóúüñÁÉÍÓÚÜÑ .'\-]{1,59}$/;
  const EMAIL_RX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
  const PLACA_RX = /^[A-Za-z]{3}-?\d{3}$/;
  const LICENCIA_RX = /^[A-Za-z0-9]{6,12}$/;

  const normalizePhone = (p) => String(p || '').trim().replace(/[\s\-.()]/g, '');
  const PHONE_RX = /^(\+51)?9\d{8}$/;
  const passwordOk = (p) => typeof p === 'string' && p.length >= 8 && /[A-Za-záéíóú]/i.test(p) && /\d/.test(p);

  function setState(input, valid) {
    input.setAttribute('aria-invalid', String(!valid));
    const err = document.getElementById((input.id || '') + '-error');
    if (err) err.classList.toggle('show', !valid);
    return valid;
  }
  const wire = (id, fn, $$) => {
    const el = document.getElementById(id);
    if (!el || typeof fn !== 'function') return;
    const handler = () => setState(el, !!fn(el.value));
    el.addEventListener('input', handler);
    el.addEventListener('blur', handler);
  };

  return {
    NAME_RX, EMAIL_RX, PLACA_RX, LICENCIA_RX, PHONE_RX, passwordOk, normalizePhone, setState,
    wireFields(map) { Object.entries(map || {}).forEach(([id, fn]) => wire(id, fn)); },
  };
})();
