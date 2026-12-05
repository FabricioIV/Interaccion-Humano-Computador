'use strict';
(function () {
  const form = document.getElementById('register-form');
  const errorBox = document.getElementById('reg-error');
  const submit = document.getElementById('reg-submit');
  const $ = (id) => document.getElementById(id);
  const V = window.GRValidate;

  // Retroalimentación por campo: nombre, apellidos, correo, teléfono y contraseña
  V.wireFields({
    nombres: (v) => V.NAME_RX.test(v.trim()),
    apellidos: (v) => V.NAME_RX.test(v.trim()),
    email: (v) => V.EMAIL_RX.test(v.trim()),
    telefono: (v) => V.PHONE_RX.test(V.normalizePhone(v)),
    password: (v) => V.passwordOk(v),
    password2: (v) => v === $('password').value,
  });

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    errorBox.classList.remove('show');
    const password = $('password').value, password2 = $('password2').value;
    const checks = [
      ['nombres', V.NAME_RX.test($('nombres').value.trim())],
      ['apellidos', V.NAME_RX.test($('apellidos').value.trim())],
      ['email', V.EMAIL_RX.test($('email').value.trim())],
      ['telefono', V.PHONE_RX.test(V.normalizePhone($('telefono').value))],
      ['password', V.passwordOk(password)],
      ['password2', password === password2],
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
      errorBox.textContent = 'Debes aceptar los términos del servicio.';
      errorBox.classList.add('show');
      return;
    }
    submit.disabled = true; submit.textContent = 'Creando cuenta…';
    try {
      const { token, user } = await GRApi.register({
        role: 'pasajero',
        nombres: $('nombres').value.trim(),
        apellidos: $('apellidos').value.trim(),
        email: $('email').value.trim().toLowerCase(),
        telefono: $('telefono').value.trim(),
        password,
      });
      GRApi.setSession(token, user);
      GR.showToast(`Cuenta creada. ¡Bienvenido, ${user.nombres}!`);
      setTimeout(() => { location.href = 'inicio.html'; }, 700);
    } catch (err) {
      errorBox.textContent = err.message;
      errorBox.classList.add('show');
      submit.disabled = false; submit.textContent = 'Crear cuenta';
    }
  });
})();
