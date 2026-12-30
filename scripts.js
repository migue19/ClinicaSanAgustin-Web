document.addEventListener('DOMContentLoaded', function () {
  // año en footer
  const yearEl = document.getElementById('year');
  if (yearEl) yearEl.textContent = new Date().getFullYear();

  // control menú móvil (si existe)
  const burger = document.getElementById('burger');
  const mobile = document.getElementById('mobileMenu');
  if (burger && mobile) {
    burger.addEventListener('click', () => {
      const isOpen = mobile.classList.toggle('open');
      mobile.hidden = !isOpen;
      burger.setAttribute('aria-expanded', String(isOpen));
    });

    mobile.querySelectorAll('a').forEach(a => {
      a.addEventListener('click', () => {
        mobile.classList.remove('open');
        mobile.hidden = true;
        burger.setAttribute('aria-expanded', 'false');
      });
    });
  }
});

// Manda el formulario a contacto.php. Solo confirma si el servidor lo envió;
// si falla, conserva lo escrito y ofrece WhatsApp y correo con el mensaje listo.
async function handleSubmit(e) {
  e.preventDefault();
  const form = e.target;
  const status = document.getElementById('formStatus');
  const button = form.querySelector('button[type="submit"]');
  if (button.disabled) return;

  const formData = new FormData(form);
  const data = Object.fromEntries(formData.entries());

  button.disabled = true;
  button.textContent = 'Enviando…';
  status.className = 'form-status';
  status.textContent = '';

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 20000);
  let sent = false;
  let reason = '';
  try {
    const res = await fetch('contacto.php', { method: 'POST', body: formData, signal: controller.signal });
    const json = await res.json();
    sent = res.ok && json.ok === true;
    if (res.status === 422) reason = json.error;
  } catch (err) {
    sent = false;
  } finally {
    clearTimeout(timer);
    button.disabled = false;
    button.textContent = 'Enviar';
  }

  if (sent) {
    status.classList.add('ok');
    status.textContent = 'Recibimos tu mensaje. Te contactaremos pronto.';
    form.reset();
    return;
  }

  status.classList.add('error');
  if (reason) {
    status.textContent = reason;
    return;
  }

  const text =
    'Nombre: ' + (data.nombre || '') + '\n' +
    'Teléfono/WhatsApp: ' + (data.telefono || '') + '\n' +
    'Motivo: ' + (data.motivo || '') + '\n' +
    'Mensaje: ' + (data.mensaje || '');
  const link = (href, label) => {
    const a = document.createElement('a');
    a.href = href;
    a.textContent = label;
    return a;
  };
  const wa = link('https://wa.me/522202855303?text=' + encodeURIComponent(text), 'WhatsApp');
  wa.target = '_blank';
  wa.rel = 'noopener';
  const mail = link(
    'mailto:clinicasanagustin29@gmail.com?subject=' +
      encodeURIComponent('Nueva solicitud desde la web — ' + (data.nombre || '')) +
      '&body=' + encodeURIComponent(text),
    'correo'
  );
  status.append('No pudimos confirmar el envío. Mándanos tu mensaje por ', wa, ' o por ', mail, '; ya va escrito.');
}
