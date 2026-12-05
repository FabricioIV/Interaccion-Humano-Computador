'use strict';
(function () {
  const form = document.getElementById('login-form');
  const email = document.getElementById('email');
  const password = document.getElementById('password');
  const errorBox = document.getElementById('login-error');
  const submit = document.getElementById('login-submit');

  // Si ya hay sesión, enviar directo al área correspondiente
  const destFor = (u) => u.role === 'conductor' ? 'panel-conductor.html' : u.role === 'admin' ? 'admin.html' : 'inicio.html';
  const next = new URLSearchParams(location.search).get('next');
  if (GRApi.isAuthed() && GRApi.getUser()) {
    location.replace(next || destFor(GRApi.getUser()));
    return;
  }

  document.getElementById('toggle-pass').addEventListener('click', function () {
    const shown = password.type === 'text';
    password.type = shown ? 'password' : 'text';
    this.setAttribute('aria-pressed', String(!shown));
  });

  document.querySelectorAll('[data-demo]').forEach(btn => {
    btn.addEventListener('click', () => { email.value = btn.dataset.demo; password.value = 'goride123'; email.focus(); });
  });

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    errorBox.classList.remove('show');
    submit.disabled = true; submit.textContent = 'Ingresando…';
    try {
      const { token, user } = await GRApi.login(email.value.trim(), password.value);
      GRApi.setSession(token, user);
      GR.showToast(`Bienvenido, ${user.nombres}.`);
      const dest = next || destFor(user);
      setTimeout(() => { location.href = dest; }, 650);
    } catch (err) {
      errorBox.textContent = err.message;
      errorBox.classList.add('show');
      submit.disabled = false; submit.textContent = 'Iniciar sesión';
    }
  });

  const forgot = document.getElementById('forgot-link');
  forgot.addEventListener('click', () => GR.openModal('forgot-modal'));
  document.getElementById('forgot-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const mail = document.getElementById('forgot-email').value.trim();
    GR.closeModal();
    GR.showToast(`Si ${mail} existe, recibirás un enlace de recuperación en los próximos minutos.`);
    e.target.reset();
  });
})();
