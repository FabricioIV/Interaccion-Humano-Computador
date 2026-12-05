'use strict';
(function () {
  const form = document.getElementById('driver-form');
  const errorBox = document.getElementById('regc-error');
  const submit = document.getElementById('regc-submit');
  const $ = (id) => document.getElementById(id);
  const V = window.GRValidate;

  $('placa').addEventListener('input', (e) => {
    const clean = e.target.value.toUpperCase().replace(/[^A-Z0-9-]/g, '');
    e.target.value = clean.replace(/^([A-Z]{3})(?=\d)/, '$1-').slice(0, 7);
  });

  V.wireFields({
    nombres: (v) => V.NAME_RX.test(v.trim()),
    apellidos: (v) => V.NAME_RX.test(v.trim()),
    email: (v) => V.EMAIL_RX.test(v.trim()),
    telefono: (v) => V.PHONE_RX.test(V.normalizePhone(v)),
    password: (v) => V.passwordOk(v),
    password2: (v) => v === $('password').value,
    licencia: (v) => V.LICENCIA_RX.test(v.trim()),
    placa: (v) => V.PLACA_RX.test(v.trim()),
  });

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    errorBox.classList.remove('show');

    const checks = [
      ['nombres', V.NAME_RX.test($('nombres').value.trim())],
      ['apellidos', V.NAME_RX.test($('apellidos').value.trim())],
      ['email', V.EMAIL_RX.test($('email').value.trim())],
      ['telefono', V.PHONE_RX.test(V.normalizePhone($('telefono').value))],
      ['password', V.passwordOk($('password').value)],
      ['password2', $('password2').value === $('password').value],
      ['licencia', V.LICENCIA_RX.test($('licencia').value.trim())],
      ['placa', V.PLACA_RX.test($('placa').value.trim())],
    ];
    const firstBad = checks.find(([, ok]) => !ok);
    if (firstBad) {
      const el = $(firstBad[0]);
      V.setState(el, false);
      errorBox.textContent = 'Revisa los campos marcados en rojo (formato exigido).';
      errorBox.classList.add('show');
      el.focus();
      return;
    }
    if (!$('terms').checked) {
      errorBox.textContent = 'Debes declarar la veracidad de tus documentos.';
      errorBox.classList.add('show');
      return;
    }
    if (!$('doc-licencia').files.length || !$('doc-soat').files.length) {
      errorBox.textContent = 'Adjunta al menos la licencia y el SOAT para continuar.';
      errorBox.classList.add('show');
      return;
    }

    submit.disabled = true; submit.textContent = 'Enviando registro…';
    try {
      const { token, user } = await GRApi.register({
        role: 'conductor',
        nombres: $('nombres').value.trim(),
        apellidos: $('apellidos').value.trim(),
        email: $('email').value.trim().toLowerCase(),
        telefono: $('telefono').value.trim(),
        password: $('password').value,
        licencia: $('licencia').value.trim().toUpperCase(),
        placa: $('placa').value.trim().toUpperCase(),
        carro: $('carro').value.trim(),
        adaptado: $('adaptado').checked,
      });
      GRApi.setSession(token, user);
      GR.showToast('Registro enviado. Verificación en curso (RN1): el administrador aprobará tu cuenta.');
      setTimeout(() => { location.href = 'panel-conductor.html'; }, 900);
    } catch (err) {
      errorBox.textContent = err.message;
      errorBox.classList.add('show');
      submit.disabled = false; submit.textContent = 'Enviar registro para verificación';
    }
  });
})();
