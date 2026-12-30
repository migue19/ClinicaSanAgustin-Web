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

// Barra: fondo solo al bajar
(function () {
  const header = document.querySelector('header');
  const paint = () => header.classList.toggle('con-fondo', window.scrollY > 12);
  window.addEventListener('scroll', paint, { passive: true });
  paint();
})();

// La luz de botones y tarjetas sigue al cursor (styles.css usa --x y --y)
document.addEventListener('pointermove', function (e) {
  if (!(e.target instanceof Element)) return;
  for (let el = e.target.closest('.btn, .service'); el; el = el.parentElement && el.parentElement.closest('.btn, .service')) {
    const r = el.getBoundingClientRect();
    el.style.setProperty('--x', (e.clientX - r.left).toFixed(0) + 'px');
    el.style.setProperty('--y', (e.clientY - r.top).toFixed(0) + 'px');
  }
}, { passive: true });

// Portada: las fotos se inclinan con el cursor
(function () {
  const vitrina = document.querySelector('.vitrina');
  if (!vitrina || !matchMedia('(hover: hover) and (prefers-reduced-motion: no-preference)').matches) return;
  vitrina.closest('.hero').addEventListener('pointermove', function (e) {
    vitrina.style.setProperty('--mx', (e.clientX / innerWidth - 0.5).toFixed(3));
    vitrina.style.setProperty('--my', (e.clientY / innerHeight - 0.5).toFixed(3));
  }, { passive: true });
})();

// Los bloques entran uno tras otro. Con «menos movimiento» se quedan fijos.
if ('IntersectionObserver' in window && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
  const observer = new IntersectionObserver(function (entries) {
    entries.filter(entry => entry.isIntersecting).forEach((entry, order) => {
      const el = entry.target;
      observer.unobserve(el);
      el.style.setProperty('--orden', Math.min(order, 5));
      el.classList.replace('por-aparecer', 'aparece');
      el.addEventListener('animationend', function done(e) {
        if (e.target !== el) return;
        el.classList.remove('aparece');
        el.removeEventListener('animationend', done);
      });
    });
  }, { threshold: 0.1, rootMargin: '0px 0px -40px 0px' });

  document.querySelectorAll('.section-header, .columna, .service, .step, .cita').forEach(el => {
    if (el.getBoundingClientRect().top < innerHeight) return; // lo visible al cargar no se esconde
    el.classList.add('por-aparecer');
    observer.observe(el);
  });
}

// Instalaciones: el anillo gira con el scroll y al arrastrarlo de lado
(function () {
  const carrusel = document.querySelector('.carrusel');
  if (!carrusel) return;
  const anillo = carrusel.querySelector('.carrusel-anillo');
  const paneles = [...anillo.children];
  const paso = 360 / paneles.length;
  const quieto = matchMedia('(prefers-reduced-motion: reduce)');
  let actual = null, cuadro = 0, visible = false, antes = 0, arrastre = 0;

  function meta() {
    if (quieto.matches) return arrastre;
    const r = carrusel.getBoundingClientRect();
    const avance = (innerHeight - r.top) / (innerHeight + r.height);
    return (0.5 - Math.min(1, Math.max(0, avance))) * 260 + arrastre;
  }
  function pintar(ahora) {
    cuadro = 0;
    const k = 1 - Math.exp(-Math.min(ahora - antes, 100) / 110);
    antes = ahora;
    const m = meta();
    actual = actual === null ? m : actual + (m - actual) * k;
    if (Math.abs(m - actual) < 0.05) actual = m;
    anillo.style.setProperty('--giro', actual.toFixed(2) + 'deg');
    paneles.forEach((p, i) => {
      const frente = Math.cos((i * paso + actual) * Math.PI / 180);
      p.style.setProperty('--sombra', (0.62 * (1 - Math.max(0, frente))).toFixed(3));
    });
    if (visible && actual !== m) pedir();
  }
  function pedir() { if (!cuadro) cuadro = requestAnimationFrame(pintar); }
  const aGrados = px => px / anillo.offsetWidth * paso;

  let toque = null;
  carrusel.addEventListener('pointerdown', function (e) {
    if (e.button !== 0) return;
    toque = { id: e.pointerId, inicio: e.clientX, x: e.clientX, t: e.timeStamp, vel: 0, movio: false };
  });
  carrusel.addEventListener('pointermove', function (e) {
    if (!toque || e.pointerId !== toque.id) return;
    if (!toque.movio) {
      if (Math.abs(e.clientX - toque.inicio) < 6) return;
      toque.movio = true;
      carrusel.setPointerCapture(e.pointerId);
      carrusel.classList.add('arrastrando');
    }
    const dx = e.clientX - toque.x;
    toque.vel = dx / Math.max(1, e.timeStamp - toque.t);
    toque.x = e.clientX;
    toque.t = e.timeStamp;
    arrastre += aGrados(dx);
    pedir();
  });
  function soltar(e) {
    if (!toque || e.pointerId !== toque.id) return;
    if (toque.movio && e.timeStamp - toque.t < 80) arrastre += aGrados(toque.vel * 160);
    toque = null;
    carrusel.classList.remove('arrastrando');
    pedir();
  }
  carrusel.addEventListener('pointerup', soltar);
  carrusel.addEventListener('pointercancel', soltar);
  carrusel.addEventListener('dragstart', e => e.preventDefault());
  carrusel.addEventListener('wheel', function (e) {
    if (Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return;
    e.preventDefault();
    arrastre -= aGrados(e.deltaX);
    pedir();
  }, { passive: false });

  new IntersectionObserver(function (entries) {
    visible = entries[0].isIntersecting;
    if (visible) {
      window.addEventListener('scroll', pedir, { passive: true });
      pedir();
    } else {
      window.removeEventListener('scroll', pedir);
    }
  }, { rootMargin: '100px' }).observe(carrusel);
  window.addEventListener('resize', pedir);
  pedir();
})();

// Safari en iPhone solo aplica :active si la página escucha el toque
document.addEventListener('touchstart', function () {}, { passive: true });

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
    status.insertAdjacentHTML('afterbegin', '<svg class="palomita" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10"/><path d="m7.5 12.5 3 3 6-6.5"/></svg>');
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
